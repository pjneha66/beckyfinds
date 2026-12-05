import { hostedComicPage } from './comick-sources.mjs';
import episodeIndex from './pepper-carrot-episodes.json';
import { archiveCatalog, archiveDetail, archivePage, archivePages } from './archive-comics.mjs';
import { readComicsCatalog, readComicsCover, readComicsDetail, readComicsPages } from './read-comics-online.mjs';
import catalogFallback from './catalog-fallback.json';
import { dedupeGetComics, westernCatalog, westernDetail, westernUrl } from './western.mjs';

const sanka = ['https://www.sankavollerei.web.id/', 'https://www.sankavollerei.com/'];
const prahaRelay = 'https://praha-stream-relay.vercel.app/api/relay';
const comick = 'https://comick-source-api.notaspider.dev';
const labels = { bacakomik: 'BacaKomik', komikindo: 'Komikindo', shinigami: 'Shinigami', kiryuu: 'Kiryuu', comick: 'Comick', peppercarrot: 'Pepper&Carrot', getcomics: 'GetComics', batcave: 'BatCave', archive: 'Golden Age Comics', readcomics: 'Read Comics Online' };
const safeId = /^[a-z0-9][a-z0-9_.-]{0,159}$/i;
const imageType = /^image\/(?:jpeg|png|webp|gif|avif)$/i;
const imageExtension = /\.(?:jpe?g|png|webp|gif|avif)$/i;
const imageHosts = new Map([
  ['i0.wp.com', 'https://bacakomik.my/'], ['i1.wp.com', 'https://bacakomik.my/'],
  ['i2.wp.com', 'https://bacakomik.my/'], ['bacakomik.my', 'https://bacakomik.my/'],
  ['komikindo.ch', 'https://komikindo.ch/'], ['v7.kiryuu.to', 'https://v7.kiryuu.to/'],
  ['amatipolanyatirudesainnya.lol', 'https://bacakomik.my/'],
  ['bukansiapasiapa.lol', 'https://komikindo.ch/'],
  ['ss.guatauaslinyalusiapa.asia', 'https://komikindo.ch/'],
  ['ss.menjadimanusiaikan.asia', 'https://komikindo.ch/'],
  ['ss.rasainginberak.asia', 'https://komikindo.ch/'],
  ['blogger.googleusercontent.com', 'https://komikindo.ch/'],
  ['webtoon-phinf.pstatic.net', 'https://www.webtoons.com/'],
  ['getcomics.org', 'https://getcomics.org/'], ['batcave.biz', 'https://batcave.biz/'],
  ['cdn.readcomicsonline.ru', 'https://readcomicsonline.ru/'], ['readcomicsonline.ru', 'https://readcomicsonline.ru/'],
  ['www.peppercarrot.com', 'https://www.peppercarrot.com/'],
]);

function json(data, status = 200, maxAge = 0) {
  return Response.json(data, { status, headers: {
    'Cache-Control': maxAge ? 'public, max-age=' + maxAge : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  } });
}

async function upstream(url, options = {}) {
  const response = await fetch(url, {
    redirect: 'manual', signal: AbortSignal.timeout(8500), ...options,
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Upstream ' + response.status);
  }
  return response;
}

function text(...values) {
  const value = values.find(value => typeof value === 'string' && value.trim() || typeof value === 'number');
  return value === undefined ? '' : String(value).trim();
}

function imageUrl(value, base) {
  if (!value || typeof value !== 'string') return null;
  try {
    const url = new URL(value.replaceAll('&amp;', '&'), base);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url : null;
  } catch { return null; }
}

function imageRelay(url) {
  return url && imageHosts.has(url.hostname) && imageExtension.test(url.pathname)
    ? '/api/image?' + new URLSearchParams({ url: url.href }) : '';
}

function normalized(source, record) {
  const id = text(record.slug, record.manga_id, record.id);
  const title = text(record.title, record.name, record.judul);
  if (!safeId.test(id) || !title) return null;
  const cover = imageUrl(text(record.cover_portrait, record.cover, record.image, record.imageSrc, record.thumbnail, record.coverImage));
  const url = source === 'comick' ? hostedComicPage(record.url) : null;
  if (source === 'comick' && !url) return null;
  return {
    id, key: source + ':' + (url?.href || id), title, source,
    provider: source === 'comick' ? url.hostname.replace(/^www\./, '') : labels[source],
    cover: cover?.href || '', coverRelay: imageRelay(cover),
    summary: text(record.synopsis, record.description).slice(0, 1200),
    latest: text(record.chapter, record.latestChapter, record.chapters?.[0]?.title,
      Number.isFinite(record.latest_chapter) ? 'Chapter ' + record.latest_chapter : record.latest_chapter),
    url: url?.href || '',
  };
}

async function sankaRequest(routes, map) {
  let lastError;
  const deadline = AbortSignal.timeout(14000);
  for (const path of routes) {
    for (const origin of sanka) {
      if (deadline.aborted) return null;
      try {
        const response = await upstream(new URL(path, origin), {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.any([deadline, AbortSignal.timeout(5500)]),
          cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '400-599': 0 } },
        });
        const result = map(await response.json());
        if (result) return result;
      } catch (error) { lastError = error; }
    }
  }
  if (lastError) console.warn('Sanka:', lastError.message);
  return null;
}

