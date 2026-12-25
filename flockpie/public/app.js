import { loadArtwork } from './artwork.js';
import { openPost } from './post.js?v=13';

const byId = id => document.getElementById(id);
const dialog = byId('title-dialog');
const shelves = byId('shelves');
const filters = [...document.querySelectorAll('[data-filter]')];
const verdicts = [
  { id: 'essential', name: 'Essential', color: '#f0be73' },
  { id: 'worth', name: 'Worth watching', color: '#8da58a' },
  { id: 'mixed', name: 'Mixed', color: '#a594bb' },
  { id: 'pass', name: 'Pass', color: '#d97c68' },
];
let view = 'discover';
let filter = 'all';
let catalog;
let results = [];
let searchVersion = 0;
let detailVersion = 0;
let heroTasteVersion = 0;

function stored(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Keep the current session working. */ }
}

const watchlist = new Map(stored('flockpie-watchlist', []).map(item => [item.id, item]));
const storedVoter = stored('flockpie-voter', '');
const voter = /^[a-f0-9]{32}$/.test(storedVoter) ? storedVoter : crypto.randomUUID().replace(/-/g, '');
save('flockpie-voter', voter);

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function button(label, action, className) {
  const element = node('button', label, className);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

async function api(path, options = {}) {
  const response = await fetch(path, options);
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || 'Please try again.');
  return value;
}

const titleRequests = new Map();

function getTitle(item) {
  const path = titlePath(item);
  if (!titleRequests.has(path)) {
    titleRequests.set(path, api(path).catch(error => {
      titleRequests.delete(path);
      throw error;
    }));
  }
  return titleRequests.get(path);
}

function makePost(item) {
  const details = item.audienceCounts && item.description
    ? Promise.resolve(item)
    : getTitle(item).then(response => response.item || item);
  openPost(item, details);
}
function tastePath(item) { return './api/taste/' + encodeURIComponent(item.id); }
function titlePath(item) { return './api/title/' + item.type + '/' + encodeURIComponent(item.id); }
function tasteHeaders() { return { 'X-Flockpie-Key': voter }; }

const audienceLabels = { essential: 'Perfection', worth: 'Go for it', mixed: 'Timepass', pass: 'Skip' };

function showPie(target, counts, audience = false) {
  const total = verdicts.reduce((sum, verdict) => sum + (counts?.[verdict.id] || 0), 0);
  const wrap = node('div', '', 'pie-wrap');
  const pie = node('div', '', 'pie');
  pie.setAttribute('aria-hidden', 'true');
  let angle = 0;
  const arcs = [];
  const legend = node('ul', '', 'legend');
  for (const verdict of verdicts) {
    const value = counts?.[verdict.id] || 0;
    const fraction = total ? value / total : 0;
    if (fraction) {
      arcs.push(verdict.color + ' ' + angle + 'deg ' + (angle + fraction * 360) + 'deg');
      angle += fraction * 360;
    }
    const row = node('li');
    const swatch = node('span', '', 'swatch');
    swatch.style.background = verdict.color;
    row.append(swatch, node('span', audience ? audienceLabels[verdict.id] : verdict.name), node('strong', total ? Math.round(fraction * 100) + '%' : '—'));
    legend.append(row);
  }
  pie.style.background = arcs.length > 1 ? 'conic-gradient(' + arcs.join(', ') + ')' :
    verdicts.find(verdict => counts?.[verdict.id])?.color || '#343039';
  wrap.append(pie, node('p', !counts ? 'Votes unavailable' : total === 0 ? 'No votes yet' : total + (total === 1 ? ' vote' : ' votes'), 'pie-total'));
  target.replaceChildren(wrap, legend);
}

function artwork(item) {
  const frame = node('span', item.title, 'art');
  const poster = node('img');
  poster.alt = '';
  poster.loading = 'lazy';
  loadArtwork(poster, item, 'poster', () => poster.remove());
  frame.append(poster);
  return frame;
}

function syncSave(item, control) {
  const saved = watchlist.has(item.id);
  control.textContent = saved ? 'Remove from watchlist' : 'Add to watchlist';
  control.setAttribute('aria-pressed', String(saved));
}

function toggleSave(item, control) {
  if (watchlist.has(item.id)) watchlist.delete(item.id);
  else watchlist.set(item.id, item);
  save('flockpie-watchlist', [...watchlist.values()]);
  syncSave(item, control);
  if (catalog?.featured.id === item.id) syncSave(item, byId('hero-save'));
  if (view === 'watchlist') renderShelves();
}

