import { browserHtml, batPages, readComicsPages } from './sources.mjs';
import { openComic, openIssue } from './cbz.js?v=25';
export function launchLive(url) {
  sessionStorage.setItem('launchLive', url);
  location.assign('/live?url=' + encodeURIComponent(url));
}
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

let mode = saved('comics-flocks-mode', 'paged');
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
  resetFlip();
  disconnect();
  session?.controller.abort();
  session?.archive?.close?.();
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
    if (current.archive && mode !== 'scroll' && !navigator.connection?.saveData) {
      const next = index + spreadSize(current.index);
      if (next < current.archive.length) localImage(current.archive, next, current.controller.signal).catch(() => {});
    }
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
  if ([403, 502].includes(response.status) && ['batcave', 'readcomics'].includes(source)) {
    const load = source === 'batcave' ? batPages : readComicsPages;
    const direct = await load(id, target => browserHtml(target, current.controller.signal)).catch(() => null);
    if (direct) {
      direct.regular = direct.regular.map(path => new URL(path, location.href).searchParams.get('url'));
      return direct;
    }
  }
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

function pageMenu(index, total, scanning) {
  const jump = byId('reader-page');
  const options = [];
  for (let i = 0; i < total; i += spreadSize(i)) {
    const end = Math.min(total, i + spreadSize(i));
    const label = end === i + 1 ? String(end) : (i + 1) + '–' + end;
    options.push(new Option(label + ' / ' + (scanning ? total + '+' : total), String(i)));
  }
  jump.replaceChildren(...options);
  jump.value = String(index);
}

function sheet(i) {
  const figure = document.createElement('figure');
  figure.className = 'reader-sheet';
  figure.dataset.index = String(i);
  const label = document.createElement('p');
  label.textContent = 'Loading page ' + (i + 1) + '…';
  figure.append(label);
  return figure;
}


// Unindexed archives expose pages in file order while we skip over their data.
async function discoverPages(current) {
  const { archive, pages } = current;
  while (await archive.advance()) {
    if (session !== current) return;
    const index = pages.regular.length;
    pages.regular.push(undefined);
    if (mode === 'scroll') {
      const element = sheet(index);
      stage.append(element);
      observer.observe(element);
      visibility.observe(element);
    } else if (mode === 'book' && index === current.index + 1 && current.index > 0) {
      const element = sheet(index);
      stage.append(element);
      loadSheet(element, index, current);
    } else if (index === current.index + spreadSize(current.index) && stage.querySelector('img') && !navigator.connection?.saveData) {
      localImage(archive, index, current.controller.signal).catch(() => {});
    }
    byId('next-page').disabled = current.index + spreadSize(current.index) >= archive.length;
    const jump = byId('reader-page');
    if (mode !== 'book' || index % 2) jump.add(new Option(String(index + 1), String(index)));
    else jump.options[jump.length - 1].text = index + '–' + (index + 1);
    const selected = jump.selectedOptions[0];
    selected.text = selected.text.split(' / ')[0] + ' / ' + archive.length + '+';
  }
  if (session !== current) return;
  current.scanning = false;
  pageMenu(current.index, archive.length, false);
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
  pageMenu(index, total, current.scanning);
  if (store) { current.index = -1; showPosition(index); }
  else current.index = index;

  if (mode !== 'scroll') {
    if (current.archive) {
      for (const [key, pending] of cache) {
        const page = Number(key.slice('local:'.length));
        if (page >= index - 2 && page <= index + 3) continue;
        cache.delete(key);
        pending.then(url => URL.revokeObjectURL(url)).catch(() => {});
      }
    }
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

export function localReaderButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Open CBZ, CBR or page images';
  const input = document.createElement('input');
  input.type = 'file';
  input.multiple = true;
  input.accept = '.cbz,.cbr,image/jpeg,image/png,image/webp,image/avif';
  button.onclick = () => input.click();
  input.onchange = async () => {
    const files = Array.from(input.files);
    input.value = '';
    if (!files.length) return;
    button.disabled = true;
    const parent = button.closest('dialog');
    try {
      const images = files.every(file => /^image\/(jpeg|png|webp|avif)$/.test(file.type));
      if (!images && files.length > 1) throw new Error('Choose one comic or multiple page images.');
      files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      const archive = images ? { length: files.length, page: async index => files[index] } : await openComic(files[0]);
      if (!button.isConnected || (parent && !parent.open) || (!parent && document.querySelector('dialog[open]'))) return archive.close?.();
      const title = files[0].name.replace(/\.cb[rz]$/i, '');
      openReader({ title, provider: 'Local comic' }, { title: images ? 'Saved pages' : 'Local file' }, 0, () => {}, archive);
    } catch (error) {
      button.textContent = (error.message || 'Cannot open comic.') + ' Try again';
    } finally { button.disabled = false; }
  };
  return button;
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
    if (!archive && chapter.source === 'getcomics') {
      status.textContent = 'Opening issue…';
      current.archive = archive = await openIssue(chapter.id, current.controller.signal, chapter);
      if (session !== current) return archive.close?.();
    }
    current.scanning = !!archive?.advance;
    while (current.scanning && archive.length <= start) current.scanning = await archive.advance();
    const pages = archive ? { regular: Array.from({ length: archive.length }), saver: [] } : await fetchPages(current);
    if (session !== current) return;
    current.pages = pages;
    byId('reader-credit').textContent = provider + (pages.groups?.length ? ' · ' + pages.groups.map(group => group.name).join(', ') : '');
    for (const id of ['reader-mode', 'reader-page', 'reader-quality']) byId(id).disabled = false;
    byId('reader-quality').disabled = !pages.saver?.length;
    status.textContent = '';
    render(start);
    if (current.scanning) await discoverPages(current).catch((error) => {
      if (session === current) status.textContent = error.message?.startsWith('Missing CBR volume') ? error.message : 'Could not load more pages. Reopen the issue to retry.';
    });
  } catch (error) {
    if (session !== current) return;
    current.controller.abort();
    status.textContent = error.message;
    if (chapter.issue || ['readcomics', 'batcave'].includes(chapter.source)) {
      if (chapter.issue) status.textContent = 'Could not verify or load ' + item.title + '. ' + (error.reason || 'Try again or choose the issue file.');
      status.append(' ', localReaderButton());
      const retry = document.createElement('button');
      retry.textContent = 'Retry issue';
      retry.onclick = () => openReader(item, chapter, start, update);
      status.append(' ', retry);
      if (chapter.url) {
        const live = document.createElement('button');
        live.textContent = 'Launch Live View';
        live.onclick = () => launchLive(chapter.url);
        status.append(' ', live);
      }
    }
    if ((!chapter.issue && chapter.source === 'getcomics') || (chapter.url && ['readcomics', 'batcave'].includes(chapter.source))) {
      const link = document.createElement('a');
      link.href = chapter.online || chapter.url;
      link.textContent = chapter.online ? 'Read online ↗' : 'Read on ' + provider;
      if (!['batcave.biz', 'readcomicsonline.ru'].includes(link.hostname)) link.target = '_blank';
      link.rel = 'noopener noreferrer';
      status.append(' ', link);
    }
  }
}

