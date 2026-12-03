const groups = { india: 'Indian Cinema', hollywood: 'Hollywood', superheroes: 'Superheroes' };
const storyList = document.querySelector('#stories');
const publisherList = document.querySelector('#publisher-list');
const status = document.querySelector('#status');
const source = document.querySelector('#source');
const search = document.querySelector('#search');
const more = document.querySelector('#more');
const retry = document.querySelector('#retry');
const tabs = [...document.querySelectorAll('[data-category]')];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const pages = new Map();
let category = '';
let visible = 24;
let expiryTimer;
const pinnedPublisher = 'The Direct';
const retentionMs = 72 * 60 * 60 * 1000;

function articleOverview(story) {
  const reader = document.createElement('details');
  reader.className = 'article-overview';
  reader.appendChild(document.createElement('summary')).textContent = 'Read article overview';
  const text = reader.appendChild(document.createElement('p'));
  text.setAttribute('role', 'status');
  let loading = false;
  let loaded = false;
  reader.addEventListener('toggle', async () => {
    if (!reader.open || loading || loaded) return;
    loading = true;
    text.textContent = 'Loading overview…';
    try {
      const query = new URLSearchParams({ group: 'superheroes', article: story.url, view: 'overview' });
      const response = await fetch('./api/post-summary?' + query, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error('Overview unavailable');
      const { summary } = await response.json();
      if (typeof summary !== 'string' || !summary) throw new Error('Overview unavailable');
      text.textContent = summary;
      loaded = true;
    } catch {
      text.textContent = 'The overview is unavailable. Close and reopen it to retry.';
    } finally {
      loading = false;
    }
  });
  return reader;
}

function article(story) {
  const card = document.createElement('article');
  card.className = 'story';
  if (story.image) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove());
    image.src = story.image;
    card.append(image);
  }
  const content = card.appendChild(document.createElement('div'));
  content.appendChild(document.createElement('small')).textContent = story.source + ' · ' + story.category + (story.source === pinnedPublisher ? ' · Pinned' : '');
  const headline = content.appendChild(document.createElement('h3'));
  headline.tabIndex = -1;
  headline.textContent = story.title;
  if (story.text) {
    const body = content.appendChild(document.createElement('p'));
    body.className = 'story-text';
    body.textContent = story.text;
  }
  if (story.source === pinnedPublisher) content.append(articleOverview(story));
  if (story.published) {
    const time = content.appendChild(document.createElement('time'));
    time.dateTime = story.published;
    time.textContent = dateFormat.format(new Date(story.published));
  }
  const create = content.appendChild(document.createElement('button'));
  create.type = 'button';
  create.className = 'create-post';
  create.textContent = 'Create post';
  create.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('movies-flock-post', { detail: story }));
  });
  return card;
}

function render() {
  const selected = [...pages.values()].filter(page => !category || page.category === category);
  const publishers = selected.flatMap(page => page.sources ?? []).sort((a, b) => a.localeCompare(b));
  const previous = source.value;
  source.replaceChildren(new Option('All publishers', ''), ...publishers.map(name => new Option(name, name)));
  source.value = publishers.includes(previous) ? previous : '';

  const unavailable = new Set(selected.flatMap(page => page.unavailable ?? []));
  publisherList.replaceChildren(...publishers.map(name => {
    const entry = document.createElement('li');
    entry.textContent = name + (unavailable.has(name) ? ' · temporarily unavailable' : '');
    return entry;
  }));

  const query = search.value.trim().toLocaleLowerCase();
  const now = Date.now();
  const items = selected.flatMap(page => page.items ?? [])
    .filter(item => Date.parse(item.published) + retentionMs > now);
  clearTimeout(expiryTimer);
  const nextExpiry = Math.min(...items.map(item => Date.parse(item.published) + retentionMs));
  if (Number.isFinite(nextExpiry)) expiryTimer = setTimeout(render, Math.max(0, nextExpiry - Date.now()));

  items.sort((a, b) =>
    Number(b.source === pinnedPublisher) - Number(a.source === pinnedPublisher) ||
    b.published.localeCompare(a.published)
  );
  const filtered = items.filter(item =>
    (!source.value || item.source === source.value) &&
    (item.title + ' ' + item.source).toLocaleLowerCase().includes(query)
  );
  const seen = new Set();
  const matches = filtered.filter(item => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
  const loading = selected.some(page => page.loading);
  const errors = selected.filter(page => page.error).length;
  const updated = selected.map(page => page.updated ?? '').filter(Boolean).sort()[0];
  status.textContent = [
    matches.length ? matches.length + ' headlines' : loading ? 'Loading headlines…' : 'No headlines to show.',
    matches.length && loading ? 'Loading more feeds…' : '',
    unavailable.size ? unavailable.size + ' publishers unavailable' : '',
    errors ? errors + ' news sections could not load' : '',
    updated ? 'Checked ' + dateFormat.format(new Date(updated)) : '',
  ].filter(Boolean).join(' · ');
  retry.hidden = loading || (!errors && !unavailable.size);
  storyList.replaceChildren(...matches.slice(0, visible).map(article));
  more.hidden = matches.length <= visible;
}

async function loadFeeds(retryOnly = false) {
  const entries = Object.entries(groups).filter(([id]) => {
    const page = pages.get(id);
    return !retryOnly || ((!category || page.category === category) && (page.error || page.unavailable?.length));
  });
  for (const [id, name] of entries) pages.set(id, { ...pages.get(id), category: name, loading: true });
  render();

  await Promise.all(entries.map(async ([id, name]) => {
    try {
      const response = await fetch('./api/news/' + id + '?v=5');
      const page = await response.json();
      if (!Array.isArray(page.items)) throw new Error('Invalid feed response');
      pages.set(id, { ...page, category: name, error: !response.ok });
    } catch {
      pages.set(id, { ...pages.get(id), category: name, loading: false, error: true });
    }
    render();
  }));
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
  const firstNew = visible;
  visible += 24;
  render();
  storyList.children[firstNew]?.querySelector('h3')?.focus();
});
retry.addEventListener('click', () => loadFeeds(true));
document.querySelector('.bar a[href="#publishers"]').addEventListener('click', () => {
  document.querySelector('#publishers').open = true;
});
loadFeeds();