function listRecords(payload, source, feed) {
  if (source === 'kiryuu') {
    const rows = feed === 'popular' ? payload.popularManhwa || payload.trending : payload.latestUpdates;
    if (Array.isArray(rows) && rows.length) return rows;
  }
  return [payload.komikList, payload.seriesList, payload.results,
    payload.data, payload.data?.results, payload.data?.komikList].find(rows => Array.isArray(rows) && rows.length) || [];
}

function catalogRoutes(source, query, feed, page) {
  const path = 'comic/' + source + '/';
  if (query) {
    const route = path + 'search/' + encodeURIComponent(query);
    if (source === 'komikindo') return [route + '/' + page, route + '?page=' + page];
    return [route + '?page=' + page, ...(page === 1 ? [route] : [])];
  }
  if (source === 'bacakomik') return [path + (feed === 'popular' ? 'populer' : 'latest') + '?page=' + page];
  if (source === 'komikindo') return feed === 'popular'
    ? [path + 'popular/' + page, path + 'library?page=' + page, path + 'latest/' + page]
    : [path + 'latest/' + page];
  if (source === 'shinigami') return [path + feed + '?page=' + page + '&page_size=24', path + 'latest?page=' + page];
  return page === 1 ? [path + 'home', path + feed, path + 'search/komik'] : [path + feed + '?page=' + page];
}

async function catalog(source, query, feed, page, comickSource) {
  if (source === 'comick') {
    if (!query) return { items: [], more: false, notice: 'Enter a title to search Comick.' };
    if (page > 1) return { items: [], more: false };
    const result = await comickRelay('/comick-api/api/search', { query, source: comickSource }, '/api/search');
    const rows = (await result.text()).split('\n').flatMap(line => {
      try { return JSON.parse(line).results || []; } catch { return []; }
    });
    const items = rows.map(record => normalized(source, record)).filter(Boolean);
    return { items: [...new Map(items.map(item => [item.key, item])).values()].slice(0, 48), more: false };
  }
  const result = await sankaRequest(catalogRoutes(source, query, feed, page), payload => {
    let rows = listRecords(payload, source, feed);
    if (source === 'kiryuu' && query) {
      const words = query.toLowerCase().split(/\s+/);
      rows = rows.filter(record => words.every(word => text(record.title).toLowerCase().includes(word)));
    }
    const items = rows.map(record => normalized(source, record)).filter(Boolean);
    return items.length ? { items, more: Boolean(payload.pagination?.hasNextPage || payload.nextPage ||
      Number(payload.pagination?.total_pages) > page || Number(payload.pagination?.totalPages) > page) } : null;
  });
  if (result) return result;
  const snapshot = catalogFallback[source];
  const fallback = snapshot?.[feed]?.length ? snapshot[feed] : snapshot?.latest;
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const items = page === 1 ? (fallback || []).filter(item => terms.every(term => item.title.toLowerCase().includes(term))) : [];
  return { items, more: false, notice: items.length ? 'Showing saved listings while the live source is unavailable.'
    : query ? 'No matching titles from this source.' : 'This source has no listings right now.' };
}

async function comickRelay(route, data, directPath, pageUrl) {
  const params = new URLSearchParams({ route });
  if (pageUrl) params.set('url', pageUrl);
  const options = data ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    signal: AbortSignal.timeout(16000),
  } : {};
  try { return await upstream(prahaRelay + '?' + params, options); }
  catch (error) {
    if (!directPath) throw error;
    return upstream(comick + directPath, options);
  }
}

