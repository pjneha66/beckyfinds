const lead = document.querySelector('#lead');
const storyList = document.querySelector('#stories');
const publisherList = document.querySelector('#publisher-list');
const status = document.querySelector('#status');
const source = document.querySelector('#source');
const search = document.querySelector('#search');
const more = document.querySelector('#more');
const retry = document.querySelector('#retry');
const tabs = [...document.querySelectorAll('[data-category]')];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
let page = {};
let category = '';
let visible = 24;
let expiryTimer;
const retentionMs = 72 * 60 * 60 * 1000;

function article(story, featured = false) {
  const card = document.createElement('article');
  card.className = 'story';
  const media = card.appendChild(document.createElement('div'));
  media.className = 'media';
  if (story.image) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = featured ? 'eager' : 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove());
    image.src = story.image;
    media.append(image);
  }
  const content = card.appendChild(document.createElement('div'));
  content.className = 'copy';
  const label = content.appendChild(document.createElement('small'));
  label.textContent = story.promotions.join(' · ').replace(/^Other$/, story.category);
  label.appendChild(document.createElement('span')).textContent = story.source;
  const headline = content.appendChild(document.createElement(featured ? 'h2' : 'h3'));
  headline.tabIndex = -1;
  const link = headline.appendChild(document.createElement('a'));
  link.href = story.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = story.title;
  if (story.text) {
    const body = content.appendChild(document.createElement('p'));
    body.className = 'story-text';
    const text = story.text.trim();
    if (text.length > 210 || text.split('\n').length > 4) {
      const excerpt = text.replace(/\s+/g, ' ').slice(0, 200).replace(/\s+\S*$/, '') + '…';
      body.textContent = excerpt;
      const toggle = content.appendChild(document.createElement('button'));
      toggle.className = 'expand';
      toggle.textContent = 'Show more';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.addEventListener('click', () => {
        const expand = toggle.getAttribute('aria-expanded') === 'false';
        body.textContent = expand ? text : excerpt;
        toggle.textContent = expand ? 'Show less' : 'Show more';
        toggle.setAttribute('aria-expanded', String(expand));
      });
    } else {
      body.textContent = text;
    }
  }
  const actions = content.appendChild(document.createElement('div'));
  actions.className = 'actions';
  if (story.published) {
    const time = actions.appendChild(document.createElement('time'));
    time.dateTime = story.published;
    time.textContent = dateFormat.format(new Date(story.published));
  }
  const create = actions.appendChild(document.createElement('button'));
  create.type = 'button';
  create.className = 'create-post';
  create.textContent = 'Create post';
  create.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('wrestling-flocks-post', { detail: story }));
  });
  return card;
}

function render() {
  const publishers = [...(page.sources ?? [])].sort((a, b) => a.localeCompare(b));
  const previous = source.value;
  source.replaceChildren(new Option('All publishers', ''), ...publishers.map(name => new Option(name, name)));
  source.value = publishers.includes(previous) ? previous : '';

  const unavailable = new Set(page.unavailable ?? []);
  publisherList.replaceChildren(...publishers.map(name => {
    const entry = document.createElement('li');
    entry.textContent = name + (unavailable.has(name) ? ' · temporarily unavailable' : '');
    return entry;
  }));

  const query = search.value.trim().toLocaleLowerCase();
  const now = Date.now();
  const items = (page.items ?? [])
    .filter(item => Date.parse(item.published) + retentionMs > now);
  clearTimeout(expiryTimer);
  const nextExpiry = Math.min(...items.map(item => Date.parse(item.published) + retentionMs));
  if (Number.isFinite(nextExpiry)) expiryTimer = setTimeout(render, Math.max(0, nextExpiry - Date.now()));

  items.sort((a, b) => b.published.localeCompare(a.published));
  const filtered = items.filter(item =>
    (!category || item.promotions.includes(category)) &&
    (!source.value || item.source === source.value) &&
    (item.title + ' ' + item.source).toLocaleLowerCase().includes(query)
  );
  const seen = new Set();
  const matches = filtered.filter(item => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
  const { loading, error, updated } = page;
  status.textContent = [
    matches.length ? matches.length + ' headlines' : loading ? 'Loading headlines…' : 'No headlines to show.',
    matches.length && loading ? 'Loading more feeds…' : '',
    unavailable.size ? unavailable.size + ' publishers unavailable' : '',
    error ? 'Could not load the news feed' : '',
    updated ? 'Checked ' + dateFormat.format(new Date(updated)) : '',
  ].filter(Boolean).join(' · ');
  retry.hidden = loading || (!error && !unavailable.size);
  const featured = !category && !query && !source.value && matches.slice(0, 6).find(item => item.image);
  lead.replaceChildren(...(featured ? [article(featured, true)] : []));
  const stories = matches.slice(0, visible).filter(item => item !== featured);
  storyList.replaceChildren(...stories.map(item => article(item)));
  more.hidden = matches.length <= visible;
}

async function loadFeeds() {
  page = { ...page, loading: true };
  render();
  try {
    const response = await fetch('./api/news/wrestling');
    const data = await response.json();
    if (!Array.isArray(data.items)) throw new Error('Invalid feed response');
    page = { ...data, error: !response.ok };
  } catch {
    page = { ...page, loading: false, error: true };
  }
  render();
}

function resetPage() {
  visible = 24;
  render();
}
for (const tab of tabs) {
  tab.addEventListener('click', () => {
    category = tab.dataset.category;
    tabs.forEach(button => button.setAttribute('aria-pressed', String(button === tab)));
    source.value = '';
    resetPage();
  });
}
source.addEventListener('change', resetPage);
search.addEventListener('input', resetPage);
more.addEventListener('click', () => {
  const firstNew = storyList.childElementCount;
  visible += 24;
  render();
  storyList.children[firstNew]?.querySelector('h3')?.focus();
});
retry.addEventListener('click', loadFeeds);
document.querySelector('.bar a[href="#publishers"]').addEventListener('click', () => {
  document.querySelector('#publishers').open = true;
});
loadFeeds();
