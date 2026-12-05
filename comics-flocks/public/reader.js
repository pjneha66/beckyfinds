const byId = id => document.getElementById(id);
const dialog = byId('reader');
const stage = byId('reader-pages');
const status = byId('reader-status');
let session;
let observer;
let visibility;
const cache = new Map();

function saved(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

let mode = saved('comics-flocks-mode', 'paged') === 'scroll' ? 'scroll' : 'paged';
let quality = saved('comics-flocks-quality', 'saver') === 'regular' ? 'regular' : 'saver';

async function mangaImage(url, signal) {
  let response;
  let src;
  try {
    response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
      credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error('Page unavailable');
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) throw new Error('Invalid page image');
    src = URL.createObjectURL(blob);
    await verifyImage(src, signal);
    return src;
  } catch (error) {
    if (src) URL.revokeObjectURL(src);
    if (signal.aborted || (response && !response.ok)) throw error;
    await verifyImage(url, signal);
    return url;
  }
}

function verifyImage(url, signal) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = AbortSignal.any([signal, AbortSignal.timeout(7000)]);
    function finish(error) {
      timeout.removeEventListener('abort', abort);
      if (error) {
        image.removeAttribute('src');
        reject(error);
      } else resolve();
    }
    function abort() { finish(timeout.reason); }
    if (timeout.aborted) return abort();
    timeout.addEventListener('abort', abort, { once: true });
    image.referrerPolicy = 'no-referrer';
    image.src = url;
    image.decode().then(() => finish(), finish);
  });
}

function getImage(url, signal) {
  if (!cache.has(url)) cache.set(url, mangaImage(url, signal).catch(error => {
    cache.delete(url);
    throw error;
  }));
  return cache.get(url);
}

function localImage(archive, index, signal) {
  const key = 'local:' + index;
  if (!cache.has(key)) cache.set(key, archive.page(index).then(async blob => {
    signal.throwIfAborted();
    const url = URL.createObjectURL(blob);
    try {
      await verifyImage(url, signal);
      return url;
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }).catch(error => {
    cache.delete(key);
    throw error;
  }));
  return cache.get(key);
}

function disconnect() {
  observer?.disconnect();
  visibility?.disconnect();
}

function cleanup() {
  disconnect();
  session?.controller.abort();
  for (const pending of cache.values()) pending.then(url => { if (url.startsWith('blob:')) URL.revokeObjectURL(url); }).catch(() => {});
  cache.clear();
  session = null;
  stage.replaceChildren();
}

async function loadSheet(sheet, index, current) {
  if (sheet.dataset.loading) return;
  sheet.dataset.loading = 'yes';
  let url;
  try {
    const original = current.pages;
    try {
      url = current.archive ? await localImage(current.archive, index, current.controller.signal)
        : await pageImage(original, index, current.controller.signal);
    } catch (error) {
      if (current.archive) throw error;
      current.controller.signal.throwIfAborted();
      if (!sheet.isConnected) return;
      url = await pageImage(await refreshPages(current, original), index, current.controller.signal);
    }
    if (session !== current || !sheet.isConnected) return;
    const image = document.createElement('img');
    image.alt = 'Page ' + (index + 1);
    image.referrerPolicy = 'no-referrer';
    image.src = url;
    sheet.replaceChildren(image);
  } catch {
    if (session !== current || !sheet.isConnected) return;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Retry page ' + (index + 1);
    retry.addEventListener('click', async () => {
      retry.disabled = true;
      try {
        if (!current.archive) await refreshPages(current, current.pages);
        if (session !== current) return;
        delete sheet.dataset.loading;
        loadSheet(sheet, index, current);
      } catch {
        retry.disabled = false;
      }
    });
    const unavailable = document.createElement('p');
    unavailable.textContent = 'The chapter server could not load this page.';
    sheet.replaceChildren(unavailable, retry);
  }
}

async function pageImage(pages, index, signal) {
  const otherQuality = quality === 'saver' ? 'regular' : 'saver';
  for (const url of new Set([pages[quality]?.[index], pages[otherQuality]?.[index], pages.fallback?.[index]])) {
    if (!url) continue;
    try { return await getImage(url, signal); }
    catch { signal.throwIfAborted(); }
  }
  throw new Error('Page unavailable');
}

async function fetchPages(current) {
  const { source, id, url } = current.chapter;
  const params = new URLSearchParams({ source, id });
  if (url) params.set('url', url);
  const response = await fetch('./api/pages?' + params, { signal: current.controller.signal, cache: 'no-store' });
  const pages = await response.json();
  if (!response.ok || !pages.regular?.length) throw new Error(pages.error || 'Chapter pages are unavailable.');
  return pages;
}

function refreshPages(current, previous) {
  if (current.pages !== previous) return Promise.resolve(current.pages);
  current.refresh ??= fetchPages(current).then(pages => {
    current.pages = pages;
    return pages;
  }).finally(() => { current.refresh = null; });
  return current.refresh;
}

function showPosition(index) {
  if (!session || session.index === index) return;
  session.index = index;
  byId('reader-page').value = String(index);
  byId('prev-page').disabled = index === 0;
  byId('next-page').disabled = index >= session.pages.regular.length - 1;
  session.update(index);
}

function render(anchor, store = true) {
  const current = session;
  if (!current?.pages) return;
  disconnect();
  const total = current.pages.regular.length;
  const index = Math.min(total - 1, Math.max(0, anchor));
  stage.className = mode;
  byId('reader-mode').textContent = mode === 'paged' ? 'Pages' : 'Scroll';
  byId('reader-mode').setAttribute('aria-pressed', String(mode === 'scroll'));
  const jump = byId('reader-page');
  const options = Array.from({ length: total }, (_, i) => new Option(String(i + 1) + ' / ' + total, String(i)));
  jump.replaceChildren(...options);
  jump.value = String(index);
  if (store) { current.index = -1; showPosition(index); }
  else current.index = index;

  function sheet(i) {
    const figure = document.createElement('figure');
    figure.className = 'reader-sheet';
    figure.dataset.index = String(i);
    const label = document.createElement('p');
    label.textContent = 'Loading page ' + (i + 1) + '…';
    figure.append(label);
    return figure;
  }

  if (mode === 'paged') {
    const element = sheet(index);
    stage.replaceChildren(element);
    stage.scrollTop = 0;
    loadSheet(element, index, current);
    return;
  }

  const sheets = Array.from({ length: total }, (_, i) => sheet(i));
  stage.replaceChildren(...sheets);
  stage.scrollTop = sheets[index].offsetTop - sheets[0].offsetTop;
  const pageObserver = new IntersectionObserver(entries => {
    if (session !== current) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      pageObserver.unobserve(entry.target);
      loadSheet(entry.target, Number(entry.target.dataset.index), current);
    }
  }, { root: stage, rootMargin: '360px 0px' });
  observer = pageObserver;
  visibility = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
    if (visible.length && session === current) showPosition(Number(visible[0].target.dataset.index));
  }, { root: stage, threshold: .45 });
  for (const element of sheets) {
    observer.observe(element);
    visibility.observe(element);
  }
}

