const element = id => document.getElementById(id);
const query = element('query');
const nav = element('categories');
const categorySelect = element('category-select');
const listing = element('listing');
const more = element('more');
const pageSize = 90;
let visibleLimit = pageSize;
let tabs = [];

function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function displayUrl(url) {
  if (!url) return '';
  const parsed = new URL(url);
  return parsed.protocol === 'magnet:' ? 'Magnet link' : parsed.hostname;
}

function render() {
  const category = tabs.find(tab => '#' + tab.id === location.hash);
  const source = element('category-source');
  categorySelect.value = category?.id ?? 'all';
  element('category-title').textContent = category?.label ?? 'All categories';
  source.hidden = !category;
  if (category) source.href = category.source;
  for (const tab of nav.querySelectorAll('a')) {
    if (tab.hash === '#' + (category?.id ?? 'all')) tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }

  const terms = query.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const groups = new Map();
  let count = 0;
  for (const tab of category ? [category] : tabs) {
    for (const item of tab.items) {
      const searchable = [item.name, item.url, item.note, item.group, tab.label].join(' ').toLocaleLowerCase();
      if (!terms.every(term => searchable.includes(term))) continue;
      if (++count > visibleLimit) continue;
      const group = category ? item.group : tab.label;
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(item);
    }
  }
  const sections = [];
  for (const [group, items] of groups) {
    const section = node('div');
    const list = node('ul', '', 'links');
    for (const item of items) {
      const li = node('li');
      const card = node(item.url ? 'a' : 'div', '', 'entry');
      if (item.url) {
        card.href = item.url;
        card.rel = 'noopener noreferrer';
        if (!item.url.startsWith('magnet:')) card.target = '_blank';
      }
      card.append(node('strong', item.name), node('small', item.note || displayUrl(item.url)));
      li.append(card);
      list.append(li);
    }
    section.append(node('h3', group), list);
    sections.push(section);
  }
  listing.replaceChildren(...sections);
  element('status').textContent = count
    ? count.toLocaleString() + (count === 1 ? ' entry' : ' entries')
    : 'No entries match your search.';
  more.hidden = count <= visibleLimit;
}

function resetAndRender() {
  visibleLimit = pageSize;
  if (tabs.length) render();
}

query.addEventListener('input',resetAndRender);
categorySelect.addEventListener('change', () => { location.hash = categorySelect.value; });
window.addEventListener('hashchange',resetAndRender);
more.addEventListener('click', () => {
  visibleLimit += pageSize;
  render();
});

let latestCheck;

function displayDirectory(data) {
  tabs = data.tabs;
  const total = tabs.reduce((sum,tab) => sum + tab.items.length,0);
  const categories = [{id:'all',label:'All categories',items:{length:total}},...tabs];
  categorySelect.replaceChildren(...categories.map(tab => new Option(tab.label,tab.id)));
  categorySelect.disabled = false;
  nav.replaceChildren(...categories.map(tab => {
    const link = node('a', '', 'category');
    link.href = '#' + tab.id;
    link.append(node('span',tab.label),node('span',tab.items.length.toLocaleString(),'count'));
    return link;
  }));
  const checked = element('source-checked');
  if (data.checkedAt) {
    const date = new Date(data.checkedAt);
    checked.dateTime = data.checkedAt;
    checked.textContent = 'Checked ' + new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'}).format(date);
    checked.hidden = false;
  }
  render();
}

async function refreshDirectory() {
  try {
    const response = await fetch('./api/directory',{cache:'no-store'});
    if (!response.ok) return;
    const data = await response.json();
    if (!Array.isArray(data.tabs) || !data.checkedAt || data.checkedAt === latestCheck) return;
    latestCheck = data.checkedAt;
    displayDirectory(data);
  } catch { /* Keep the bundled directory visible. */ }
}

fetch('./directory.json').then(response => {
  if (!response.ok) throw Error('Directory unavailable');
  return response.json();
}).then(data => {
  displayDirectory(data);
  void refreshDirectory();
  setTimeout(() => { if (!latestCheck) void refreshDirectory(); },15000);
  setInterval(() => { if (!document.hidden) void refreshDirectory(); },5 * 60 * 1000);
}).catch(() => {
  element('status').textContent = 'The directory could not load. Refresh the page to try again.';
});