byId('reader-mode').addEventListener('change', event => {
  if (!session?.pages) return;
  mode = event.target.value;
  remember('comics-flocks-mode', mode);
  render(session.index);
});
byId('reader-quality').addEventListener('change', event => {
  quality = event.currentTarget.value;
  remember('comics-flocks-quality', quality);
  if (session?.pages) render(session.index);
});
byId('prev-page').addEventListener('click', () => flip(-1));
byId('next-page').addEventListener('click', () => flip(1));
byId('reader-page').addEventListener('change', event => move(Number(event.currentTarget.value)));
dialog.addEventListener('keydown', event => {
  if (event.target.tagName === 'SELECT' || mode === 'scroll' || !session?.pages) return;
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    flip(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  dialog.classList.remove('chrome-hidden');
  cleanup();
});

let lastTapAt = 0;
const surface = stage;
function canFlip(dir) {
  return mode !== 'scroll' && session?.pages && !stage.querySelector('.zoomed') &&
    !byId(dir > 0 ? 'next-page' : 'prev-page').disabled;
}

let drag, motion, skipClick = false;
function resetFlip() {
  motion?.cancel();
  motion = drag = null;
}

function fold(dir, opening = false) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const right = (dir > 0) !== opening;
  const leaf = mode === 'book' && stage.childElementCount === 2 ? stage.children[right ? 1 : 0] : stage.firstElementChild;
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
  if (mode === 'scroll' || stage.querySelector('.zoomed')) return turn(dir);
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

surface.addEventListener('pointerdown', e => {
  skipClick = false;
  if (!e.isPrimary) return resetFlip();
  if (e.button || e.target.closest('button') || !surface.firstElementChild) return;
  if (mode === 'scroll' || stage.querySelector('.zoomed')) return;
  if (e.pointerType === 'mouse') e.preventDefault();
  resetFlip();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
surface.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  const dx = drag.x - e.clientX;
  if (!drag.dir) {
    if (Math.abs(dx) < 9) return;
    if (Math.abs(dx) < Math.abs(e.clientY - drag.y) * 1.4 || !canFlip(Math.sign(dx))) return resetFlip();
    drag.dir = Math.sign(dx);
    surface.setPointerCapture(e.pointerId);
    skipClick = true;
    fold(drag.dir)?.pause();
  }
  if (motion) motion.currentTime = Math.max(0, Math.min(215, dx * drag.dir / surface.clientWidth * 380));
});
surface.addEventListener('pointercancel', resetFlip);
surface.addEventListener('pointerup', e => {
  if (drag?.id !== e.pointerId) return;
  if (drag.dir && (drag.x - e.clientX) * drag.dir > 42) return flip(drag.dir);
  drag = null;
  if (motion) {
    const returning = motion;
    motion.onfinish = () => { if (motion === returning) resetFlip(); };
    motion.reverse();
  }
});
stage.addEventListener('click', (e) => {
  if (skipClick) return;
  if (mode === 'scroll' || !session?.pages || e.target.closest('button')) return;
  const now = Date.now();
  const img = e.target.closest('img');
  if (now - lastTapAt < 280 && img) {
    lastTapAt = 0;
    img.classList.toggle('zoomed');
    return;
  }
  lastTapAt = now;
  const rect = stage.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
  if (ratio < 0.28) {
    flip(-1);
  } else if (ratio > 0.72) {
    flip(1);
  } else {
    dialog.classList.toggle('chrome-hidden');
  }
});
