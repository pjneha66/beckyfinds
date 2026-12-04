import { openReader } from './reader.js?v=4';
import { bundledCovers } from './cover-index.js?v=1';

const officialEditions = new Map([
  ['qejdm-the-perfect-seniors-secret', {
    id: '11068',
    title: "My Perfect Senior's Secret",
    source: 'WEBTOON',
    officialUrl: 'https://www.webtoons.com/en/romance/my-perfect-seniors-secret/list?title_no=11068',
  }],
]);

const byId = id => document.getElementById(id);
const titleDialog = byId('title-dialog');
const source = byId('source');
const language = byId('browse-language');
let query = '';
let feed = 'popular';
let offset = 0;
let requestId = 0;
let detailId = 0;
let snapshot;
let saved = stored('manga-flocks-saved', []);
let progress = stored('manga-flocks-progress', []);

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
    const dexCover = item.cover.match(/^https:\/\/uploads\.mangadex\.org\/covers\/([a-f0-9-]+\/[a-f0-9-]+\.(?:jpg|jpeg|png|webp|gif|avif))(?:\.256\.jpg)?$/i);
    const alternate = dexCover ? 'https://mangadex.org/covers/' + dexCover[1] : '';
    const relay = './api/cover?url=' + encodeURIComponent(item.cover);
    const urls = alternate ? [alternate + '.256.jpg', item.cover, relay] : item.source === 'WEBTOON' ? [relay, item.cover] : [item.cover];
    const key = item.source === 'WEBTOON' ? 'webtoon-' + item.id : item.id;
    if (bundledCovers.has(key)) urls.unshift('./covers/' + key + '.webp');
    image.addEventListener('error', () => {
      if (urls.length) image.src = urls.shift();
      else image.remove();
    });
    image.src = urls.shift();
    frame.append(image);
  }
  return frame;
}
function tile(item, resume) {
  const card = button('', () => resume ? readChapter(item, resume.chapter, resume.page) : openTitle(item), 'card');
  card.append(cover(item), node('span', item.title, 'card-title'),
    node('span', resume ? resume.chapter.title + ' · Page ' + (resume.page + 1) : item.source, 'card-source'));
  return card;
}
function shelves() {
  byId('saved-grid').replaceChildren(...saved.map(item => tile(item)));
  byId('empty-saved').hidden = !!saved.length;
  byId('resume').hidden = !progress.length;
  byId('resume-grid').replaceChildren(...progress.map(entry => tile(entry.item, entry)));
}
function readChapter(item, chapter, at) {
  const prior = progress.find(entry => entry.chapter.id === chapter.id);
  openReader(item, chapter, at ?? prior?.page ?? 0, page => {
    progress = [{ item, chapter, page }, ...progress.filter(entry => entry.item.id !== item.id)].slice(0, 12);
    store('manga-flocks-progress', progress);
    shelves();
  });
}
function paintCatalog(items, append) {
  const grid = byId('catalog-grid');
  if (!append) grid.replaceChildren();
  grid.append(...items.map(item => tile(item)));
}