function move(index) {
  if (!session?.pages || index < 0 || index >= session.pages.regular.length) return;
  if (mode === 'paged') render(index);
  else {
    const sheet = stage.children[index];
    if (sheet) stage.scrollTop = sheet.offsetTop - stage.children[0].offsetTop;
    showPosition(index);
  }
}

export async function openReader(item, chapter, start, update, archive) {
  cleanup();
  const current = { chapter, archive, controller: new AbortController(), index: start, update };
  session = current;
  status.textContent = 'Loading chapter…';
  byId('reader-title').textContent = item.title + ' · ' + chapter.title;
  const provider = item.provider || 'Comics Flocks';
  byId('reader-credit').textContent = provider + (chapter.groups?.length ? ' · ' + chapter.groups.map(group => group.name).join(', ') : '');
  byId('reader-quality').value = quality;
  for (const id of ['reader-mode', 'reader-page', 'prev-page', 'next-page', 'reader-quality']) byId(id).disabled = true;
  if (!dialog.open) dialog.showModal();
  try {
    const pages = archive ? { regular: Array.from({ length: archive.length }), saver: [] } : await fetchPages(current);
    if (session !== current) return;
    current.pages = pages;
    byId('reader-credit').textContent = provider + (pages.groups?.length ? ' · ' + pages.groups.map(group => group.name).join(', ') : '');
    for (const id of ['reader-mode', 'reader-page', 'reader-quality']) byId(id).disabled = false;
    byId('reader-quality').disabled = !pages.saver?.length;
    status.textContent = '';
    render(start);
  } catch (error) {
    if (session === current) status.textContent = error.message;
  }
}

byId('reader-mode').addEventListener('click', () => {
  if (!session?.pages) return;
  mode = mode === 'paged' ? 'scroll' : 'paged';
  remember('comics-flocks-mode', mode);
  render(session.index);
});
byId('reader-quality').addEventListener('change', event => {
  quality = event.currentTarget.value;
  remember('comics-flocks-quality', quality);
  if (session?.pages) render(session.index);
});
byId('prev-page').addEventListener('click', () => move((session?.index ?? 0) - 1));
byId('next-page').addEventListener('click', () => move((session?.index ?? 0) + 1));
byId('reader-page').addEventListener('change', event => move(Number(event.currentTarget.value)));
dialog.addEventListener('keydown', event => {
  if (event.target.tagName === 'SELECT' || mode !== 'paged' || !session?.pages) return;
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    move(session.index + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
dialog.addEventListener('close', () => {
  dialog.classList.remove('chrome-hidden');
  cleanup();
});

let touchStartX = 0;
let touchStartY = 0;
let lastTapAt = 0;

stage.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }
}, { passive: true });

stage.addEventListener('touchend', (e) => {
  if (mode !== 'paged' || !session?.pages || e.changedTouches.length !== 1) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    move(session.index + (dx < 0 ? 1 : -1));
  }
}, { passive: true });

stage.addEventListener('click', (e) => {
  if (mode !== 'paged' || !session?.pages) return;
  const now = Date.now();
  const img = stage.querySelector('.reader-sheet img');
  if (now - lastTapAt < 280 && img) {
    lastTapAt = 0;
    img.classList.toggle('zoomed');
    return;
  }
  lastTapAt = now;
  const rect = stage.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
  if (ratio < 0.28) {
    move(session.index - 1);
  } else if (ratio > 0.72) {
    move(session.index + 1);
  } else {
    dialog.classList.toggle('chrome-hidden');
  }
});
