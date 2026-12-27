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

let mode = saved('manga-flocks-mode', 'paged');
let quality = saved('manga-flocks-quality', 'saver') === 'regular' ? 'regular' : 'saver';

async function mangaImage(url, signal) {
  const start = performance.now();
  let response;
  let blob;
  let success = false;
  try {
    let src;
    try {
      response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
        credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('Page unavailable');
      blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error('Invalid page image');
      src = URL.createObjectURL(blob);
      await verifyImage(src, signal);
    } catch (error) {
      if (src) URL.revokeObjectURL(src);
      if (signal.aborted || (response && !response.ok)) throw error;
      await verifyImage(url, signal);
      src = url;
    }
    success = true;
    return src;
  } finally {
    if (!signal.aborted && url.startsWith('https://') && !/(?:^|\.)mangadex\.org$/i.test(new URL(url).hostname)) {
      fetch('https://api.mangadex.network/report', {
        method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url, success, cached: /^hit/i.test(response?.headers.get('X-Cache') || ''),
          bytes: blob?.size || 0, duration: Math.round(performance.now() - start),
        }),
      }).catch(() => {});
    }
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

function disconnect() {
  observer?.disconnect();
  visibility?.disconnect();
}

function cleanup() {
  resetFlip();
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
      url = await pageImage(original, index, current.controller.signal);
    } catch {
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
        await refreshPages(current, current.pages);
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
  for (const url of new Set([pages[quality]?.[index], pages[otherQuality]?.[index]])) {
    if (!url) continue;
    try { return await getImage(url, signal); }
    catch { signal.throwIfAborted(); }
  }
  throw new Error('Page unavailable');
}

