const byId = id => document.getElementById(id);
const titleDialog = byId('title-dialog');
let query = '';
let feed = 'popular';
let offset = 0;
let requestId = 0;
let detailId = 0;
let saved = stored('manga-flocks-saved', []);

function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function button(label, action, className) {
  const control = node('button', label, className);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}
async function api(path, query) {
  const response = await fetch(path + (query ? '?' + new URLSearchParams(query) : ''));
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Source unavailable.');
  return data;
}
function cover(item) {
  const frame = node('span', item.title, 'cover');
  if (item.cover) {
    const image = node('img');
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = item.cover;
    frame.append(image);
  }
  return frame;
}
function tile(item) {
  const card = button('', () => openTitle(item), 'card');
  card.append(cover(item), node('span', item.title, 'card-title'),
    node('span', item.chapter === null || item.chapter === undefined ? 'Comix' : 'Chapter ' + item.chapter, 'card-source'));
  return card;
}

function shelves() {
  const titles = saved.filter(item => item.source === 'Comix');
  byId('saved-grid').replaceChildren(...titles.map(tile));
  byId('empty-saved').hidden = !!titles.length;
}

function paintCatalog(items, append) {
  const grid = byId('catalog-grid');
  if (!append) grid.replaceChildren();
  grid.append(...items.map(item => tile(item)));
}

async function loadCatalog(append = false) {
  const current = ++requestId;
  const start = append ? offset : 0;
  const message = byId('catalog-status');
  const more = byId('catalog-more');
  byId('catalog-heading').textContent = query ? 'Search results' : 'Discover';
  more.hidden = true;
  if (!append) paintCatalog([], false);
  message.textContent = 'Loading titles…';
  try {
    const result = await api('./api/catalog', { source: 'comix', q: query, feed, offset: start });
    if (current !== requestId) return;
    paintCatalog(result.items, append);
    const spotlight = byId('spotlight');
    if (!append && !query && feed === 'popular' && !spotlight.children.length && result.items[0]) {
      spotlight.append(tile(result.items[0]));
    }
    offset = start + 24;
    more.hidden = !result.more;
    message.textContent = result.notice || (result.items.length ? '' : 'No titles found.');
  } catch (error) {
    if (current !== requestId) return;
    message.replaceChildren(document.createTextNode(error.message + ' '), button('Retry', () => loadCatalog(append)));
  }
}

function synopsis(description = '') {
  return description.split(/^\s*(?:---+\s*\n\s*)?(?:\*\*|#{1,6}\s*)?Links\s*:/im)[0].trim();
}

async function openTitle(item) {
  const current = ++detailId;
  const target = byId('title-detail');
  byId('title-name').textContent = item.title;
  target.replaceChildren();
  const head = node('div', '', 'detail-head');
  const info = node('div');
  const meta = node('p', item.source, 'detail-meta');
  const copy = node('p', synopsis(item.description), 'detail-copy');
  const actions = node('div', '', 'detail-actions');
  const saveButton = button('', () => {
    if (saved.some(entry => entry.source === 'Comix' && entry.id === item.id)) saved = saved.filter(entry => entry.source !== 'Comix' || entry.id !== item.id);
    else saved = [item, ...saved];
    store('manga-flocks-saved', saved);
    syncSaved();
    shelves();
  });
  function syncSaved() {
    const onShelf = saved.some(entry => entry.source === 'Comix' && entry.id === item.id);
    saveButton.textContent = onShelf ? 'Remove from shelf' : 'Save to shelf';
    saveButton.setAttribute('aria-pressed', String(onShelf));
  }
  syncSaved();
  actions.append(saveButton);
  info.append(meta, copy, actions);
  head.append(cover(item), info);
  target.append(head);
  if (!titleDialog.open) titleDialog.showModal();
  titleDialog.scrollTo(0, 0);

  info.append(node('p', 'Comix chapter pages are currently unavailable in the reader.', 'chapter-status'));
  api('./api/comix/title', { id: item.id }).then(({ item: detail }) => {
    if (current !== detailId) return;
    meta.textContent = [detail.author, detail.year, detail.source].filter(Boolean).join(' · ');
    copy.textContent = synopsis(detail.description);
  }).catch(() => {});
}

titleDialog.addEventListener('close', () => detailId++);
byId('search-form').addEventListener('submit', event => {
  event.preventDefault();
  query = byId('query').value.trim();
  loadCatalog();
  byId('catalog').scrollIntoView();
});
for (const value of ['popular', 'latest']) {
  byId(value).addEventListener('click', () => {
    feed = value;
    query = byId('query').value = '';
    for (const tab of ['popular', 'latest']) byId(tab).setAttribute('aria-pressed', String(tab === value));
    loadCatalog();
  });
}
byId('catalog-more').addEventListener('click', () => loadCatalog(true));
shelves();
loadCatalog();
