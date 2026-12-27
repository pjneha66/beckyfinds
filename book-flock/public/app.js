import { classics, sherlockVolumes, sources } from './catalog.js?v=4';
import { bookSections, readingPages } from './reader.mjs';

const bundledCovers = new Set(['108', '11', '1260', '1342', '1661', '174', '2350', '2701', '35', '69700', '834', '84']);
const byId = id => document.getElementById(id);
const modal = byId('book-dialog');
const editionLookup = byId('find-edition');
const knownBooks = [...classics, ...sherlockVolumes];
const bundledBooks = new Set(knownBooks.map(book => book.id));
let selected;
let collection = [];
let chapters = [];
let searchItems = [];
let readingShelf = [];
let printSize = 19;
let readerPages = [];
let page = 0;
let reading = 0;
let searching = 0;
let progress = {};
try {
  progress = JSON.parse(localStorage.getItem('book-flock-chapter-progress')) ?? {};
  readingShelf = JSON.parse(localStorage.getItem('book-flock-continue')) ?? [];
  printSize = Number(localStorage.getItem('book-flock-type')) || 19;
  modal.classList.toggle('night', localStorage.getItem('book-flock-night') === 'true');
} catch {}
modal.style.setProperty('--reading-size', printSize + 'px');
const nightMode = modal.classList.contains('night');
byId('reader-theme').setAttribute('aria-pressed', String(nightMode));
byId('reader-theme').textContent = nightMode ? 'Day mode' : 'Night mode';

function key(value) {
  return value.toLowerCase().replace(/\bthe\b|[^\p{L}\p{N}]/gu, '');
}

function knownEdition(book) {
  if (book.access === 'read' || book.access === 'scan') return book;
  const sameAuthor = candidate => {
    const names = candidate.author.toLowerCase().match(/[\p{L}]+/gu) ?? [];
    const incoming = (book.author || '').toLowerCase();
    return names.length && names.every(name => incoming.includes(name));
  };
  const exact = knownBooks.find(item => key(item.title) === key(book.title) && sameAuthor(item));
  if (exact) return { ...exact, cover: book.cover || exact.cover };
  const holmes = sameAuthor(sherlockVolumes[0]);
  if (holmes && /sherlock holmes/i.test(book.title) && /complete|collection|collected/i.test(book.title)) {
    return { ...book, title: 'The Complete Sherlock Holmes', access: 'collection', source: 'Project Gutenberg' };
  }
  if (holmes) {
    const variant = sherlockVolumes.find(item => key(book.title).startsWith(key(item.title)));
    if (variant) return { ...variant, cover: book.cover || variant.cover };
  }
  return book;
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

async function api(path) {
  const response = await fetch(path);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Please try again.');
  return result;
}

function showPicks(items) {
  const next = byId('picks');
  const deck = byId('feature');
  let index = 0;
  next.hidden = items.length <= 3;
  next.onclick = () => {
    const picks = Array.from({ length: Math.min(3, items.length) }, (_, i) =>
      tile(items[(index + i) % items.length], true));
    deck.replaceChildren(...picks);
    index = (index + 3) % items.length;
  };
  next.onclick();
}

function tile(book, eager = false) {
  const button = node('button', '', 'book');
  button.type = 'button';
  button.setAttribute('aria-label', book.title);
  const cover = node('span', '', 'cover');
  const fallback = node('span', book.title, 'cover-fallback');
  cover.append(fallback);
  const image = node('img');
  image.alt = '';
  image.loading = eager ? 'eager' : 'lazy';
  if (eager) image.fetchPriority = 'high';
  const id = book.id.startsWith('pg:') ? book.book : null;
  const bundled = id && bundledCovers.has(id) ? './covers/pg-' + id + '.webp' : '';
  const curated = classics.find(classic => classic.id === book.id)?.cover;
  const covers = [...new Set([bundled, book.cover, book.alternateCover, curated].filter(Boolean))];
  function nextCover() {
    const next = covers.shift();
    if (next) image.src = next;
    else image.remove();
  }
  if (covers.length) {
    image.addEventListener('load', () => fallback.remove(), { once: true });
    image.addEventListener('error', nextCover);
    nextCover();
    cover.append(image);
  }
  button.append(cover, node('span', book.title, 'book-title'),
    node('span', book.author || book.source, 'book-meta'));
  const access = knownEdition(book).access;
  if (['read', 'scan', 'collection'].includes(access)) button.append(node('span', 'Read here', 'book-access'));
  else button.append(node('span', 'Catalog details', 'book-meta'));
  button.addEventListener('click', () => openBook(book));
  return button;
}

function renderContinue() {
  byId('continue').hidden = !readingShelf.length;
  byId('resume-shelf').replaceChildren(...readingShelf.map(tile));
}

function displayHeading(value) {
  if (value !== value.toUpperCase()) return value;
  return value.toLowerCase().replace(/\b[\p{L}]+\b/gu, word =>
    /^[ivxlcdm]+$/.test(word) ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)
  );
}

