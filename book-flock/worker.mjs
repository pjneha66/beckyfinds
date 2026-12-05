const gutenberg = 'https://gutendex.com/books/';
const projectGutenberg = 'https://www.gutenberg.org';
const mirror = 'https://www.mirrorservice.org/sites/ftp.ibiblio.org/pub/docs/books/gutenberg/';
const standard = 'https://standardebooks.org';
const maxText = 3 * 1024 * 1024;

function reply(data, maxAge = 0, status = 200) {
  return Response.json(data, { status, headers: {
    'Cache-Control': maxAge ? 'public, max-age=' + maxAge : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  } });
}

async function upstream(url, seconds = 7) {
  return fetch(url, {
    signal: AbortSignal.timeout(seconds * 1000),
    headers: { 'User-Agent': 'Book Flock (https://github.com/pjneha66/beckyfinds)' },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 900, '400-599': 0 } },
  });
}

async function data(url) {
  const response = await upstream(url);
  if (!response.ok) throw new Error('Catalog unavailable');
  return response.json();
}

export function gutenbergBook(book) {
  if (!Number.isSafeInteger(book.id) || typeof book.title !== 'string' || book.copyright !== false) return null;
  return {
    id: 'pg:' + book.id, title: book.title,
    author: (book.authors || []).map(person => person.name.split(', ').reverse().join(' ')).join(', '),
    cover: mirror + (book.id.toString().slice(0, -1).split('').join('/') || '0') + '/' +
      book.id + '/' + book.id + '-h/images/cover.jpg',
    source: 'Project Gutenberg', access: 'read', book: String(book.id),
    url: 'https://www.gutenberg.org/ebooks/' + book.id,
  };
}

function matchKey(value) {
  return value.normalize('NFKC').toLowerCase().replace(/\$[a-z]\b/gi, '').replace(/[^\p{L}\p{N}]+/gu, '');
}

async function gutenbergListings(query) {
  const response = await upstream(projectGutenberg + '/ebooks/search/?' + new URLSearchParams({ query }));
  if (!response.ok) throw new Error('Catalog unavailable');
  const html = await boundedText(response);
  if (!html) throw new Error('Catalog unavailable');
  return Array.from(html.matchAll(/<a\s+class="link"\s+href="\/ebooks\/(\d{1,7})"[^>]*>([\s\S]*?)<\/a>/g),
    ([, id, listing]) => ({
      id,
      title: decode(listing.match(/<span class="title">([^<]+)<\/span>/)?.[1] || ''),
      author: decode(listing.match(/<span class="subtitle">([^<]+)<\/span>/)?.[1] || ''),
    })).filter(item => item.title);
}

function listingEdition({ id, title, author }) {
  return gutenbergBook({ id: Number(id), title, authors: [{ name: author }], copyright: false });
}

async function searchReadable(query) {
  const listings = (await gutenbergListings(query)).slice(0, 12);
  const checked = await Promise.allSettled(listings.map(async listing =>
    await publicTextEdition(listing.id) ? listingEdition(listing) : null));
  const items = checked.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : []);
  if (!items.length && checked.some(result => result.status === 'rejected')) throw new Error('Edition metadata unavailable');
  return reply({ items }, 300);
}

async function findEdition(params) {
  const title = params.get('title')?.trim() || '';
  const author = params.get('author')?.trim() || '';
  if (!title || title.length > 240 || !author || author.length > 240 || !matchKey(title) || !matchKey(author)) {
    return reply({ error: 'A valid book title and author are required.' }, 0, 400);
  }
  const titleKey = matchKey(title);
  const authorKeys = new Set([matchKey(author)]);
  const inverted = author.match(/^([^,]+),\s*([^,]+)$/);
  if (inverted) authorKeys.add(matchKey(inverted[2] + ' ' + inverted[1]));
  for (const { id, title: name, author: creator } of await gutenbergListings(title)) {
    if (matchKey(name) !== titleKey || !authorKeys.has(matchKey(creator))) continue;
    if (!await publicTextEdition(id)) continue;
    return reply({ item: listingEdition({ id, title: name, author: creator }) }, 900);
  }
  return reply({ item: null }, 300);
}

function libraryBook(book) {
  if (!/^\/works\/OL\d+W$/.test(book.key) || typeof book.title !== 'string') return null;
  return {
    id: 'ol:' + book.key.split('/').at(-1), title: book.title.replace(/\s*\$[a-z]\s*/gi, ' '), author: book.author_name?.join(', ') || '',
    cover: Number.isSafeInteger(book.cover_i) ? 'https://covers.openlibrary.org/b/id/' + book.cover_i + '-M.jpg?default=false' : '',
    source: 'Open Library', access: book.ebook_access === 'borrowable' ? 'borrow' : 'catalog',
    year: book.first_publish_year, url: 'https://openlibrary.org' + book.key,
  };
}

