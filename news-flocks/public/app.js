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
  const form = reader.appendChild(document.createElement('form'));
  form.className = 'keyword-controls overview-keyword';
  const label = form.appendChild(document.createElement('label'));
  label.textContent = 'Word or phrase to include';
  const keyword = label.appendChild(document.createElement('input'));
  keyword.type = 'text';
  keyword.maxLength = 48;
  keyword.required = true;
  const submit = form.appendChild(document.createElement('button'));
  submit.type = 'submit';
  submit.textContent = 'Ask AI';
  const note = reader.appendChild(document.createElement('p'));
  note.setAttribute('role', 'status');
  const text = reader.appendChild(document.createElement('p'));
  let loading = false;
  let loaded = false;

  async function loadOverview(word = '') {
    if (loading) return;
    loading = true;
    submit.disabled = true;
    note.textContent = word ? 'Generating an overview with your wording…' : 'Loading overview…';
    try {
      const query = new URLSearchParams({ group: 'superheroes', article: story.url, view: 'overview' });
      if (word) query.set('keyword', word);
      const response = await fetch('./api/post-summary?' + query, { signal: AbortSignal.timeout(20000) });
      const result = await response.json();
      if (!response.ok || !result.summary) throw new Error(result.error || 'The overview is unavailable.');
      text.textContent = result.summary;
      note.textContent = '';
      loaded = true;
    } catch (error) {
      note.textContent = error instanceof SyntaxError ? 'The overview is unavailable. Try again.' :
        error.message || 'The overview is unavailable. Try again.';
    } finally {
      loading = false;
      submit.disabled = false;
    }
  }

  reader.addEventListener('toggle', () => {
    if (reader.open && !loaded) loadOverview();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const word = keyword.value.trim();
    if (word) loadOverview(word);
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
    if (story.text.length > 240) {
      const excerpt = content.appendChild(document.createElement('details'));
      excerpt.className = 'excerpt';
      const preview = excerpt.appendChild(document.createElement('summary'));
      preview.textContent = story.text.slice(0, 160).replace(/\s+\S*$/, '') + '…';
      excerpt.append(body);
    }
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

const spotlight = document.querySelector('#spotlight');
const picks = document.querySelector('#picks');
function featureStories() {
  const images = [...storyList.querySelectorAll('.story > img')];
  let start = 0;
  picks.hidden = images.length <= 3;
  function rotate() {
    const panels = Array.from({ length: Math.min(3, images.length) }, (_, i) => {
      const image = images[(start + i) % images.length];
      const headline = image.closest('article').querySelector('h3');
      const panel = document.createElement('button');
      panel.type = 'button';
      panel.className = 'card';
      panel.title = headline.textContent;
      panel.setAttribute('aria-label', headline.textContent);
      panel.addEventListener('click', () => headline.focus());
      const cover = image.cloneNode();
      cover.className = 'cover';
      cover.loading = 'eager';
      cover.addEventListener('error', () => {
        cover.remove();
        panel.textContent = 'NF';
      });
      panel.append(cover);
      return panel;
    });
    spotlight.replaceChildren(...panels);
    start += 3;
  }
  picks.onclick = rotate;
  rotate();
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
  featureStories();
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
