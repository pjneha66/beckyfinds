const origin = 'https://archive.org';
const identifiers = /^(?:Captain_Marvel_Adventures_|fawcett_Whiz_Comics_)[a-z0-9_-]{1,110}$/i;
const archiveHost = /^(?:archive\.org|(?:ia|dn)\d+\.(?:us|eu)\.archive\.org)$/i;
const collections = new Set(['captainmarveladventures', 'fawcett-comics']);
const seed = [
  ['Captain_Marvel_Adventures_066', 'Captain Marvel Adventures #66'],
  ['fawcett_Whiz_Comics_010_1940-11', 'Whiz Comics #10 (1940)'],
];
const rows = 24;

async function archiveFetch(path) {
  let url = new URL(path, origin);
  const signal = AbortSignal.timeout(10000);
  for (let redirect = 0; redirect <= 4; redirect++) {
    if (url.protocol !== 'https:' || !archiveHost.test(url.hostname) || url.username || url.password || url.port) {
      throw new Error('The archive returned an unsupported address.');
    }
    const response = await fetch(url, {
      redirect: 'manual', signal,
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } },
    });
    if (response.ok) return response;
    const location = response.headers.get('Location');
    await response.body?.cancel();
    if (response.status < 300 || response.status >= 400 || !location) throw new Error('Archive HTTP ' + response.status);
    url = new URL(location, url);
    if (url.protocol === 'http:' && archiveHost.test(url.hostname)) url.protocol = 'https:';
  }
  throw new Error('Too many Archive redirects.');
}

function pageUrl(id, page) {
  return '/api/archive/image?' + new URLSearchParams({ id, page });
}

function card(id, title, date) {
  const cover = '/api/archive/image?' + new URLSearchParams({ id, cover: '1' });
  return {
    id, key: 'archive:' + id, title, source: 'archive', provider: 'Internet Archive · Golden Age',
    cover, latest: /^\d{4}/.exec(date || '')?.[0] || '',
  };
}

export async function archiveCatalog(query, feed, page) {
  const scope = '(collection:captainmarveladventures OR collection:fawcett-comics) ' +
    'AND (identifier:Captain_Marvel_Adventures_* OR identifier:fawcett_Whiz_Comics_*) ' +
    'AND format:"Single Page Processed JP2 ZIP" AND -access-restricted-item:true';
  const terms = query.normalize('NFKC').match(/[\p{L}\p{N}]+/gu)?.slice(0, 10) || [];
  const filter = terms.map(term => 'title:"' + term + '"').join(' AND ');
  const params = new URLSearchParams({ q: filter ? scope + ' AND (' + filter + ')' : scope,
    rows, page, output: 'json' });
  for (const field of ['identifier', 'title', 'date']) params.append('fl[]', field);
  params.append('sort[]', feed === 'popular' ? 'downloads desc' : 'publicdate desc');
  try {
    const { response } = await (await archiveFetch('/advancedsearch.php?' + params)).json();
    if (!response?.docs) throw new Error('Archive catalog unavailable.');
    const items = response.docs.filter(doc => identifiers.test(doc.identifier) && typeof doc.title === 'string')
      .map(doc => card(doc.identifier, doc.title, doc.date));
    return { items, more: page * rows < response.numFound };
  } catch (error) {
    console.warn('Golden Age catalog:', error.message);
    const items = page === 1 ? seed.filter(([, title]) => terms.every(term => title.toLowerCase().includes(term.toLowerCase())))
      .map(([id, title]) => card(id, title)) : [];
    return { items, more: false, notice: 'Live archive search is unavailable. Showing saved issues where available.' };
  }
}

async function issue(id) {
  if (!identifiers.test(id || '')) return null;
  const parsed = await (await archiveFetch('/metadata/' + id)).json();
  const { metadata, files = [], is_dark, server, dir } = parsed;
  if (!metadata?.title || is_dark || metadata['access-restricted-item'] === true || metadata['access-restricted-item'] === 'true' ||
      ![metadata.collection].flat().some(collection => collections.has(collection))) return null;
  const imageArchive = files.find(file => file.format === 'Single Page Processed JP2 ZIP' && file.private !== true && file.private !== 'true');
  if (!imageArchive) return null;
  return { metadata, files, server, dir, jp2Zip: imageArchive };
}