function chapterTitle(record, id) {
  const title = text(record.title, record.chapter_title, record.name, record.chapter, record.chapter_number, record.number).split('\n')[0].trim();
  if (title) return /^\d+(\.\d+)?$/.test(title) ? 'Chapter ' + title : title;
  const number = id.match(/(?:chapter|ch)[-_]?(\d+(?:[.-]\d+)?)/i)?.[1];
  return number ? 'Chapter ' + number.replace('-', '.') : 'Chapter';
}

function chaptersFrom(rows, source) {
  if (!Array.isArray(rows)) return [];
  const chapters = rows.flatMap(record => {
    const url = source === 'comick' ? hostedComicPage(record.url) : null;
    const id = text(record.slug, record.chapter_id, record.id);
    if (!url && (source === 'comick' || !safeId.test(id))) return [];
    return [{ source, id: safeId.test(id) ? id : url.pathname.split('/').filter(Boolean).at(-1),
      url: url?.href, title: chapterTitle(record, id) }];
  });
  return [...new Map(chapters.map(chapter => [chapter.url || chapter.id, chapter])).values()]
    .sort((a, b) => b.title.localeCompare(a.title, undefined, { numeric: true }));
}

async function titleDetail(source, id, url) {
  if (source === 'comick') {
    if (url.hostname === 'www.webtoons.com') {
      const result = await comickRelay('/comick-page', null, null, url.href);
      const html = await result.text();
      const chapters = [...html.matchAll(/href="([^"]+\/viewer\?[^"]+)"/gi)].flatMap(([, href]) => {
        const viewer = hostedComicPage(new URL(href.replaceAll('&amp;', '&'), url).href);
        if (!viewer || viewer.hostname !== url.hostname ||
            viewer.searchParams.get('title_no') !== url.searchParams.get('title_no')) return [];
        const number = viewer.searchParams.get('episode_no');
        return /^\d+$/.test(number) ? [{ id: number, url: viewer.href, title: 'Episode ' + number }] : [];
      });
      return { chapters: chaptersFrom(chapters, source) };
    }
    const result = await comickRelay('/comick-api/api/chapters', { url: url.href }, '/api/chapters');
    return { chapters: chaptersFrom((await result.json()).chapters, source) };
  }
  const base = 'comic/' + source + '/';
  const detailRoutes = source === 'kiryuu' ? ['manga', 'detail', 'comic'] : ['detail', 'manga', 'comic'];
  const detail = await sankaRequest(detailRoutes.map(route => base + route + '/' + id), payload => {
    const record = payload.detail || payload.data || payload;
    return typeof record?.title === 'string' ? record : null;
  });
  if (!detail) return null;
  let rows = detail.chapters || detail.chapter_list || detail.chapterList;
  if (!rows?.length && source === 'shinigami') {
    rows = await sankaRequest([base + 'chapters/' + id, base + 'chapters/' + id + '?page=1&page_size=50'],
      payload => [payload.data, payload.data?.chapters, payload.chapters].find(items => Array.isArray(items) && items.length));
  }
  return { summary: text(detail.synopsis, detail.description).slice(0, 1500),
    chapters: chaptersFrom(rows, source),
    notice: !rows && source === 'shinigami' ? 'Shinigami’s chapter service is unavailable.' : '' };
}

function comickImages(html, url) {
  const groups = new Map();
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    if (url.hostname === 'www.webtoons.com' && !/\bclass="[^"]*\b_images\b/.test(tag)) continue;
    const raw = tag.match(/\b(?:data-src|data-original|data-url)=["']([^"']+)["']/i)?.[1]
      || tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    const image = imageUrl(raw, url);
    if (!image || !imageExtension.test(image.pathname) || /(?:avatar|placeholder|banner|logo)/i.test(image.pathname)) continue;
    const key = url.hostname === 'www.webtoons.com' ? 'episode' : image.host + image.pathname.slice(0, image.pathname.lastIndexOf('/'));
    if (!groups.has(key)) groups.set(key, new Set());
    groups.get(key).add(image.href);
  }
  return [...([...groups.values()].sort((a, b) => b.size - a.size)[0] || [])];
}