async function loadCatalog(append = false) {
  const current = ++requestId;
  const activeSource = source.value;
  const start = append ? offset : 0;
  const message = byId('catalog-status');
  const more = byId('catalog-more');
  const snapshotAvailable = !append && !query && activeSource === 'dex' && language.value === 'en' && snapshot?.[feed];
  byId('browse-language-label').hidden = activeSource !== 'dex';
  byId('latest').textContent = activeSource === 'webtoon' ? 'Schedule' : 'Latest';
  byId('catalog-heading').textContent = query ? 'Search results' : 'Discover';
  more.hidden = true;
  if (snapshotAvailable) paintCatalog(snapshot[feed].items, false);
  else if (!append) paintCatalog([], false);
  message.textContent = snapshotAvailable ? '' : 'Loading titles…';
  try {
    const result = await api('./api/catalog', { source: activeSource, q: query, feed, lang: language.value, offset: start });
    if (current !== requestId) return;
    paintCatalog(result.items, append);
    const spotlight = byId('spotlight');
    if (activeSource === 'weeb' && !append && !query && feed === 'popular' && !spotlight.children.length && result.items[0]) {
      spotlight.append(tile(result.items[0]));
    }
    offset = start + 24;
    more.hidden = !result.more;
    message.textContent = result.notice || (result.items.length ? '' : 'No titles found.');
  } catch (error) {
    if (current !== requestId) return;
    message.textContent = snapshotAvailable ? 'Showing the saved catalog while MangaDex is unavailable.' : error.message;
    more.hidden = !append;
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
    if (saved.some(entry => entry.id === item.id)) saved = saved.filter(entry => entry.id !== item.id);
    else saved = [item, ...saved];
    store('manga-flocks-saved', saved);
    syncSaved();
    shelves();
  });
  function syncSaved() {
    const onShelf = saved.some(entry => entry.id === item.id);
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

  function officialLink(url) {
    if (!url) return;
    const link = node('a', item.source === 'WEBTOON' ? 'Read on WEBTOON' : 'Official edition');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    actions.append(link);
  }
  if (item.source === 'Comix') {
    const official = officialEditions.get(item.id);
    if (official) {
      actions.append(button('Read official WEBTOON edition', () => openTitle({ ...item, ...official })));
    }
    const availability = node('p', official ? 'Public episodes are available in the official English edition.'
      : 'Search WeebCentral for a readable edition.', 'chapter-status');
    info.append(availability);
    actions.append(button('Find on WeebCentral', () => {
      source.value = 'weeb';
      query = byId('query').value = item.title;
      titleDialog.close();
      loadCatalog();
      byId('catalog').scrollIntoView();
    }));
    api('./api/comix/title', { id: item.id }).then(({ item: detail }) => {
      if (current !== detailId) return;
      meta.textContent = [detail.author, detail.year, detail.source].filter(Boolean).join(' · ');
      copy.textContent = detail.description || '';
    }).catch(() => {});
    return;
  }

  const fromWebtoon = item.source === 'WEBTOON';
  if (fromWebtoon) {
    copy.textContent = item.latestChapter ? 'Latest episode on the catalog: ' + item.latestChapter : 'Official WEBTOON listing.';
    officialLink(item.officialUrl);
  }
  const fromWeeb = item.source === 'WeebCentral';
  if (fromWeeb) {
    copy.textContent = 'English chapters from WeebCentral.';
    const link = node('a', 'Open source listing');
    link.href = 'https://weebcentral.com/series/' + encodeURIComponent(item.id);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    actions.append(link);
  }

  const tools = node('div', '', 'chapter-tools');
  const choices = byId('browse-language').cloneNode(true);
  choices.removeAttribute('id');
  choices.setAttribute('aria-label', 'Chapter language');
  choices.value = language.value;
  tools.append(node('h3', fromWebtoon ? 'Episodes' : 'Chapters'));
  if (!fromWeeb && !fromWebtoon) tools.append(choices);
  const order = node('select');
  order.setAttribute('aria-label', 'Chapter order');
  order.append(new Option('Ascending', 'asc'), new Option('Descending', 'desc'));
  order.value = fromWeeb ? 'desc' : 'asc';
  if (!fromWebtoon) tools.append(order);
  const state = node('p', 'Loading chapters…', 'chapter-status');
  state.setAttribute('role', 'status');
  const list = node('ul', '', 'chapter-list');
  let nextOffset = 0;
  let chapterRequest = 0;
  const loadMore = button(fromWebtoon ? 'Load more episodes' : 'Load more chapters', () => loadChapters(true));
  loadMore.hidden = true;
  const alternatives = node('div', '', 'detail-actions');
  const allLanguages = button('Show all languages', () => {
    choices.value = 'all';
    loadChapters();
  });
  const weebSearch = button('Find on WeebCentral', () => {
    source.value = 'weeb';
    query = byId('query').value = item.englishTitle || item.title;
    titleDialog.close();
    loadCatalog();
    byId('catalog').scrollIntoView();
  });
  alternatives.append(allLanguages, weebSearch);
  alternatives.hidden = true;
  target.append(tools, state, list, loadMore, alternatives);
  order.addEventListener('change', () => loadChapters());
  choices.addEventListener('change', () => loadChapters());

  async function loadChapters(append = false) {
    const request = ++chapterRequest;
    loadMore.hidden = true;
    alternatives.hidden = true;
    if (!append) list.replaceChildren();
    state.textContent = fromWebtoon ? 'Loading episodes…' : 'Loading chapters…';
    try {
      const result = fromWebtoon
        ? await api('./api/webtoon/episodes', { url: item.officialUrl, page: append ? nextOffset : 1 })
        : await api((fromWeeb ? './api/weeb/chapters/' : './api/chapters/') + item.id, { lang: choices.value, order: order.value, offset: append ? nextOffset : 0 });
      if (current !== detailId || request !== chapterRequest) return;
      if (fromWebtoon && !append && result.first && !actions.querySelector('.first-episode')) {
        actions.prepend(button('Read episode 1', () => readChapter(item, result.first), 'first-episode'));
      }
      for (const chapter of result.items) {
        const row = node('li');
        row.append(button([chapter.title, chapter.language.toUpperCase(), ...chapter.groups.map(group => group.name)].join(' · '),
          () => readChapter(item, chapter)));
        list.append(row);
      }
      nextOffset = result.next;
      loadMore.hidden = nextOffset === null;
      const empty = !list.children.length && nextOffset === null;
      state.textContent = list.children.length ? '' : empty
        ? (fromWebtoon ? 'No public episodes found.' : choices.value === 'all' || fromWeeb ? 'No chapters are available from this source.' : 'No chapters in this language on MangaDex.')
        : 'No readable chapters on this page.';
      alternatives.hidden = !empty || fromWeeb || fromWebtoon;
      allLanguages.hidden = choices.value === 'all';
    } catch (error) {
      if (current === detailId && request === chapterRequest) {
        state.textContent = error.message;
        loadMore.hidden = !append;
      }
    }
  }
  loadChapters();
  if (item.source !== 'MangaDex') return;
  api('./api/title/' + item.id).then(result => {
    if (current !== detailId) return;
    item = { ...item, ...result.item };
    meta.textContent = [item.author, item.year, item.status, item.source].filter(Boolean).join(' · ');
    copy.textContent = [item.tags?.join(' · '), synopsis(item.description)].filter(Boolean).join('\n\n');
    officialLink(item.officialUrl);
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
source.addEventListener('change', () => loadCatalog());
language.addEventListener('change', () => loadCatalog());
byId('catalog-more').addEventListener('click', () => loadCatalog(true));
byId('clear-resume').addEventListener('click', () => {
  progress = [];
  store('manga-flocks-progress', progress);
  shelves();
  byId('resume-status').textContent = 'Continue reading cleared.';
  byId('popular').focus();
});
shelves();
loadCatalog();
api('./spotlight.json').then(data => { snapshot = data; }).catch(() => {});