async function archiveSearch(query) {
  const escaped = query.replace(/["\\]/g, '\\$&');
  const params = new URLSearchParams({
    q: 'mediatype:texts AND (title:"' + escaped + '" OR creator:"' + escaped + '")',
    rows: '12', output: 'json',
  });
  for (const field of ['identifier', 'title', 'creator', 'year', 'collection', 'licenseurl', 'access-restricted-item']) params.append('fl[]', field);
  const result = await data('https://archive.org/advancedsearch.php?' + params);
  return (result.response?.docs ?? []).flatMap(book => {
    if (!/^[a-z0-9][a-z0-9_.-]{0,149}$/i.test(book.identifier) || typeof book.title !== 'string') return [];
    const collections = Array.isArray(book.collection) ? book.collection : [book.collection];
    const unrestricted = book['access-restricted-item'] !== true && book['access-restricted-item'] !== 'true';
    const publicScan = unrestricted && (collections.includes('gutenberg') ||
      /^https?:\/\/(?:www\.)?creativecommons\.org\/(?:publicdomain\/|licenses\/(?:by|by-sa)\/)/i.test(book.licenseurl || ''));
    return [{
      id: 'ia:' + book.identifier, title: book.title,
      author: Array.isArray(book.creator) ? book.creator.join(', ') : book.creator || '',
      cover: 'https://archive.org/services/img/' + encodeURIComponent(book.identifier),
      source: 'Internet Archive', access: publicScan ? 'scan' : 'catalog', year: String(book.year || '').slice(0, 4),
    }];
  });
}

function decode(text) {
  const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return text.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (entity, key) => {
    if (key[0] !== '#') return entities[key.toLowerCase()];
    const number = key[1].toLowerCase() === 'x' ? Number.parseInt(key.slice(2), 16) : Number(key.slice(1));
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : entity;
  });
}

export function standardReleases(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 12).flatMap(([, entry]) => {
    const title = decode(entry.match(/<title>([^<]+)<\/title>/)?.[1] || '');
    const author = decode(entry.match(/<name>([^<]+)<\/name>/)?.[1] || '');
    const slug = entry.match(/https:\/\/standardebooks\.org\/ebooks\/([a-z0-9-]+\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)(?=" rel="alternate")/)?.[1];
    if (!title || !slug) return [];
    const url = standard + '/ebooks/' + slug;
    const thumbnail = entry.match(/<media:thumbnail\b[^>]*\burl="([^"]+)"/)?.[1];
    return [{
      id: 'se:' + slug, title, author, cover: thumbnail?.startsWith(standard + '/') ? thumbnail : url + '/cover.jpg',
      source: 'Standard Ebooks', access: 'read', book: slug, url,
    }];
  });
}

async function boundedText(response) {
  if (!response.ok || !response.body || Number(response.headers.get('Content-Length')) > maxText) {
    await response.body?.cancel();
    return '';
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let result = '';
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return result + decoder.decode();
      size += value.byteLength;
      if (size > maxText) return '';
      result += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
}

async function publicTextEdition(id) {
  const response = await upstream(projectGutenberg + '/ebooks/' + id);
  if (response.status === 404) return false;
  const html = await boundedText(response);
  if (!html) throw new Error('Edition metadata unavailable');
  return /property="dcterms:rights">\s*Public domain in the USA\./i.test(html) &&
    html.includes('href="/ebooks/' + id + '.txt.utf-8"');
}

async function readGutenberg(id) {
  if (!/^\d{1,7}$/.test(id)) return reply({ error: 'Invalid book.' }, 0, 400);
  if (!await publicTextEdition(id)) return reply({ error: 'This edition is unavailable for on-site reading.' }, 0, 404);
  try {
    const text = await boundedText(await upstream(projectGutenberg + '/ebooks/' + id + '.txt.utf-8'));
    if (/project gutenberg/i.test(text.slice(0, 3500)) && text.length > 300) return reply({ text }, 3600);
  } catch { /* Check the mirror. */ }
  const directory = (id.slice(0, -1).split('').join('/') || '0') + '/' + id + '/';
  for (const filename of [id + '-0.txt', id + '.txt']) {
    try {
      const text = await boundedText(await upstream(mirror + directory + filename));
      if (/project gutenberg/i.test(text.slice(0, 3500)) && text.length > 300) return reply({ text }, 3600);
    } catch { /* Check the alternate plain-text file. */ }
  }
  return reply({ error: 'A plain-text edition is unavailable here.' }, 0, 404);
}

async function readStandard(rawSlug, assets, origin) {
  const slug = String(rawSlug || '').trim().replace(/^\/?ebooks\//i, '').replace(/^([^/_]+)_(.+)$/, '$1/$2');
  if (!/^[a-z0-9-]{1,95}\/[a-z0-9-]{1,120}(?:\/[a-z0-9-]{1,95})?$/.test(slug)) return reply({ error: 'Invalid book.' }, 0, 400);
  if (assets) {
    const bundled = await assets.fetch(new Request(origin + '/standard/' + slug.replaceAll('/', '_') + '.txt'));
    if (bundled.ok) {
      const text = await boundedText(bundled);
      if (text) return reply({ text }, 3600);
    }
  }
  const html = await boundedText(await upstream(standard + '/ebooks/' + slug + '/text/single-page', 10));
  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1];
  if (!body) return reply({ error: 'This edition is unavailable here.' }, 0, 404);
  const text = decode(body.replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, '')
    .replace(/<\/(?:p|li|h[1-6]|section)>|<br\b[^>]*>/gi, '\n\n').replace(/<[^>]+>/g, ''))
    .split(/\n\s*\n/).map(paragraph => paragraph.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
  return text.length > 300 ? reply({ text }, 3600) : reply({ error: 'This edition is unavailable here.' }, 0, 404);
}

export default {
  async fetch(request, env) {
    if (request.method !== 'GET') return reply({ error: 'Method not allowed.' }, 0, 405);
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/edition') return await findEdition(url.searchParams);
      if (url.pathname === '/api/search') {
        const query = url.searchParams.get('q')?.trim() || '';
        if (query.length < 2 || query.length > 120) return reply({ error: 'Enter 2–120 characters.' }, 0, 400);
        if (url.searchParams.get('readable') === '1') return await searchReadable(query);
        const results = await Promise.allSettled([
          data(gutenberg + '?search=' + encodeURIComponent(query.toLowerCase()))
            .then(value => (value.results ?? []).slice(0, 12).map(gutenbergBook).filter(Boolean)),
          data('https://openlibrary.org/search.json?' + new URLSearchParams({ q: query, limit: '18', fields: 'key,title,author_name,cover_i,first_publish_year,ebook_access' }))
            .then(value => (value.docs ?? []).map(libraryBook).filter(Boolean)),
          archiveSearch(query),
        ]);
        if (results.every(result => result.status === 'rejected')) return reply({ error: 'Search is temporarily unavailable.' }, 0, 502);
        const libraryResults = results[1].status === 'fulfilled' ? results[1].value : [];
        const matches = new Map(libraryResults.filter(item => item.cover)
          .map(item => [matchKey(item.title + ' ' + item.author), item.cover]));
        const items = results.flatMap(result => result.status === 'fulfilled' ? result.value : []).map(item => ({
          ...item, alternateCover: item.source === 'Project Gutenberg'
            ? matches.get(matchKey(item.title + ' ' + item.author)) || '' : '',
        }));
        const seen = new Set();
        const unique = items.filter(item => {
          const key = matchKey(item.title + ' ' + item.author) || item.id;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        return reply({ items: unique, unavailable: ['Project Gutenberg', 'Open Library', 'Internet Archive']
          .filter((_, index) => results[index].status === 'rejected') }, 300);
      }
      if (url.pathname === '/api/releases') {
        try {
          const response = await upstream(standard + '/feeds/atom/new-releases');
          if (response.ok) {
            const items = standardReleases(await response.text());
            if (items.length) return reply({ items }, 900);
          }
        } catch { /* Use the bundled feed snapshot. */ }
        const snapshot = await env?.ASSETS?.fetch(new Request(url.origin + '/releases.json'));
        return snapshot?.ok ? reply(await snapshot.json(), 300) : reply({ error: 'New editions are unavailable.' }, 0, 502);
      }
      if (url.pathname === '/api/read/gutenberg') return await readGutenberg(url.searchParams.get('book') || '');
      if (url.pathname === '/api/read/standard') return await readStandard(url.searchParams.get('book') || '', env?.ASSETS, url.origin);
      return reply({ error: 'Not found.' }, 0, 404);
    } catch {
      return reply({ error: 'The source is temporarily unavailable.' }, 0, 502);
    }
  },
};