async function pages(source, id, url) {
  let rows;
  if (source === 'comick') {
    const response = await comickRelay('/comick-page', null, null, url.href);
    rows = comickImages(await response.text(), url);
  } else {
    const base = 'comic/' + source + '/';
    const routes = source === 'shinigami' ? ['read', 'chapter'] : ['chapter', 'read'];
    const candidates = [...routes.map(route => base + route + '/' + id), 'comic/chapter/' + id];
    rows = await sankaRequest(candidates, payload => {
      const data = payload.data || payload;
      const values = [data.images, data.pages, data.image_list, data.chapter?.images].find(list => Array.isArray(list) && list.length);
      return values?.map(value => typeof value === 'string' ? value : text(value.url, value.src, value.image, value.image_url));
    });
  }
  const urls = (rows || []).map(value => imageUrl(value)?.href).filter(Boolean);
  const direct = [...new Set(urls)];
  return { regular: direct.map(url => imageRelay(new URL(url)) || url), fallback: direct, saver: [] };
}

const pepperOrigin = 'https://www.peppercarrot.com';
const pepperEpisodes = episodeIndex.filter(([, , languages]) => languages.split(' ').includes('en'))
  .map(([id, count]) => {
    const [episode, title] = id.split('_');
    return { id, source: 'peppercarrot', count, number: episode.slice(2),
      title: 'Episode ' + Number(episode.slice(2)) + ' · ' + title.replaceAll('-', ' ') };
  }).reverse();

function pepperImage(episode, suffix = '') {
  return pepperOrigin + '/0_sources/' + episode.id + '/low-res/en_Pepper-and-Carrot_by-David-Revoy_E' + episode.number + suffix + '.jpg';
}

function pepperCarrot(pathname, params) {
  if (pathname === '/api/catalog') {
    const term = (params.get('q') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const matches = 'pepperandcarrotdavidrevoyfantasywebcomic'.includes(term)
      || 'peppercarrot'.includes(term);
    const item = { id: 'pepper-carrot', key: 'peppercarrot:pepper-carrot', title: 'Pepper&Carrot', source: 'peppercarrot',
      provider: 'David Revoy · Pepper&Carrot', cover: pepperImage(pepperEpisodes.at(-1)), url: pepperOrigin + '/en/webcomics/peppercarrot.html',
      summary: 'A fantasy webcomic about a young witch and her cat.' };
    return json({ items: matches && Number(params.get('page') || 1) === 1 ? [item] : [], more: false });
  }
  if (pathname === '/api/title' && params.get('id') === 'pepper-carrot') return json({ chapters: pepperEpisodes });
  if (pathname === '/api/pages') {
    const episode = pepperEpisodes.find(item => item.id === params.get('id'));
    if (episode) {
      const fallback = Array.from({ length: Number(episode.count) + 1 }, (_, index) =>
        pepperImage(episode, 'P' + String(index).padStart(2, '0')));
      return json({ regular: fallback.map(url => imageRelay(new URL(url))), fallback, saver: [] });
    }
  }
  return json({ error: 'Pepper&Carrot item not found.' }, 404);
}

async function westernHtml(url) {
  const response = await upstream(url, {
    headers: { Accept: 'text/html' },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '400-599': 0 } },
  });
  return response.text();
}

