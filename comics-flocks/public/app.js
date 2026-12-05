import { openReader } from './reader.js?v=3';
import { openCbz } from './cbz.js';

const byId = id => document.getElementById(id);
const source = byId('source');
const titleDialog = byId('title-dialog');
const queryInput = byId('query');
const storageKey = key => 'comics-flocks-' + key;
const chaptersPerPage = 48;
let saved = readStorage('saved');
let progress = readStorage('progress');
let catalogRequest = 0;
let titleRequest = 0;
let feed = 'latest';
let query = '';
let page = 1;

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(key)));
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function saveStorage(key, value) {
  try { localStorage.setItem(storageKey(key), JSON.stringify(value)); } catch {}
}

function el(tag, text = '', css = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = css;
  return node;
}

function button(text, onClick, css) {
  const node = el('button', text, css);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

async function api(endpoint, parameters) {
  const response = await fetch('./api/' + endpoint + '?' + new URLSearchParams(parameters));
  if (!response.headers.get('Content-Type')?.includes('application/json')) throw new Error('The source is unavailable. Try again.');
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'The source is unavailable.');
  return payload;
}

function cover(item, eager = false) {
  const frame = el('span', '', 'cover');
  const fallback = el('span', item.title, 'cover-fallback');
  frame.append(fallback);
  if (item.cover) {
    const image = el('img');
    image.alt = '';
    image.loading = eager ? 'eager' : 'lazy';
    if (eager) image.fetchPriority = 'high';
    image.referrerPolicy = 'no-referrer';
    const alternatives = [item.cover, item.coverRelay].filter(Boolean);
    image.addEventListener('load', () => fallback.remove(), { once: true });
    image.addEventListener('error', () => {
      if (alternatives.length) image.src = alternatives.shift();
      else image.remove();
    });
    image.src = alternatives.shift();
    frame.append(image);
  }
  return frame;
}

function tile(item, resume, eager = false) {
  const card = button('', () => resume ? read(item, resume.chapter, resume.page) : showTitle(item), 'card');
  card.append(cover(item, eager), el('span', item.title, 'card-title'),
    el('span', resume ? resume.chapter.title + ' · Page ' + (resume.page + 1)
      : [item.provider, item.latest].filter(Boolean).join(' · '), 'card-source'));
  return card;
}

function shelves() {
  byId('saved-grid').replaceChildren(...saved.map(item => tile(item)));
  byId('empty-saved').hidden = saved.length > 0;
  byId('resume').hidden = !progress.length;
  byId('resume-grid').replaceChildren(...progress.map(entry => tile(entry.item, entry)));
}

function read(item, chapter, initialPage) {
  const previous = progress.find(entry => entry.item.key === item.key && entry.chapter.id === chapter.id);
  openReader(item, chapter, initialPage ?? previous?.page ?? 0, position => {
    progress = [{ item, chapter, page: position }, ...progress.filter(entry => entry.item.key !== item.key)].slice(0, 12);
    saveStorage('progress', progress);
    shelves();
  });
}

function browseGoldenAge() {
  source.value = 'archive';
  query = queryInput.value = '';
  if (titleDialog.open) titleDialog.close();
  load();
  byId('catalog').scrollIntoView();
}

async function load(append = false) {
  const request = ++catalogRequest;
  const status = byId('catalog-status');
  const grid = byId('catalog-grid');
  const more = byId('catalog-more');
  const activeSource = source.value;
  byId('popular').textContent = activeSource === 'readcomics' ? 'Directory' : 'Popular';
  byId('comick-source-label').hidden = activeSource !== 'comick';
  const requestedPage = append ? page + 1 : 1;
  more.hidden = true;
  if (!append) grid.replaceChildren();
  byId('catalog-heading').textContent = query ? 'Search results' : 'Discover';
  if (activeSource === 'comick' && !query) {
    status.textContent = 'Enter a title to search Comick.';
    return;
  }
  status.textContent = 'Loading titles…';
  try {
    const result = await api('catalog', { source: activeSource, q: query, feed, page: requestedPage, comickSource: byId('comick-source').value });
    if (request !== catalogRequest) return;
    grid.append(...result.items.map((item, idx) => tile(item, null, !append && idx < 4)));
    if (!query && !byId('spotlight').children.length && result.items[0]) byId('spotlight').append(tile(result.items[0], null, true));
    page = requestedPage;
    more.hidden = !result.more;
    status.textContent = result.notice || (result.items.length ? '' : 'No titles found.');
    if (activeSource === 'batcave' && result.notice) {
      status.append(document.createTextNode(' '), button('Browse Golden Age Comics', browseGoldenAge));
    }
  } catch (error) {
    if (request !== catalogRequest) return;
    status.replaceChildren(document.createTextNode(error.message + ' '), button('Retry', () => load(append)));
  }
}