function settings(open) {
  byId('reader-panel').hidden = !open;
  byId('reader-settings').setAttribute('aria-expanded', String(open));
}

function showPage(index) {
  resetFlip();
  page = index;
  const reader = byId('reader');
  const current = readerPages[page];
  const paragraphs = current.paragraphs.map(paragraph => node('p', paragraph));
  if (current.title) paragraphs.unshift(node('h3', displayHeading(current.title), 'chapter-title'));
  reader.replaceChildren(...paragraphs);
  reader.scrollTop = 0;
  byId('previous').disabled = page === 0;
  byId('next').disabled = page === readerPages.length - 1;
  byId('position').textContent = (page + 1) + ' / ' + readerPages.length;
  const chapter = chapters.findLast(item => item.page <= page);
  if (chapter) byId('chapters').value = String(chapter.page);
  progress[selected.id] = page;
  readingShelf = [selected, ...readingShelf.filter(item => item.id !== selected.id)].slice(0, 6);
  try {
    localStorage.setItem('book-flock-chapter-progress', JSON.stringify(progress));
    localStorage.setItem('book-flock-continue', JSON.stringify(readingShelf));
  } catch {}
}

function options(control, values) {
  control.replaceChildren(...values.map(([label, value]) => {
    const choice = node('option', label);
    choice.value = String(value);
    return choice;
  }));
}

async function openBook(book) {
  const edition = knownEdition(book);
  collection = edition.access === 'collection' ? sherlockVolumes : [];
  const volumes = byId('volumes');
  byId('volume-label').hidden = !collection.length;
  if (collection.length) {
    options(volumes, collection.map(item => [item.title, item.id]));
    const resume = readingShelf.find(item => collection.some(volume => volume.id === item.id));
    const volume = collection.find(item => item.id === resume?.id) || collection[0];
    volumes.value = volume.id;
    return openEdition({ ...volume, cover: book.cover }, edition.title);
  }
  return openEdition(edition);
}