export async function archiveDetail(id) {
  const data = await issue(id);
  if (!data) return null;
  return { summary: 'Scanned Golden Age issue from the Internet Archive.',
    chapters: [{ id, title: 'Read issue', source: 'archive' }] };
}

async function pageCount(id, data) {
  const scanned = data.files.find(file => /^[^/\\]+_scandata\.xml$/i.test(file.name) && file.private !== 'true' && file.private !== true);
  if (scanned) {
    try {
      const xml = await (await archiveFetch('/download/' + id + '/' + encodeURIComponent(scanned.name))).text();
      const pages = [...xml.matchAll(/<page\s[^>]*leafNum=["'](\d+)["'][^>]*>([\s\S]*?)<\/page>/gi)]
        .filter(match => !/<addToAccessFormats>\s*false\s*<\/addToAccessFormats>/i.test(match[2]));
      if (pages.length) return pages.length;
    } catch (error) { console.warn('Archive page count:', error.message); }
  }
  return Number(data.metadata.imagecount) || Number(data.jp2Zip?.filecount) || 0;
}

export async function archivePages(id) {
  const data = await issue(id);
  if (!data) return null;
  const count = await pageCount(id, data);
  if (!Number.isInteger(count) || count < 1 || count > 400) return null;
  return { regular: Array.from({ length: count }, (_, page) => pageUrl(id, page)), saver: [] };
}

export async function archivePage(id, rawPage, isCover = false) {
  if (!identifiers.test(id || '')) return null;
  if (isCover) {
    const response = await archiveFetch('/services/img/' + encodeURIComponent(id));
    const type = response.headers.get('Content-Type')?.split(';')[0];
    if (!/^image\/(jpeg|png|webp)$/i.test(type)) {
      await response.body?.cancel();
      throw new Error('Archive did not return a cover image.');
    }
    return new Response(response.body, {
      headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=600', 'X-Content-Type-Options': 'nosniff' },
    });
  }
  if (!/^\d{1,3}$/.test(rawPage || '') || Number(rawPage) > 399) return null;
  const pageIndex = Number(rawPage);
  try {
    const response = await archiveFetch('/download/' + id + '/page/n' + pageIndex);
    const type = response.headers.get('Content-Type')?.split(';')[0];
    if (/^image\/(jpeg|png|webp)$/i.test(type)) {
      return new Response(response.body, {
        headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=600', 'X-Content-Type-Options': 'nosniff' },
      });
    }
    await response.body?.cancel();
  } catch {
    // Fall back to BookReaderImages.php for custom-named JP2 archives
  }
  const data = await issue(id);
  if (!data?.server || !data?.dir || !data?.jp2Zip?.name) {
    throw new Error('Archive page unavailable.');
  }
  const prefix = data.jp2Zip.name.replace(/_jp2\.zip$/i, '');
  const padded = String(pageIndex).padStart(4, '0');
  const bookReaderPath = '/BookReader/BookReaderImages.php?' + new URLSearchParams({
    zip: `${data.dir}/${data.jp2Zip.name}`,
    file: `${prefix}_jp2/${prefix}_${padded}.jp2`,
    id,
    scale: '2',
    rotate: '0',
  });
  const response = await fetch(`https://${data.server}${bookReaderPath}`, {
    signal: AbortSignal.timeout(10000),
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } },
  });
  const type = response.headers.get('Content-Type')?.split(';')[0];
  if (!response.ok || !/^image\/(jpeg|png|webp)$/i.test(type)) {
    await response.body?.cancel();
    throw new Error('Archive did not return an image.');
  }
  return new Response(response.body, {
    headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=600', 'X-Content-Type-Options': 'nosniff' },
  });
}