async function showTitle(item) {
  const request = ++titleRequest;
  byId('title-name').textContent = item.title;
  const panel = byId('title-detail');
  const summary = el('p', item.summary || '', 'detail-copy');
  const actions = el('div', '', 'detail-actions');
  const save = button('', () => {
    saved = saved.some(entry => entry.key === item.key)
      ? saved.filter(entry => entry.key !== item.key) : [item, ...saved];
    saveStorage('saved', saved);
    syncSaved();
    shelves();
  });
  function syncSaved() {
    const exists = saved.some(entry => entry.key === item.key);
    save.textContent = exists ? 'Remove from shelf' : 'Save to shelf';
    save.setAttribute('aria-pressed', String(exists));
  }
  syncSaved();
  actions.append(save);
  if (item.url && item.source !== 'getcomics') {
    const original = el('a', 'Open source listing');
    original.href = item.url;
    original.rel = 'noopener noreferrer';
    original.target = '_blank';
    actions.append(original);
  }
  if (item.source === 'batcave') actions.append(button('Browse Golden Age Comics', browseGoldenAge));
  const info = el('div');
  info.append(el('p', item.provider, 'detail-meta'), summary, actions);
  const head = el('div', '', 'detail-head');
  head.append(cover(item, true), info);
  const controls = el('div', '', 'chapter-tools');
  const order = el('select');
  order.setAttribute('aria-label', 'Chapter order');
  order.append(new Option('Newest first', 'desc'), new Option('Oldest first', 'asc'));
  if (item.source !== 'archive') controls.append(el('h3', 'Chapters'), order);
  controls.hidden = ['getcomics', 'batcave', 'readcomics'].includes(item.source);
  const state = el('p', 'Loading chapters…', 'chapter-status');
  state.setAttribute('role', 'status');
  if (item.source === 'getcomics' || item.source === 'batcave') {
    const input = el('input');
    input.type = 'file';
    input.accept = '.cbz,application/x-cbz';
    input.hidden = true;
    actions.append(button('Open CBZ file', () => input.click()), input);
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      state.textContent = 'Opening CBZ…';
      try {
        const archive = await openCbz(file);
        if (request !== titleRequest || !titleDialog.open) return;
        state.textContent = '';
        openReader(item, { title: file.name.replace(/\.cbz$/i, '') }, 0, () => {}, archive);
      } catch (error) {
        if (request === titleRequest) state.textContent = error.message || 'The CBZ file could not be opened.';
      }
    });
  }
  const list = el('ul', '', 'chapter-list');
  let chapters = [];
  let shown = chaptersPerPage;
  const more = button('Load more chapters', () => { shown += chaptersPerPage; renderChapters(); });
  more.hidden = true;
  function renderChapters() {
    const ordered = order.value === 'asc' ? [...chapters].reverse() : chapters;
    list.replaceChildren(...ordered.slice(0, shown).map(chapter => {
      const row = el('li');
      row.append(button(chapter.title, () => read(item, chapter)));
      return row;
    }));
    more.hidden = shown >= chapters.length;
  }
  order.addEventListener('change', () => { shown = chaptersPerPage; renderChapters(); });
  panel.replaceChildren(head, controls, state, list, more);
  if (!titleDialog.open) titleDialog.showModal();
  titleDialog.scrollTo(0, 0);
  try {
    const parameters = { source: item.source, id: item.id };
    if (item.url) parameters.url = item.url;
    const data = await api('title', parameters);
    if (request !== titleRequest) return;
    chapters = data.chapters;
    summary.textContent = data.summary || item.summary || '';
    state.textContent = data.notice || (chapters.length ? '' : 'No chapters found on this source.');
    if (!data.listingOnly) renderChapters();
  } catch (error) {
    if (request === titleRequest) state.replaceChildren(document.createTextNode(error.message + ' '), button('Retry', () => showTitle(item)));
  }
}

titleDialog.addEventListener('close', () => titleRequest++);
byId('search-form').addEventListener('submit', event => {
  event.preventDefault();
  query = queryInput.value.trim();
  load();
  byId('catalog').scrollIntoView();
});
for (const value of ['latest', 'popular']) {
  byId(value).addEventListener('click', () => {
    feed = value;
    query = queryInput.value = '';
    for (const tab of ['latest', 'popular']) byId(tab).setAttribute('aria-pressed', String(tab === value));
    load();
  });
}
source.addEventListener('change', () => load());
byId('comick-source').addEventListener('change', () => load());
byId('catalog-more').addEventListener('click', () => load(true));
byId('clear-resume').addEventListener('click', () => {
  progress = [];
  saveStorage('progress', progress);
  shelves();
  byId('latest').focus();
});
const shelfCbzBtn = byId('shelf-cbz-btn');
const shelfCbzInput = byId('shelf-cbz-input');
if (shelfCbzBtn && shelfCbzInput) {
  shelfCbzBtn.addEventListener('click', () => shelfCbzInput.click());
  shelfCbzInput.addEventListener('change', async () => {
    const file = shelfCbzInput.files?.[0];
    shelfCbzInput.value = '';
    if (!file) return;
    const status = byId('empty-saved');
    const prevText = status.textContent;
    status.hidden = false;
    status.textContent = 'Opening CBZ…';
    try {
      const archive = await openCbz(file);
      status.textContent = prevText;
      status.hidden = saved.length > 0;
      const title = file.name.replace(/\.cbz$/i, '');
      openReader({ title, provider: 'Local CBZ' }, { title }, 0, () => {}, archive);
    } catch (error) {
      status.textContent = error.message || 'The CBZ file could not be opened.';
    }
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

shelves();
load();