function tile(item) {
  const card = button('', () => openTitle(item), 'card');
  card.append(artwork(item), node('span', item.title, 'card-title'),
    node('span', [item.year, item.type === 'series' ? 'Series' : 'Film'].filter(Boolean).join(' · '), 'card-year'));
  return card;
}

function shelf(label, items) {
  if (!items.length) return;
  const section = node('section', '', 'shelf');
  if (label) section.append(node('h3', label));
  const grid = node('div', '', 'grid');
  grid.append(...items.map(tile));
  section.append(grid);
  shelves.append(section);
}

function renderShelves() {
  shelves.replaceChildren();
  const showLibrary = view === 'discover';
  byId('hero').hidden = !showLibrary;
  document.querySelector('.filters').hidden = !showLibrary;
  byId('browse-label').hidden = !showLibrary;
  byId('discover').setAttribute('aria-current', showLibrary ? 'page' : 'false');
  byId('watchlist').setAttribute('aria-current', view === 'watchlist' ? 'page' : 'false');
  byId('browse-status').textContent = '';
  if (view === 'watchlist') {
    byId('browse-title').textContent = 'Your watchlist';
    shelf('', [...watchlist.values()]);
    if (!watchlist.size) byId('browse-status').textContent = 'Save a film or series to find it here later.';
    return;
  }
  if (view === 'search') {
    byId('browse-title').textContent = 'Search results';
    shelf('', results);
    if (!results.length) byId('browse-status').textContent = 'No matching titles found.';
    return;
  }
  byId('browse-title').textContent = 'Discover';
  if (!catalog) return;
  if (filter === 'all' || filter === 'trending' || filter === 'movie') shelf('Trending films', catalog.trending);
  if (filter === 'all' || filter === 'movie') shelf('Top audience picks', catalog.cinema);
  if (filter === 'all' || filter === 'series') shelf('Series', catalog.television);
}

function showReviews(list, reviews) {
  list.replaceChildren();
  if (!reviews.length) {
    list.append(node('li', 'No written reviews yet.'));
    return;
  }
  for (const review of reviews) {
    const entry = node('li');
    const label = verdicts.find(verdict => verdict.id === review.verdict)?.name || 'Audience review';
    entry.append(node('strong', label), node('p', review.review));
    list.append(entry);
  }
}

async function heroTaste(item) {
  const current = ++heroTasteVersion;
  showPie(byId('hero-pie'), item.audienceCounts, true);
  try {
    const { item: detail } = await getTitle(item);
    if (current === heroTasteVersion && detail) showPie(byId('hero-pie'), detail.audienceCounts, true);
  } catch { /* Keep the catalog snapshot. */ }
}