async function openEdition(book, collectionTitle = '') {
  selected = book;
  const current = ++reading;
  const readable = ['read', 'scan'].includes(book.access);
  modal.classList.toggle('reading', readable);
  byId('book-title').textContent = book.title;
  byId('book-title').title = collectionTitle ? collectionTitle + ' · ' + book.title : book.title;
  byId('book-meta').textContent = book.author || book.source;
  byId('reader-settings').hidden = true;
  settings(false);
  byId('reader').replaceChildren();
  byId('reader-nav').hidden = true;
  byId('reader-tools').hidden = true;
  byId('chapter-label').hidden = true;
  byId('reader-notices').hidden = true;
  byId('reader-notices').open = false;
  byId('notice-text').textContent = '';
  editionLookup.hidden = readable || !book.author || book.title.length > 240 || book.author.length > 240;
  editionLookup.disabled = false;
  editionLookup.textContent = 'Find a readable edition';
  editionLookup.dataset.related = '';
  byId('book-status').textContent = readable ? 'Opening the edition…'
    : editionLookup.hidden ? 'A readable edition is unavailable here.' : 'Catalog listing';
  if (!modal.open) modal.showModal();
  if (book.access === 'scan' && /^ia:[a-z0-9][a-z0-9_.-]{0,149}$/i.test(book.id)) {
    const frame = node('iframe', '', 'scan-reader');
    frame.title = 'Public scan of ' + book.title;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.src = 'https://archive.org/embed/' + encodeURIComponent(book.id.slice(3)) + '?ui=embed';
    byId('reader').append(frame);
    byId('book-status').textContent = '';
    return;
  }
  if (book.access !== 'read') return;
  try {
    const source = book.source === 'Standard Ebooks' ? 'standard' : 'gutenberg';
    const text = bundledBooks.has(book.id)
      ? await fetch('./text/' + book.book + '.txt').then(response => {
          if (!response.ok) throw new Error('This edition is temporarily unavailable.');
          return response.text();
        })
      : (await api('./api/read/' + source + '?' + new URLSearchParams({ book: book.book }))).text;
    if (current !== reading) return;
    const { content, notices } = source === 'gutenberg' ? bookSections(text) : { content: text, notices: '' };
    const bookLayout = readingPages(content);
    readerPages = bookLayout.pages;
    chapters = bookLayout.chapters;
    if (!readerPages.length) throw new Error('This edition has no readable text.');
    const editionNotes = [bookLayout.front, notices].filter(Boolean).join('\n\n');
    byId('notice-text').textContent = editionNotes;
    byId('reader-notices').hidden = !editionNotes;
    byId('chapter-label').hidden = !chapters.length;
    options(byId('chapters'), chapters.map(chapter => [displayHeading(chapter.title), chapter.page]));
    const start = Math.min(readerPages.length - 1, Math.max(0, Number(progress[book.id]) || 0));
    showPage(start);
    byId('reader-tools').hidden = false;
    byId('reader-settings').hidden = false;
    byId('reader-nav').hidden = false;
    byId('book-status').textContent = '';
  } catch (error) {
    if (current === reading) byId('book-status').textContent = error.message || 'This edition is temporarily unavailable.';
  }
}

editionLookup.addEventListener('click', async () => {
  if (editionLookup.dataset.related) {
    modal.close();
    byId('readable-only').checked = true;
    byId('search-form').requestSubmit();
    byId('search-results').scrollIntoView({ block: 'start' });
    return;
  }
  const book = selected;
  const current = reading;
  const status = byId('book-status');
  editionLookup.disabled = true;
  status.textContent = 'Looking for a readable edition…';
  try {
    const { item } = await api('./api/edition?' + new URLSearchParams({ title: book.title, author: book.author }));
    if (current !== reading || !modal.open) return;
    if (item) {
      await openBook(item);
      return;
    }
    status.textContent = 'Project Gutenberg has no matching edition for this title.';
    if (byId('query').value.trim().length >= 2 && !byId('readable-only').checked) {
      editionLookup.dataset.related = 'true';
      editionLookup.textContent = 'Show readable search results';
    } else {
      editionLookup.hidden = true;
    }
  } catch (error) {
    if (current === reading && modal.open) status.textContent = error.message || 'Edition lookup is temporarily unavailable.';
  } finally {
    if (current === reading) editionLookup.disabled = false;
  }
});

byId('previous').addEventListener('click', () => flip(-1));
byId('next').addEventListener('click', () => flip(1));

const surface = byId('reader');
function canFlip(dir) {
  return page + dir >= 0 && page + dir < readerPages.length;
}

let drag, motion, skipClick = false;
function resetFlip() {
  motion?.cancel();
  motion = drag = null;
}

function fold(dir, opening = false) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const right = (dir > 0) !== opening;
  const leaf = surface;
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
  if (!canFlip(dir)) return resetFlip();
  const outgoing = drag?.dir === dir ? motion : (resetFlip(), fold(dir));
  drag = null;
  function land() {
    if (outgoing && motion !== outgoing) return;
    resetFlip();
    showPage(page + dir);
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
  if (e.pointerType === 'mouse') {
    const rect = surface.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x > .22 && x < .78) return;
    e.preventDefault();
  }
  resetFlip();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
