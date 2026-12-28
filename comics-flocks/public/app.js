import { secretWars, issueCover, issueEdition, getComicsListing } from './secret-wars.js?v=20';
import { browserHtml, batCards, batDetail } from './sources.mjs';
import { openReader, localReaderButton, launchLive } from './reader.js?v=36';
import { openComic } from './cbz.js?v=25';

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
    const alternatives = item.source === 'batcave' ? [item.coverRelay || item.cover] :
      [item.cover, item.coverRelay].filter(Boolean);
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

function showPicks(items) {
  const next = byId('picks');
  const deck = byId('spotlight');
  let index = 0;
  next.hidden = items.length <= 3;
  next.onclick = () => {
    const picks = Array.from({ length: Math.min(3, items.length) }, (_, i) =>
      tile(items[(index + i) % items.length], null, true));
    deck.replaceChildren(...picks);
    index = (index + 3) % items.length;
  };
  next.onclick();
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

const androidReader = location.search === '?androidReader=1' && navigator.userAgent.includes('; wv)');
if (androidReader) document.querySelector('.brand').href = './?androidReader=1';
const readerSites = { batcave: 'https://batcave.biz/', readcomics: 'https://readcomicsonline.ru/' };

function read(item, chapter, initialPage) {
  const site = readerSites[item.source];
  if (androidReader && ['readcomics', 'batcave'].includes(item.source) && site && chapter.url?.startsWith(site)) {
    location.assign(chapter.url);
    return;
  }
  const previous = progress.find(entry => entry.item.key === item.key && entry.chapter.id === chapter.id);
  openReader(item, chapter, initialPage ?? previous?.page ?? 0, position => {
    progress = [{ item, chapter, page: position }, ...progress.filter(entry => entry.item.key !== item.key)].slice(0, 12);
    saveStorage('progress', progress);
    shelves();
  });
}

function sourceLink(text, url) {
  const link = el('a', text);
  link.href = url;
  link.rel = 'noopener noreferrer';
  if (!['batcave.biz', 'readcomicsonline.ru'].includes(link.hostname)) link.target = '_blank';
  return link;
}

async function load(append = false) {
  const request = ++catalogRequest;
  const status = byId('catalog-status');
  const grid = byId('catalog-grid');
  const more = byId('catalog-more');
  const activeSource = source.value;
  const live = byId('live-launch');
  live.hidden = !Object.hasOwn(readerSites, activeSource);
  live.textContent = androidReader ? 'Open ' + source.selectedOptions[0].text + ' in app' : 'Launch Live View';
  live.onclick = () => androidReader ? location.assign(readerSites[activeSource]) : launchLive(readerSites[activeSource]);
  queryInput.placeholder = ['readcomics', 'batcave'].includes(activeSource) ? 'Search or paste issue link' : 'Search comics…';
  byId('popular').hidden = ['getcomics', 'batcave'].includes(activeSource);
  if (byId('popular').hidden) {
    feed = 'latest';
    byId('latest').setAttribute('aria-pressed', 'true');
    byId('popular').setAttribute('aria-pressed', 'false');
  }
  byId('popular').textContent = activeSource === 'readcomics' ? 'Directory' : 'Popular';
  byId('comick-source-label').hidden = activeSource !== 'comick';
  const requestedPage = append ? page + 1 : 1;
  more.hidden = true;
  if (!append) {
    grid.replaceChildren();
    showPicks([]);
  }
  byId('catalog-heading').textContent = query ? 'Search results' : 'Discover';
  if (activeSource === 'comick' && !query) {
    status.textContent = 'Enter a title to search Comick.';
    return;
  }
  status.textContent = 'Loading titles…';
  try {
    const result = await api('catalog', { source: activeSource, q: query, feed, page: requestedPage, comickSource: byId('comick-source').value });
    if (request !== catalogRequest) return;
    if (activeSource === 'batcave' && result.denied && result.sourceUrl) {
      const items = await browserHtml(result.sourceUrl).then(batCards).catch(() => []);
      if (request !== catalogRequest) return;
      if (items.length) Object.assign(result, { items, notice: '', sourceUrl: '' });
    }
    grid.append(...result.items.map((item, idx) => tile(item, null, !append && idx < 4)));
    if (!append && result.items.length) showPicks(result.items);
    page = requestedPage;
    more.hidden = !result.more;
    status.textContent = result.notice || (result.items.length ? '' : 'No titles found.');
    if (androidReader && activeSource === 'batcave' && result.sourceUrl?.startsWith(readerSites.batcave)) {
      status.replaceChildren(button('Read BatCave in app', () => location.assign(result.sourceUrl), 'primary'));
    } else if (result.sourceUrl) status.append(' ', localReaderButton(), ' ', sourceLink('Open BatCave on device (uses active VPN)', result.sourceUrl), ' ', button('Retry', () => load()));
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
  const western = ['batcave', 'readcomics'].includes(item.source);
  if (item.url) actions.append(sourceLink(western ? 'Continue to ' + item.provider : 'Open source listing', item.url));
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
  if (western || item.source === 'getcomics') actions.append(localReaderButton());
  const list = el('ul', '', 'chapter-list');
  let chapters = [];
  let shown = chaptersPerPage;
  const more = button('Load more chapters', () => { shown += chaptersPerPage; renderChapters(); });
  more.hidden = true;
  function renderChapters() {
    const ordered = order.value === 'asc' ? [...chapters].reverse() : chapters;
    list.replaceChildren(...ordered.slice(0, shown).map(chapter => {
      const row = el('li');
      row.append(button(western ? 'Read ' + chapter.title : chapter.title, () => read(item, chapter)));
      if (western && !androidReader && chapter.url) {
        row.append(button('Live View', () => launchLive(chapter.url), 'primary'));
        if (chapters.length > 1) row.append(sourceLink('Visit ' + item.provider, chapter.url));
      }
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
    if (item.source === 'batcave' && !data.chapters.length && item.url?.startsWith(readerSites.batcave)) {
      const direct = await batDetail(item.url, browserHtml);
      if (request !== titleRequest) return;
      if (direct.chapters.length) Object.assign(data, direct);
    }
    chapters = data.chapters;
    summary.textContent = data.summary || item.summary || '';
    state.textContent = data.notice || (chapters.length ? '' : 'No chapters found on this source.');
    if (western) {
      controls.hidden = chapters.length < 2;
      const last = progress.find(entry => entry.item.key === item.key);
      const resume = chapters.find(ch => ch.id === last?.chapter.id);
      const start = resume || chapters.at(-1);
      if (start) actions.prepend(button(resume ? 'Continue reading' : 'Read in app', () => read(item, start), 'primary'));
      if (chapters.length === 1) {
        state.textContent = '';
        if (androidReader && start.url?.startsWith(readerSites[item.source])) actions.querySelector('a')?.remove();
        else if (start.url) actions.querySelector('a')?.setAttribute('href', start.url);
        renderChapters();
        return;
      }
    }
    if (data.online) actions.prepend(sourceLink('Read online ↗', data.online));
    if (item.source === 'getcomics' && chapters.length) {
      actions.prepend(button('Read issue', () => read(item, chapters[0]), 'primary'));
    } else if (!data.listingOnly) renderChapters();
  } catch (error) {
    if (request === titleRequest) state.replaceChildren(document.createTextNode(error.message + ' '), button('Retry', () => showTitle(item)));
  }
}

titleDialog.addEventListener('close', () => { if (!titleDialog.open) titleRequest++; });
byId('search-form').addEventListener('submit', event => {
  event.preventDefault();
  query = queryInput.value.trim();
  const direct = source.value === 'batcave'
    ? query.match(/^https:\/\/batcave\.biz(\/reader\/[a-z0-9_-]+(?:\/[a-z0-9._-]+)*\/?)(?:[?#].*)?$/i)
    : source.value === 'readcomics' && query.match(/^https:\/\/readcomicsonline\.ru\/comic\/([a-z0-9-]+\/[a-z0-9_-][a-z0-9._-]*)\/?(?:[?#].*)?$/i);
  if (direct && !direct[1].includes('..')) {
    const id = direct[1];
    const provider = source.selectedOptions[0].text;
    const title = id.split('/').filter(Boolean).at(-2).replaceAll('-', ' ');
    const item = { key: source.value + ':' + id, title, provider, source: source.value };
    read(item, { source: source.value, id, title: 'Issue ' + id.split('/').filter(Boolean).at(-1), url: query });
    query = queryInput.value = '';
    return;
  }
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
    status.textContent = 'Opening comic…';
    try {
      const archive = await openComic(file);
      status.textContent = prevText;
      status.hidden = saved.length > 0;
      const title = file.name.replace(/\.cb[rz]$/i, '');
      openReader({ title, provider: 'Local comic' }, { title }, 0, () => {}, archive);
    } catch (error) {
      status.textContent = error.message || 'The comic file could not be opened.';
    }
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

shelves();
load();

function showSecretWars() {
  const gallery = byId('wars-gallery');
  if (location.hash !== '#secret-wars' || gallery.childElementCount) return;
  let position = 0;
  for (const [part, titles] of Object.entries(secretWars)) {
    const grid = el('div', '', 'grid');
    for (const title of titles) {
      const { slug, isSingle } = getComicsListing(title);
      const id = '/marvel/' + slug + '/';
      const item = { title, cover: issueCover(title), key: 'wars:' + title, source: 'getcomics', provider: 'GetComics' };
      const chapter = { id, source: item.source, title: 'Issue',
        issue: title, ...issueEdition(title), collection: !isSingle };
      const card = button('', () => read(item, chapter), 'card');
      card.append(
        cover(item),
        el('span', String(++position).padStart(3, '0') + ' · ' + title, 'card-title'),
        el('span', 'Read issue', 'card-source')
      );
      grid.append(card);
    }
    gallery.append(el('h2', part), grid);
  }
}

window.addEventListener('hashchange', showSecretWars);
showSecretWars();
