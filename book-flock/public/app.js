import { classics, sources } from './catalog.js?v=2';

const bundledCovers = new Set(['108', '11', '1260', '1342', '1661', '174', '2350', '2701', '35', '69700', '834', '84']);
const byId = id => document.getElementById(id);
const modal = byId('book-dialog');
let selected;
let readerPages = [];
let page = 0;
let reading = 0;
let searching = 0;
let progress = {};
try { progress = JSON.parse(localStorage.getItem('book-flock-progress')) ?? {}; } catch {}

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

function tile(book) {
  const button = node('button', '', 'book');
  button.type = 'button';
  button.setAttribute('aria-label', 'Open ' + book.title);
  const cover = node('span', book.title, 'cover');
  const image = node('img');
  image.alt = '';
  image.loading = 'lazy';
  const id = book.id.startsWith('pg:') ? book.book : null;
  const bundled = id && bundledCovers.has(id) ? './covers/pg-' + id + '.jpg' : '';
  const curated = classics.find(classic => classic.id === book.id)?.cover;
  const covers = [...new Set([bundled, book.cover, book.alternateCover, curated].filter(Boolean))];
  function nextCover() {
    const next = covers.shift();
    if (next) image.src = next;
    else image.remove();
  }
  if (covers.length) {
    image.addEventListener('error', nextCover);
    nextCover();
    cover.append(image);
  }
  button.append(cover, node('span', book.title, 'book-title'),
    node('span', book.author || book.source, 'book-meta'));
  if (book.access === 'read') button.append(node('span', 'Read here', 'book-access'));
  else if (book.access === 'borrow') button.append(node('span', 'Borrow', 'book-access'));
  button.addEventListener('click', () => openBook(book));
  return button;
}

function bookSections(text) {
  const start = /^\*\*\* +START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[\s\S]*?\*\*\*[^\S\n]*$/im.exec(text);
  if (!start) return { content: text, notices: '' };
  const offset = start.index + start[0].length;
  const body = text.slice(offset);
  const end = /^\*\*\* +END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[\s\S]*?\*\*\*[^\S\n]*$/im.exec(body);
  return {
    content: (end ? body.slice(0, end.index) : body).trim(),
    notices: [text.slice(0, start.index).trim(), end ? body.slice(end.index + end[0].length).trim() : '']
      .filter(Boolean).join('\n\n'),
  };
}

function paginate(text) {
  const pages = [[]];
  let size = 0;
  for (const paragraph of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const clean = paragraph.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    if (size + clean.length > 8500 && size) {
      pages.push([]);
      size = 0;
    }
    pages.at(-1).push(clean);
    size += clean.length;
  }
  return pages;
}

function showPage(index) {
  page = index;
  const reader = byId('reader');
  reader.replaceChildren(...readerPages[page].map(paragraph => node('p', paragraph)));
  reader.scrollTop = 0;
  byId('previous').disabled = page === 0;
  byId('next').disabled = page === readerPages.length - 1;
  byId('position').textContent = (page + 1) + ' / ' + readerPages.length;
  progress[selected.id] = page;
  try { localStorage.setItem('book-flock-progress', JSON.stringify(progress)); } catch {}
}

async function openBook(book) {
  selected = book;
  const current = ++reading;
  byId('book-title').textContent = book.title;
  byId('book-meta').textContent = [book.author, book.year, book.source].filter(Boolean).join(' · ');
  byId('reader').replaceChildren();
  byId('reader-nav').hidden = true;
  byId('reader-notices').hidden = true;
  byId('reader-notices').open = false;
  byId('notice-text').textContent = '';
  byId('book-status').textContent = book.access === 'read' ? 'Loading the book…' :
    book.access === 'borrow' ? 'Library lending record. Full text is unavailable here.' : 'Catalog record. Full text is unavailable here.';
  if (!modal.open) modal.showModal();
  if (book.access !== 'read') return;

  try {
    const source = book.source === 'Standard Ebooks' ? 'standard' : 'gutenberg';
    const bundled = classics.some(classic => classic.id === book.id);
    const text = bundled
      ? await fetch('./text/' + book.book + '.txt').then(response => {
          if (!response.ok) throw new Error('This edition is temporarily unavailable.');
          return response.text();
        })
      : (await api('./api/read/' + source + '?' + new URLSearchParams({ book: book.book }))).text;
    if (current !== reading) return;
    const { content, notices } = book.source === 'Project Gutenberg' ? bookSections(text) : { content: text, notices: '' };
    byId('notice-text').textContent = notices;
    byId('reader-notices').hidden = !notices;
    readerPages = paginate(content);
    const start = Math.min(readerPages.length - 1, Math.max(0, Number(progress[book.id]) || 0));
    showPage(start);
    byId('reader-nav').hidden = false;
    byId('book-status').textContent = '';
  } catch (error) {
    if (current !== reading) return;
    byId('book-status').textContent = error.message || 'This edition is temporarily unavailable.';
  }
}

byId('previous').addEventListener('click', () => showPage(page - 1));
byId('next').addEventListener('click', () => showPage(page + 1));
modal.addEventListener('close', () => reading++);

byId('feature').append(tile(classics[0]));
byId('classics').append(...classics.map(tile));
byId('directory').append(...sources.map(([name, description]) => {
  const row = node('li');
  row.append(node('strong', name), node('p', description));
  return row;
}));

api('./api/releases').then(({ items }) => {
  byId('releases').replaceChildren(...items.map(tile));
  byId('release-status').textContent = items.length ? '' : 'No new editions found.';
}).catch(() => { byId('release-status').textContent = 'Could not load new editions. Try again later.'; });

byId('search-form').addEventListener('submit', async event => {
  event.preventDefault();
  const query = byId('query').value.trim();
  if (query.length < 2) return;
  const current = ++searching;
  byId('search-results').hidden = false;
  byId('results-title').textContent = 'Results for “' + query + '”';
  byId('search-status').textContent = 'Searching…';
  byId('results').replaceChildren();
  try {
    const result = await api('./api/search?' + new URLSearchParams({ q: query }));
    if (current !== searching) return;
    byId('results').replaceChildren(...result.items.map(tile));
    const count = result.items.length;
    byId('search-status').textContent = (count ? count + (count === 1 ? ' title' : ' titles') : 'No matching titles') +
      (result.unavailable?.length ? ' · Could not reach ' + result.unavailable.join(', ') + '.' : '');
  } catch (error) {
    if (current !== searching) return;
    const queryText = query.toLocaleLowerCase();
    const local = classics.filter(book => (book.title + ' ' + book.author).toLocaleLowerCase().includes(queryText));
    byId('results').replaceChildren(...local.map(tile));
    byId('search-status').textContent = local.length ? 'Showing matches from the classics shelf.' : error.message;
  }
});