surface.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  const dx = drag.x - e.clientX;
  if (!drag.dir) {
    if (Math.abs(dx) < 9) return;
    if (Math.abs(dx) < Math.abs(e.clientY - drag.y) * 1.4 || !canFlip(Math.sign(dx)) || window.getSelection()?.toString().trim()) return resetFlip();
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
surface.addEventListener('click', (e) => {
  if (skipClick) return;
  if (!readerPages.length) return;
  if (window.getSelection()?.toString().trim()) return;
  const rect = surface.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
  if (ratio < 0.22 && page > 0) flip(-1);
  else if (ratio > 0.78 && page + 1 < readerPages.length) flip(1);
});
byId('reader-settings').addEventListener('click', () => settings(byId('reader-panel').hidden));
byId('chapters').addEventListener('change', event => {
  showPage(Number(event.currentTarget.value));
  settings(false);
  byId('reader-settings').focus();
});
modal.addEventListener('cancel', event => {
  if (!byId('reader-panel').hidden) {
    event.preventDefault();
    settings(false);
    byId('reader-settings').focus();
  }
});
byId('volumes').addEventListener('change', event => {
  const volume = collection.find(book => book.id === event.currentTarget.value);
  if (volume) openEdition(volume, 'The Complete Sherlock Holmes');
});
for (const [id, step] of [['smaller', -1], ['larger', 1]]) {
  byId(id).addEventListener('click', () => {
    printSize = Math.min(28, Math.max(15, printSize + step));
    modal.style.setProperty('--reading-size', printSize + 'px');
    try { localStorage.setItem('book-flock-type', String(printSize)); } catch {}
  });
}
byId('reader-theme').addEventListener('click', event => {
  const night = modal.classList.toggle('night');
  event.currentTarget.setAttribute('aria-pressed', String(night));
  event.currentTarget.textContent = night ? 'Day mode' : 'Night mode';
  try { localStorage.setItem('book-flock-night', String(night)); } catch {}
});
modal.addEventListener('close', () => {
  resetFlip();
  reading++;
  byId('reader').replaceChildren();
  renderContinue();
});
renderContinue();

showPicks(classics);
byId('classics').append(...classics.map((book, idx) => tile(book, idx < 4)));
byId('directory').append(...sources.map(([name, description]) => {
  const row = node('li');
  row.append(node('strong', name), node('p', description));
  return row;
}));

api('./api/releases').then(({ items }) => {
  byId('releases').replaceChildren(...items.map(tile));
  byId('release-status').textContent = items.length ? '' : 'No new editions found.';
}).catch(() => { byId('release-status').textContent = 'Could not load new editions. Try again later.'; });

function showResults() {
  const source = byId('source-filter').value || 'all';
  const items = searchItems.filter(item => source === 'all' || source === item.source);
  byId('results').replaceChildren(...items.map(tile));
  return items.length;
}

byId('source-filter').addEventListener('change', () => {
  const count = showResults();
  byId('search-status').textContent = count ? count + (count === 1 ? ' title' : ' titles') : 'No matching titles in this catalog.';
});

byId('search-form').addEventListener('submit', async event => {
  event.preventDefault();
  const query = byId('query').value.trim();
  if (query.length < 2) return;
  const current = ++searching;
  const readable = byId('readable-only').checked;
  byId('search-catalog').hidden = readable;
  if (readable) byId('source-filter').value = 'all';
  searchItems = [];
  byId('search-results').hidden = false;
  byId('results-title').textContent = 'Results for “' + query + '”';
  byId('search-status').textContent = 'Searching…';
  byId('results').replaceChildren();
  try {
    const result = await api('./api/search?' + new URLSearchParams({ q: query, readable: readable ? '1' : '0' }));
    if (current !== searching) return;
    searchItems = result.items;
    const count = showResults();
    byId('search-status').textContent = (count ? count + (count === 1 ? ' title' : ' titles') : readable ? 'No matching readable editions' : 'No matching titles') +
      (result.unavailable?.length ? ' · Could not reach ' + result.unavailable.join(', ') + '.' : '');
  } catch (error) {
    if (current !== searching) return;
    const queryText = query.toLocaleLowerCase();
    const local = knownBooks.filter(book => (book.title + ' ' + book.author).toLocaleLowerCase().includes(queryText));
    searchItems = local;
    showResults();
    byId('search-status').textContent = local.length ? 'Showing matches from the classics shelf.' : error.message;
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