async function serveImage(raw) {
  const url = imageUrl(raw);
  const relay = imageRelay(url);
  if (!relay || url.pathname.length > 1000 || url.search.length > 600 ||
      /%(?:2f|5c|00)/i.test(url.pathname)) return json({ error: 'Unsupported image address.' }, 400);
  if ((url.hostname === 'getcomics.org' && !/^\/share\/uploads\/\d{4}\/\d{2}\//.test(url.pathname)) ||
      (url.hostname === 'batcave.biz' && !/^\/uploads\//.test(url.pathname))) {
    return json({ error: 'Unsupported image address.' }, 400);
  }
  if (url.hostname === 'www.peppercarrot.com' && !/^\/0_sources\/ep[0-9][a-z0-9_-]*\/low-res\//i.test(url.pathname)) {
    return json({ error: 'Unsupported image address.' }, 400);
  }
  if (/^i[012]\.wp\.com$/.test(url.hostname) &&
      !/^\/(?:bacakomik\.my|komikindo\.ch)\/wp-content\//i.test(url.pathname)) {
    return json({ error: 'Unsupported image address.' }, 400);
  }
  const response = await upstream(url, { headers: { Accept: 'image/*', Referer: imageHosts.get(url.hostname) } });
  const contentType = response.headers.get('Content-Type')?.split(';')[0].trim();
  if (!imageType.test(contentType)) {
    await response.body?.cancel();
    return json({ error: 'The source did not return an image.' }, 502);
  }
  return new Response(response.body, { headers: {
    'Content-Type': contentType, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff',
  } });
}

const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchWithRelay(targetUrl, env, referer, ctx) {
  const urlStr = typeof targetUrl === 'string' ? targetUrl : targetUrl.href;
  const origin = new URL(urlStr).origin + '/';
  const edgeCache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = new Request(urlStr);
  if (edgeCache) {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) return await cached.text();
    } catch {
      // Ignore cache lookup errors
    }
  }
  try {
    const res = await fetch(urlStr, {
      redirect: 'manual',
      signal: AbortSignal.timeout(8500),
      headers: {
        'User-Agent': BROWSER_UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': referer || origin,
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'same-origin',
      },
    });
    const cfMitigated = res.headers.get('cf-mitigated');
    if (res.ok && !cfMitigated) return await res.text();
    await res.body?.cancel();
  } catch {
    // Fall through to RELAY_URL if configured
  }
  const relayBase = env?.RELAY_URL?.trim();
  if (!relayBase) throw new Error('Upstream challenged by Cloudflare (configure RELAY_URL).');
  let html;
  if (relayBase.endsWith('/v1')) {
    const relayRes = await fetch(relayBase, {
      method: 'POST',
      signal: AbortSignal.timeout(25000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cmd: 'request.get', url: urlStr, maxTimeout: 20000 }),
    });
    const payload = await relayRes.json();
    if (!relayRes.ok || !payload?.solution?.response) throw new Error('Relay failed.');
    html = payload.solution.response;
  } else {
    const separator = relayBase.includes('?') ? '&' : '?';
    const relayUrl = `${relayBase}${separator}url=${encodeURIComponent(urlStr)}`;
    const relayRes = await fetch(relayUrl, { signal: AbortSignal.timeout(25000) });
    if (!relayRes.ok) throw new Error('Relay HTTP ' + relayRes.status);
    html = await relayRes.text();
  }
  if (edgeCache && html && !/Just a moment\.\.\./i.test(html)) {
    const cachedRes = new Response(html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=21600' },
    });
    const putPromise = edgeCache.put(cacheKey, cachedRes).catch(() => {});
    if (ctx?.waitUntil) ctx.waitUntil(putPromise);
    else await putPromise;
  }
  return html;
}