async function fetchPages(current) {
  const { source, id, url } = current.chapter;
  const path = source === 'WEBTOON' ? './api/webtoon/pages?' + new URLSearchParams({ url })
    : (source === 'WeebCentral' ? './api/weeb/pages/' : './api/pages/') + id;
  const response = await fetch(path, { signal: current.controller.signal, cache: 'no-store' });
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

function spreadSize(index) {
  return mode === 'book' && index > 0 ? 2 : 1;
}

function turn(direction) {
  if (!session?.pages) return;
  const index = session.index;
  move(direction > 0 ? index + spreadSize(index) : index - 1);
}

function showPosition(index) {
  if (!session || session.index === index) return;
  session.index = index;
  byId('reader-page').value = String(index);
  byId('prev-page').disabled = index === 0;
  byId('next-page').disabled = index + spreadSize(index) >= session.pages.regular.length;
  session.update(index);
}

function render(anchor, store = true) {
  resetFlip();
  const current = session;
  if (!current?.pages) return;
  disconnect();
  const total = current.pages.regular.length;
  let index = Math.min(total - 1, Math.max(0, anchor));
  if (mode === 'book' && index > 0 && index % 2 === 0) index--;
  stage.className = mode;
  byId('reader-mode').value = mode;
  const jump = byId('reader-page');
  const options = [];
  for (let i = 0; i < total; i += spreadSize(i)) {
    const end = Math.min(total, i + spreadSize(i));
    const label = end === i + 1 ? String(end) : (i + 1) + '–' + end;
    options.push(new Option(label + ' / ' + total, String(i)));
  }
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

  if (mode !== 'scroll') {
    const leaves = [sheet(index)];
    if (spreadSize(index) === 2 && index + 1 < total) leaves.push(sheet(index + 1));
    stage.replaceChildren(...leaves);
    stage.scrollTop = 0;
    leaves.forEach((leaf, offset) => loadSheet(leaf, index + offset, current));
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
  if (mode !== 'scroll') render(index);
  else {
    const sheet = stage.children[index];
    if (sheet) stage.scrollTop = sheet.offsetTop - stage.children[0].offsetTop;
    showPosition(index);
  }
}

export async function openReader(item, chapter, start, update) {
  cleanup();
  const current = { chapter, controller: new AbortController(), index: start, update };
  session = current;
  status.textContent = 'Loading chapter…';
  byId('reader-title').textContent = item.title + ' · ' + chapter.title;
  const provider = chapter.source || 'MangaDex';
  byId('reader-credit').textContent = provider + (chapter.groups?.length ? ' · ' + chapter.groups.map(group => group.name).join(', ') : '');
  byId('reader-quality').value = quality;
  for (const id of ['reader-mode', 'reader-page', 'prev-page', 'next-page', 'reader-quality']) byId(id).disabled = true;
  if (!dialog.open) dialog.showModal();
  try {
    const pages = await fetchPages(current);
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

byId('reader-mode').addEventListener('change', event => {
  if (!session?.pages) return;
  mode = event.target.value;
  remember('manga-flocks-mode', mode);
  render(session.index);
});
byId('reader-quality').addEventListener('change', event => {
  quality = event.currentTarget.value;
  remember('manga-flocks-quality', quality);
  if (session?.pages) render(session.index);
});
// Book spreads use manga order, with the first leaf on the right.
function readingDirection() {
  return mode === 'book' ? -1 : 1;
}

function canFlip(dir) {
  return mode !== 'scroll' && session?.pages &&
    !byId(dir > 0 ? 'next-page' : 'prev-page').disabled;
}

let drag, motion, skipClick = false;
function resetFlip() {
  motion?.cancel();
  motion = drag = null;
}

function fold(dir, opening = false) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const right = (dir * readingDirection() > 0) !== opening;
  const leaf = mode === 'book' && stage.childElementCount === 2 ? stage.children[right ? 0 : 1] : stage.firstElementChild;
  const sign = right ? -1 : 1;
  const frames = [0, .5, 1].map(t => ({
    transformOrigin: right ? 'left center' : 'right center',
    transform: `perspective(${leaf.clientWidth * 2}px) rotateY(${sign * 90 * t}deg) skewY(${sign * Math.sin(t * Math.PI) * 2}deg)`,
    boxShadow: `inset ${sign * 55 * t}px 0 65px #39200855, 0 8px ${32 * t}px rgba(0,0,0,${t * .35})`,
    filter: `brightness(${1 - t * .24})`
  }));
  motion = leaf.animate(opening ? frames.reverse() : frames, {
    duration: 240, easing: opening ? 'ease-out' : 'ease-in', fill: 'both'
  });
  return motion;
}

function flip(dir) {
  if (mode === 'scroll') return turn(dir);
  if (!canFlip(dir)) return resetFlip();
  const outgoing = drag?.dir === dir ? motion : (resetFlip(), fold(dir));
  drag = null;
  function land() {
    if (outgoing && motion !== outgoing) return;
    resetFlip();
    turn(dir);
    const incoming = fold(dir, true);
    if (incoming) incoming.onfinish = () => {
      if (motion === incoming) resetFlip();
    };
  }
  if (!outgoing) return land();
  outgoing.onfinish = land;
  outgoing.play();
}

stage.addEventListener('pointerdown', e => {
  skipClick = false;
  if (!e.isPrimary) return resetFlip();
  if (e.button || e.target.closest('button') || !stage.firstElementChild) return;
  if (mode === 'scroll') return;
  if (e.pointerType === 'mouse') e.preventDefault();
  resetFlip();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
stage.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  const dx = (drag.x - e.clientX) * readingDirection();
  if (!drag.dir) {
    if (Math.abs(dx) < 9) return;
    if (Math.abs(dx) < Math.abs(e.clientY - drag.y) * 1.4 || !canFlip(Math.sign(dx))) return resetFlip();
    drag.dir = Math.sign(dx);
    stage.setPointerCapture(e.pointerId);
    skipClick = true;
    fold(drag.dir)?.pause();
  }
  if (motion) motion.currentTime = Math.max(0, Math.min(215, dx * drag.dir / stage.clientWidth * 380));
});
stage.addEventListener('pointercancel', resetFlip);
stage.addEventListener('pointerup', e => {
  if (drag?.id !== e.pointerId) return;
  if (drag.dir && (drag.x - e.clientX) * readingDirection() * drag.dir > 42) return flip(drag.dir);
  drag = null;
  if (motion) {
    const returning = motion;
    motion.onfinish = () => { if (motion === returning) resetFlip(); };
    motion.reverse();
  }
});
byId('prev-page').addEventListener('click', () => flip(-1));
byId('next-page').addEventListener('click', () => flip(1));
byId('reader-page').addEventListener('change', event => move(Number(event.currentTarget.value)));
dialog.addEventListener('keydown', event => {
  if (event.target.tagName === 'SELECT' || mode === 'scroll' || !session?.pages) return;
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    flip((event.key === 'ArrowLeft' ? -1 : 1) * readingDirection());
  }
});
dialog.addEventListener('close', cleanup);

stage.addEventListener('click', event => {
  if (skipClick || mode === 'scroll' || event.target.closest('button')) return;
  const bounds = stage.getBoundingClientRect();
  const fraction = (event.clientX - bounds.left) / bounds.width;
  if (fraction < .3 || fraction > .7) flip((fraction < .3 ? -1 : 1) * readingDirection());
});