async function openTitle(item) {
  const current = ++detailVersion;
  const target = byId('detail');
  target.replaceChildren();

  const panel = node('div', '', 'detail-grid');
  const details = node('div');
  const heading = node('h2', item.title);
  heading.id = 'detail-title';
  const meta = node('p', '', 'detail-meta');
  const description = node('p', '', 'detail-copy');
  const actions = node('div', '', 'actions');
  let fullItem = item;
  const saveButton = button('', () => toggleSave(fullItem, saveButton));
  syncSave(item, saveButton);
  actions.append(saveButton, button('Create post', () => makePost(fullItem)));
  details.append(heading, meta, description, actions);
  panel.append(artwork(item), details);
  target.append(panel);

  function showMetadata(value) {
    meta.textContent = [value.year, value.runtime, ...value.genres].filter(Boolean).join(' · ');
    description.textContent = value.description || '';
  }
  showMetadata(item);

  const audience = node('section', '', 'taste-section detail-audience');
  const audienceChart = node('div');
  audience.append(node('h3', 'Audience pie'), audienceChart);
  if (item.audienceCounts) showPie(audienceChart, item.audienceCounts, true);
  else audienceChart.append(node('p', 'Loading audience verdicts…'));
  target.append(audience);

  const taste = node('section', '', 'taste-section');
  taste.append(node('h3', 'FlockPie community'));
  const tasting = node('div', '', 'tasting');
  const chart = node('div');
  chart.append(node('p', 'Loading votes…'));
  const form = node('form');
  const options = node('fieldset');
  options.disabled = true;
  options.append(node('legend', 'Your verdict'));
  const choices = node('div', '', 'verdicts');
  for (const verdict of verdicts) {
    const label = node('label');
    const radio = node('input');
    radio.type = 'radio';
    radio.name = 'verdict';
    radio.value = verdict.id;
    radio.required = true;
    label.append(radio, node('span', verdict.name));
    choices.append(label);
  }
  const reviewLabel = node('label', 'Public review (optional)', 'review-label');
  const review = node('textarea');
  review.name = 'review';
  review.maxLength = 400;
  review.rows = 3;
  reviewLabel.append(review);
  const submit = node('button', 'Save verdict', 'primary');
  submit.type = 'submit';
  options.append(choices, reviewLabel, submit);
  const note = node('p');
  note.id = 'vote-status';
  note.setAttribute('role', 'status');
  form.append(options, note);
  const reviews = node('ul', '', 'reviews');
  tasting.append(chart, form);
  taste.append(tasting, node('h3', 'Audience reviews'), reviews);
  target.append(taste);
  if (!dialog.open) dialog.showModal();

  function populate(data) {
    showPie(chart, data.counts);
    showReviews(reviews, data.reviews);
    const choice = [...choices.querySelectorAll('input')].find(control => control.value === data.mine?.verdict);
    if (choice) choice.checked = true;
    review.value = data.mine?.review || '';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const values = new FormData(form);
    options.disabled = true;
    note.textContent = 'Saving…';
    try {
      const data = await api(tastePath(item), {
        method: 'PUT',
        headers: { ...tasteHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(values)),
      });
      if (current !== detailVersion) return;
      populate(data);
      note.textContent = 'Your verdict is saved.';
    } catch (error) {
      note.textContent = error.message;
    } finally {
      options.disabled = false;
    }
  });

  getTitle(item).then(response => {
    if (!response.item || current !== detailVersion) return;
    fullItem = response.item;
    showMetadata(fullItem);
    showPie(audienceChart, fullItem.audienceCounts, true);
  }).catch(() => {
    if (current === detailVersion && !item.audienceCounts) showPie(audienceChart, null, true);
  });
  try {
    const data = await api(tastePath(item), { headers: tasteHeaders() });
    if (current !== detailVersion) return;
    populate(data);
    options.disabled = false;
  } catch {
    if (current !== detailVersion) return;
    showPie(chart, null);
    note.textContent = 'Votes are unavailable. Close and reopen the film to retry.';
  }
}

dialog.addEventListener('close', () => detailVersion++);
for (const filterButton of filters) {
  filterButton.addEventListener('click', () => {
    filter = filterButton.dataset.filter;
    filters.forEach(current => current.setAttribute('aria-pressed', String(current === filterButton)));
    renderShelves();
  });
}
for (const section of ['discover', 'watchlist']) {
  byId(section).addEventListener('click', () => {
    searchVersion++;
    view = section;
    renderShelves();
  });
}

byId('search-form').addEventListener('submit', async event => {
  event.preventDefault();
  const query = byId('search').value.trim();
  if (query.length < 2) return;
  const current = ++searchVersion;
  view = 'search';
  results = [];
  renderShelves();
  byId('browse-status').textContent = 'Searching…';
  try {
    const data = await api('./api/search?' + new URLSearchParams({ q: query }));
    if (current !== searchVersion) return;
    results = data.items;
    renderShelves();
  } catch (error) {
    if (current === searchVersion) byId('browse-status').textContent = error.message;
  }
});

try {
  catalog = await api('./catalog.json');
  const featured = catalog.featured;
  const open = byId('hero-open');
  const saveControl = byId('hero-save');
  const backdrop = byId('hero-image');
  loadArtwork(backdrop, featured, 'background', () => { backdrop.hidden = true; });
  byId('hero-title').textContent = featured.title;
  byId('hero-meta').textContent = [featured.year, ...featured.genres.slice(0, 2)].filter(Boolean).join(' · ');
  byId('hero-description').textContent = featured.description;
  open.disabled = false;
  saveControl.disabled = false;
  byId('hero-post').disabled = false;
  byId('hero-post').addEventListener('click', () => makePost(featured));
  open.addEventListener('click', () => openTitle(featured));
  saveControl.addEventListener('click', () => toggleSave(featured, saveControl));
  syncSave(featured, saveControl);
  heroTaste(featured);
  renderShelves();
  api('./api/catalog').then(shelves => {
    catalog = { ...catalog, ...shelves };
    if (view === 'discover') renderShelves();
  }).catch(() => {});
} catch {
  byId('browse-status').textContent = 'The featured catalog could not load. Search for a title above.';
}