async function archiveFallbackChapters(query = '') {
  try {
    const res = await archiveCatalog(query, 'popular', 1);
    const items = res.items?.length ? res.items : (await archiveCatalog('', 'popular', 1)).items || [];
    return items.slice(0, 8).map(item => ({ id: item.id, title: 'Read: ' + item.title, source: 'archive' }));
  } catch {
    return [];
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
    const { pathname, searchParams } = new URL(request.url);
    try {
      if (pathname === '/api/image') return await serveImage(searchParams.get('url'));
      if (pathname === '/api/readcomics/cover') {
        return await readComicsCover(searchParams.get('path')) || json({ error: 'Read Comics Online cover unavailable.' }, 404);
      }
      if (pathname === '/api/archive/image') {
        return await archivePage(searchParams.get('id'), searchParams.get('page'), searchParams.get('cover') === '1') || json({ error: 'Invalid archive page.' }, 400);
      }
      const source = searchParams.get('source') || 'bacakomik';
      if (!Object.hasOwn(labels, source)) return json({ error: 'Unknown source.' }, 400);
      if (source === 'readcomics') {
        if (pathname === '/api/catalog') {
          const query = searchParams.get('q')?.trim() || '';
          if (query.length > 100) return json({ error: 'Use up to 100 characters.' }, 400);
          const page = Math.max(1, Math.floor(Number(searchParams.get('page')) || 1));
          return json(await readComicsCatalog(query, searchParams.get('feed'), page), 200, 300);
        }
        if (pathname === '/api/title') {
          const id = searchParams.get('id');
          const relayFn = env?.RELAY_URL ? (u, ref) => fetchWithRelay(u, env, ref, ctx) : null;
          const fallback = await archiveFallbackChapters();
          const detail = await readComicsDetail(id, relayFn, fallback);
          return detail ? json(detail, 200, 300) : json({ error: 'No reader pages are available from Read Comics Online.' }, 404);
        }
        if (pathname === '/api/pages') {
          const relayFn = env?.RELAY_URL ? (u, ref) => fetchWithRelay(u, env, ref, ctx) : null;
          const pg = await readComicsPages(searchParams.get('id'), relayFn, (u) => '/api/image?' + new URLSearchParams({ url: u }));
          return pg ? json(pg) : json({ error: 'Pages unavailable without RELAY_URL.' }, 404);
        }
        return json({ error: 'Not found.' }, 404);
      }
      if (source === 'peppercarrot') return pepperCarrot(pathname, searchParams);
      if (source === 'archive') {
        if (pathname === '/api/catalog') {
          const query = searchParams.get('q')?.trim() || '';
          if (query.length > 100) return json({ error: 'Use up to 100 characters.' }, 400);
          const page = Math.max(1, Math.min(100, Math.floor(Number(searchParams.get('page')) || 1)));
          return json(await archiveCatalog(query, searchParams.get('feed'), page), 200, 120);
        }
        const id = searchParams.get('id');
        const result = pathname === '/api/title' ? await archiveDetail(id) :
          pathname === '/api/pages' ? await archivePages(id) : null;
        return result ? json(result, 200, 120) : json({ error: 'No public reader pages were found for this issue.' }, 404);
      }
      if (source === 'getcomics' || source === 'batcave') {
        const fetchWestern = (u) => source === 'batcave' ? fetchWithRelay(u, env, 'https://batcave.biz/', ctx) : westernHtml(u);
        if (pathname === '/api/catalog') {
          const query = searchParams.get('q')?.trim() || '';
          if (query.length > 100) return json({ error: 'Use up to 100 characters.' }, 400);
          const page = Math.max(1, Math.min(200, Math.floor(Number(searchParams.get('page')) || 1)));
          try {
            return json(await westernCatalog(source, query, page, fetchWestern), 200, 60);
          } catch (error) {
            if (source !== 'getcomics' || page !== 1) throw error;
            const items = dedupeGetComics(catalogFallback.getcomics?.latest || []).filter(item => item.title.toLowerCase().includes(query.toLowerCase()));
            if (!items.length) throw error;
            return json({ items, more: false, notice: 'Showing saved GetComics listings while the live catalog is unavailable.' });
          }
        }
        if (pathname === '/api/title') {
          const url = westernUrl(searchParams.get('url'), source);
          if (!url) return json({ error: 'Invalid source listing.' }, 400);
          const fallback = source === 'batcave' ? await archiveFallbackChapters() : [];
          return json(await westernDetail(source, url, fetchWestern, fallback), 200, 120);
        }
        return json({ error: 'Open the source listing for this issue.' }, 404);
      }
      if (pathname === '/api/catalog') {
        const query = searchParams.get('q')?.trim() || '';
        if (query.length > 100) return json({ error: 'Use up to 100 characters.' }, 400);
        const feed = searchParams.get('feed') === 'popular' ? 'popular' : 'latest';
        const page = Math.max(1, Math.min(200, Math.floor(Number(searchParams.get('page')) || 1)));
        const selection = searchParams.get('comickSource');
        const comickSource = ['webtoon', 'mangakatana', 'mangaread', 'mgeko'].includes(selection) ? selection : 'webtoon';
        return json(await catalog(source, query, feed, page, comickSource), 200, 90);
      }
      const id = searchParams.get('id') || '';
      const url = source === 'comick' ? hostedComicPage(searchParams.get('url')) : null;
      if (source === 'comick' ? !url : !safeId.test(id)) return json({ error: 'Invalid source item.' }, 400);
      if (pathname === '/api/title') {
        const result = await titleDetail(source, id, url);
        return result ? json(result, 200, 120) : json({ error: 'The source could not load this title.' }, 502);
      }
      if (pathname === '/api/pages') {
        const result = await pages(source, id, url);
        return result.regular.length ? json(result) : json({ error: 'Pages are unavailable from this source.' }, 404);
      }
      return json({ error: 'Not found.' }, 404);
    } catch (error) {
      console.warn('Comics source:', error.message);
      return json({ error: 'The source did not respond. Please try again.' }, 502);
    }
  },
};
