import { comixCatalog, comixCover, comixTitle } from './comix-catalog.mjs';
import browseFallback from './browse-fallback.json';

const weeb = 'https://weebcentral.com';
const weebImageHosts = {
  scans: 'https://scans-hot.planeptune.us',
  hot: 'https://hot.planeptune.us',
  official: 'https://official.lowee.us',
  lastation: 'https://scans.lastation.us',
};
const weebImagePath = /^\/manga\/[a-z0-9_-]+\/[a-z0-9_.-]+\.(?:jpe?g|png|webp)$/i;
const ULID = '[0-9A-HJKMNP-TV-Z]{26}';
const dex = 'https://api.mangadex.org';
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const ratings = ['safe', 'suggestive'];
const languages = new Set(['en', 'es', 'es-la', 'fr', 'pt-br', 'ja', 'id', 'all']);
const pageSize = 24;

function reply(data, maxAge = 0, status = 200) {
  return Response.json(data, { status, headers: {
    'Cache-Control': maxAge ? 'public, max-age=' + maxAge : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  } });
}

async function upstream(url, options = {}, seconds = 9) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(seconds * 1000),
    headers: { Accept: 'application/json, text/html', 'User-Agent': 'Manga Flocks (https://github.com/pjneha66/beckyfinds)' },
    ...options,
  });
  if (!response.ok) throw new Error('Upstream ' + response.status);
  return response;
}

async function getDex(path, params) {
  const response = await upstream(dex + path + (params ? '?' + params : ''), {
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': path.startsWith('/at-home/') ? 0 : 120, '400-599': 0 } },
  });
  return response.json();
}

function localized(values) {
  return values?.en || values?.['ja-ro'] || Object.values(values || {}).find(Boolean) || '';
}

function dexTitle(item) {
  const data = item.attributes;
  const title = localized(data.title);
  const cover = item.relationships?.find(relation => relation.type === 'cover_art')?.attributes?.fileName;
  if (!title || !UUID.test(item.id) || !ratings.includes(data.contentRating)) return null;
  const official = data.links?.engtl;
  let officialUrl = '';
  try {
    if (new URL(official).protocol === 'https:') officialUrl = official;
  } catch {}
  return {
    id: item.id, title, source: 'MangaDex',
    englishTitle: data.title?.en || data.altTitles?.find(entry => entry.en)?.en || '',
    cover: cover ? 'https://uploads.mangadex.org/covers/' + item.id + '/' + encodeURIComponent(cover) + '.256.jpg' : '',
    author: item.relationships?.find(relation => relation.type === 'author')?.attributes?.name || '',
    description: localized(data.description),
    tags: (data.tags || []).map(tag => localized(tag.attributes.name)).filter(Boolean).slice(0, 12),
    year: data.year, status: data.status, officialUrl,
  };
}

export async function dexCatalog(query, feed, language, offset = 0) {
  const params = new URLSearchParams({ limit: String(pageSize), offset: String(offset), hasAvailableChapters: 'true', 'includes[]': 'cover_art' });
  for (const rating of ratings) params.append('contentRating[]', rating);
  if (language !== 'all') params.set('availableTranslatedLanguage[]', language);
  if (query) params.set('title', query);
  else params.set(feed === 'latest' ? 'order[latestUploadedChapter]' : 'order[followedCount]', 'desc');
  const { data = [], total = 0 } = await getDex('/manga', params);
  return { items: data.map(dexTitle).filter(Boolean), more: offset + data.length < Math.min(total, 10000) };
}

function decode(value) {
  const codes = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
  return value.replace(/&(amp|quot|apos|lt|gt|#\d+);/gi, (match, key) => {
    if (key[0] !== '#') return codes[key.toLowerCase()];
    const code = Number(key.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

export function weebTitles(html) {
  return [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].slice(0, 32).flatMap(([, article]) => {
    const id = article.match(/href="[^"]*\/series\/([a-z0-9]{26})(?:\/|")/i)?.[1];
    const title = article.match(/class="[^"]*(?:line-clamp-1|link-hover)[^"]*"[^>]*>([^<]+)<\/a>/i)?.[1]?.trim()
      || article.match(/alt="([^"]+?)\s+cover"/i)?.[1];
    if (!id || !title) return [];
    return [{ id, title: decode(title).replace(/^Official\s+/i, ''), source: 'WeebCentral',
      cover: 'https://temp.compsci88.com/cover/small/' + id + '.webp',
      tags: [article.match(/data-tip="(Manga|Manhwa|Manhua|OEL)"/i)?.[1] || 'Manga'] }];
  });
}

async function liveWeebCatalog(query, feed, offset) {
  const params = new URLSearchParams({
    text: query, display_mode: 'Full Display', sort: query ? 'Best Match' : feed === 'latest' ? 'Latest Update' : 'Popularity',
    order: 'Descending', official: 'Any', adult: 'False', offset: String(offset * 32 / pageSize),
  });
  const response = await upstream('https://weebcentral.com/search/data?' + params);
  const items = weebTitles(await response.text());
  return { items, more: items.length === 32 };
}

async function browseWebtoon(feed) {
  const url = 'https://www.webtoons.com/en/' + (feed === 'latest' ? 'originals' : 'top');
  const response = await upstream(url, {
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 300, '400-599': 0 } },
  });
  const items = webtoonListings(await response.text());
  if (!items.length) throw new Error('WEBTOON listings unavailable');
  return items;
}

export function webtoonListings(html) {
  const items = new Map();
  const listing = /<a\b[^>]*href="(https:\/\/www\.webtoons\.com\/en\/[a-z0-9/~-]+\/list\?title_no=(\d+))"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const [, officialUrl, id, body] of html.matchAll(listing)) {
    const title = body.match(/<strong class="title">([^<]+)<\/strong>/)?.[1];
    const cover = body.match(/<img\b[^>]*\bsrc="(https:\/\/webtoon-phinf\.pstatic\.net\/[^"]+)"/i)?.[1];
    if (!title || items.has(id)) continue;
    items.set(id, { id, title: decode(title.trim()), cover: cover ? decode(cover) : '', source: 'WEBTOON', officialUrl });
    if (items.size >= pageSize) break;
  }
  return [...items.values()];
}

async function weebCatalog(query, feed, offset) {
  try {
    const result = await liveWeebCatalog(query, feed, offset);
    if (result.items.length || query || offset) return result;
  } catch (error) {
    if (offset) throw error;
    if (query) {
      try {
        return await searchSource(query, 'weebcentral');
      } catch {
        const items = browseFallback.weeb.filter(item => item.title.toLowerCase().includes(query.toLowerCase()));
        if (!items.length) throw error;
        return { items, more: false, notice: 'Showing matching featured titles while live search is unavailable.' };
      }
    }
  }
  return { items: browseFallback.weeb, more: false, notice: 'Showing featured titles while the live WeebCentral catalog is unavailable.' };
}

async function webtoonCatalog(query, feed, offset) {
  if (query) return offset ? { items: [], more: false } : searchSource(query, 'webtoon');
  try {
    return { items: await browseWebtoon(feed), more: false };
  } catch {
    return { items: browseFallback.webtoon[feed], more: false, notice: 'Showing the last saved WEBTOON listings.' };
  }
}

async function searchSource(query, source) {
  const response = await upstream('https://comick-source-api.notaspider.dev/api/search', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, source }),
  }, 10);
  const payload = (await response.text()).split('\n').flatMap(line => {
    try { return JSON.parse(line).results ?? []; } catch { return []; }
  });
  const seen = new Set();
  const items = payload.flatMap(item => {
    if (source === 'weebcentral') {
      if (!/^[a-z0-9]{26}$/i.test(item.id) || typeof item.title !== 'string' || seen.has(item.id)) return [];
      seen.add(item.id);
      return [{ id: item.id, title: item.title, source: 'WeebCentral',
        cover: 'https://temp.compsci88.com/cover/fallback/' + item.id + '.jpg' }];
    }
    if (!/^\d{1,10}$/.test(String(item.id)) || typeof item.title !== 'string' || seen.has(String(item.id))) return [];
    try {
      const official = new URL(item.url);
      if (official.protocol !== 'https:' || !['webtoons.com', 'www.webtoons.com'].includes(official.hostname)) return [];
      seen.add(String(item.id));
      return [{ id: String(item.id), title: item.title, source: 'WEBTOON', officialUrl: official.href,
        cover: typeof item.coverImage === 'string' && item.coverImage.startsWith('https://webtoon-phinf.pstatic.net/') ? item.coverImage : '',
        tags: ['Webtoon'], latestChapter: Number(item.latestChapter) || null }];
    } catch { return []; }
  });
  return { items, more: false };
}

async function coverImage(value) {
  let image;
  try { image = new URL(value); }
  catch { return reply({ error: 'Invalid cover.' }, 0, 400); }
  const dexPath = /^\/covers\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp)(?:\.(?:256|512)\.jpg)?$/i;
  const webtoonPath = /^\/\d{8}_\d+\/[a-z0-9_-]+\/[a-z0-9_.%()-]{1,210}\.(?:jpg|jpeg|png|webp|gif)$/i;
  const fromDex = image.hostname === 'uploads.mangadex.org' && dexPath.test(image.pathname);
  const fromWebtoon = image.hostname === 'webtoon-phinf.pstatic.net' && webtoonPath.test(image.pathname);
  if (image.protocol !== 'https:' || image.username || image.password || image.port ||
      (!fromDex && !fromWebtoon)) return reply({ error: 'Invalid cover.' }, 0, 400);

  const variant = image.searchParams.get('type');
  image.search = '';
  image.hash = '';
  if (fromWebtoon && /^(?:(?:q|w)\d{2,3}|opti|ani)$/.test(variant)) image.searchParams.set('type', variant);
  const hosts = fromDex ? ['uploads.mangadex.org', 'mangadex.org'] : [image.hostname];
  const referer = fromDex ? 'https://mangadex.org/' : 'https://www.webtoons.com/';
  for (const host of hosts) {
    image.hostname = host;
    try {
      const response = await upstream(image.href, {
        redirect: 'manual', headers: { Accept: 'image/*', Referer: referer },
        cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '400-599': 0 } },
      }, 5);
      const type = response.headers.get('Content-Type')?.split(';')[0].trim();
      if (/^image\/(?:jpeg|png|webp|gif|avif)$/i.test(type)) {
        return new Response(response.body, { headers: {
          'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff',
        } });
      }
      await response.body?.cancel();
    } catch (error) { console.warn('Cover source unavailable:', host, error.message); }
  }
  return reply({ error: 'Cover unavailable.' }, 0, 502);
}

const webtoonOrigin = 'https://www.webtoons.com';

function webtoonLink(value, viewer) {
  try {
    const url = new URL(value, webtoonOrigin);
    const path = viewer ? /^\/en\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+\/viewer$/i
      : /^\/en\/[a-z0-9-]+\/[a-z0-9-]+\/list$/i;
    if (url.origin !== webtoonOrigin || url.username || url.password || !path.test(url.pathname)) return null;
    const title = url.searchParams.get('title_no');
    const episode = url.searchParams.get('episode_no');
    if (!/^\d{1,10}$/.test(title) || (viewer && !/^\d{1,8}$/.test(episode))) return null;
    url.search = '';
    url.hash = '';
    url.searchParams.set('title_no', title);
    if (viewer) url.searchParams.set('episode_no', episode);
    return url;
  } catch { return null; }
}

export function webtoonEpisodes(html, series, page) {
  const title = series.searchParams.get('title_no');
  const items = new Map();
  let first = null;
  let next = null;
  for (const [, href, attributes, body] of html.matchAll(/<a\b[^>]*href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const link = decode(href);
    const viewer = webtoonLink(link, true);
    if (viewer?.searchParams.get('title_no') === title) {
      const number = viewer.searchParams.get('episode_no');
      const label = body.match(/<span class="subj">\s*<span>([^<]+)/i)?.[1];
      const item = { id: title + '-' + number, title: label ? decode(label.trim()) : 'Episode ' + number,
        source: 'WEBTOON', language: 'en', groups: [], url: viewer.href };
      if (attributes.includes('detail_list_link')) items.set(number, item);
      if (attributes.includes('id="_btnEpisode"')) first = item;
    } else if (attributes.includes('pg_page') || attributes.includes('pg_next')) {
      const list = new URL(link, webtoonOrigin);
      if (list.origin === webtoonOrigin && list.pathname === series.pathname &&
          list.searchParams.get('title_no') === title && Number(list.searchParams.get('page')) === page + 1) next = page + 1;
    }
  }
  return { items: [...items.values()], first, next };
}

export function webtoonPages(html) {
  return [...html.matchAll(/<img\b[^>]*>/gi)].flatMap(([tag]) => {
    if (!/\bclass="[^"]*\b_images\b[^"]*"/.test(tag)) return [];
    const raw = tag.match(/\bdata-url="([^"]+)"/i)?.[1];
    if (!raw) return [];
    try {
      const image = new URL(decode(raw));
      if (image.origin !== 'https://webtoon-phinf.pstatic.net' || image.username || image.password) return [];
      return ['/api/cover?' + new URLSearchParams({ url: image.href })];
    } catch { return []; }
  });
}

async function webtoonHtml(url) {
  const response = await upstream(url.href, {
    redirect: 'manual', headers: { Accept: 'text/html' },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '400-599': 0 } },
  });
  return response.text();
}

async function weebFragment(path) {
  const response = await upstream(weeb + path, {
    redirect: 'manual',
    headers: { Accept: 'text/html', 'HX-Request': 'true' },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '400-599': 0 } },
  });
  return response.text();
}

export function weebChapterList(html) {
  const links = new RegExp('<a\\b[^>]*href="(?:https://weebcentral\\.com)?/chapters/(' + ULID + ')"[^>]*>([\\s\\S]*?)</a>', 'gi');
  const chapters = new Map();
  for (const [, id, body] of html.matchAll(links)) {
    const title = body.match(/<span\b[^>]*>\s*((?:Chapter|One[- ]Shot)[^<]*)<\/span>/i)?.[1];
    if (title) chapters.set(id, { id, title: decode(title.trim()), source: 'WeebCentral', language: 'en', groups: [] });
  }
  return [...chapters.values()];
}

export function weebChapterImages(html) {
  const pages = new Map();
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const page = Number(tag.match(/\balt="Page (\d+)"/i)?.[1]);
    const src = tag.match(/\bsrc="([^"]+)"/i)?.[1];
    if (!Number.isSafeInteger(page) || page < 1 || page > 2000) continue;
    if (!pages.has(page)) pages.set(page, null);
    if (!src) continue;
    const origin = Object.entries(weebImageHosts).find(([, url]) => src.startsWith(url + '/'));
    if (!origin) continue;
    const [cdn] = origin;
    const path = new URL(src).pathname;
    if (weebImagePath.test(path)) pages.set(page, '/api/weeb/image?' + new URLSearchParams({ cdn, path }));
  }
  if (![...pages.values()].some(Boolean)) return [];
  // Preserve the source's page numbers when an individual image is missing.
  return Array.from({ length: Math.max(...pages.keys()) }, (_, index) => pages.get(index + 1) ?? null);
}

async function weebImage(path, cdn) {
  if (!Object.hasOwn(weebImageHosts, cdn) || !weebImagePath.test(path)) {
    return reply({ error: 'Invalid page image.' }, 0, 400);
  }
  const response = await upstream(weebImageHosts[cdn] + path, {
    redirect: 'manual', headers: { Accept: 'image/*', Referer: weeb + '/' },
  });
  const type = response.headers.get('Content-Type')?.split(';')[0].trim();
  if (!/^image\/(?:jpeg|png|webp)$/i.test(type)) {
    await response.body?.cancel();
    return reply({ error: 'Page image unavailable.' }, 0, 502);
  }
  return new Response(response.body, { headers: {
    'Content-Type': type, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff',
  } });
}

function chapterLabel(attributes) {
  const name = attributes.chapter ? 'Chapter ' + attributes.chapter : 'One-shot';
  return attributes.title ? name + ' · ' + attributes.title : name;
}

function chapterInfo(item) {
  return {
    id: item.id, title: chapterLabel(item.attributes), language: item.attributes.translatedLanguage,
    groups: (item.relationships || []).filter(relation => relation.type === 'scanlation_group')
      .map(relation => ({ id: relation.id, name: relation.attributes?.name || 'Scanlation group' })),
  };
}

async function chapterPages(id, blockedGroups) {
  const chapter = await getDex('/chapter/' + id, new URLSearchParams([['includes[]', 'scanlation_group'], ['includes[]', 'manga']]));
  const data = chapter.data;
  const manga = data.relationships?.find(relation => relation.type === 'manga');
  const info = chapterInfo(data);
  if (!manga?.attributes || !ratings.includes(manga.attributes.contentRating) || data.attributes.externalUrl ||
      info.groups.some(group => blockedGroups.has(group.id))) return null;

  const pages = await getDex('/at-home/server/' + id, new URLSearchParams({ forcePort443: 'true' }));
  const origin = new URL(pages.baseUrl);
  if (origin.protocol !== 'https:' || origin.username || origin.password || !/^[a-f0-9]{32}$/i.test(pages.chapter.hash)) return null;
  const toUrls = (names, mode) => (names ?? []).map(name =>
    origin.href.replace(/\/$/, '') + '/' + mode + '/' + pages.chapter.hash + '/' + encodeURIComponent(name));
  return { ...info, regular: toUrls(pages.chapter.data, 'data'), saver: toUrls(pages.chapter.dataSaver, 'data-saver') };
}

export default {
  async fetch(request, env) {
    const blockedGroups = new Set((env?.MANGADEX_BLOCKED_GROUPS || '').split(',').map(id => id.trim()).filter(id => UUID.test(id)));
    const url = new URL(request.url);
    if (request.method !== 'GET') return reply({ error: 'Method not allowed.' }, 0, 405);
    try {
      const language = languages.has(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'en';
      const order = url.searchParams.get('order');
      const offset = Math.max(0, Math.min(9984, Math.floor(Number(url.searchParams.get('offset')) || 0)));
      if (url.pathname === '/api/webtoon/episodes' || url.pathname === '/api/webtoon/pages') {
        const viewer = url.pathname.endsWith('/pages');
        const link = webtoonLink(url.searchParams.get('url'), viewer);
        if (!link) return reply({ error: 'Invalid WEBTOON listing or episode.' }, 0, 400);
        if (viewer) {
          const regular = webtoonPages(await webtoonHtml(link));
          return regular.length ? reply({ regular, saver: [], groups: [] }) :
            reply({ error: 'This episode has no publicly available pages.' }, 0, 404);
        }
        const page = Math.max(1, Math.min(1000, Math.floor(Number(url.searchParams.get('page')) || 1)));
        link.searchParams.set('page', String(page));
        return reply(webtoonEpisodes(await webtoonHtml(link), link, page), 120);
      }
      if (url.pathname === '/api/weeb/image') {
        return await weebImage(url.searchParams.get('path'), url.searchParams.get('cdn') ?? 'scans');
      }
      const weebRoute = url.pathname.match(new RegExp('^/api/weeb/(chapters|pages)/(' + ULID + ')$'));
      if (weebRoute) {
        const [, action, id] = weebRoute;
        if (action === 'pages') {
          const regular = weebChapterImages(await weebFragment('/chapters/' + id + '/images?reading_style=long_strip'));
          return regular.length ? reply({ regular, saver: [], groups: [] }) : reply({ error: 'WeebCentral pages are unavailable.' }, 0, 404);
        }
        const chapters = weebChapterList(await weebFragment('/series/' + id + '/full-chapter-list'));
        if (!chapters.length) return reply({ error: 'WeebCentral chapters are unavailable.' }, 0, 502);
        if (order === 'asc') chapters.reverse();
        return reply({ items: chapters.slice(offset, offset + 48), next: offset + 48 < chapters.length ? offset + 48 : null }, 120);
      }
      if (url.pathname === '/api/comix/cover') {
        return await comixCover(url.searchParams.get('path')) || reply({ error: 'Invalid Comix cover.' }, 0, 404);
      }
      if (url.pathname === '/api/comix/title') {
        const item = await comixTitle(url.searchParams.get('id'));
        return item ? reply({ item }, 180) : reply({ error: 'Comix title details are unavailable.' }, 0, 404);
      }
      if (url.pathname === '/api/cover') return await coverImage(url.searchParams.get('url'));
      if (url.pathname === '/api/catalog') {
        const query = url.searchParams.get('q')?.trim() || '';
        if (query.length > 100) return reply({ error: 'Use up to 100 characters.' }, 0, 400);
        const source = url.searchParams.get('source');
        const feed = url.searchParams.get('feed') === 'latest' ? 'latest' : 'popular';
        if (source === 'comix') return reply(await comixCatalog(query, feed, offset), 120);
        if (source === 'weeb') return reply(await weebCatalog(query, feed, offset), 180);
        if (source === 'webtoon') return reply(await webtoonCatalog(query, feed, offset), 180);
        return reply(await dexCatalog(query, feed, language, offset), 180);
      }
      const title = url.pathname.match(/^\/api\/title\/([a-f0-9-]+)$/i)?.[1];
      if (UUID.test(title)) {
        const { data } = await getDex('/manga/' + title, new URLSearchParams([['includes[]', 'cover_art'], ['includes[]', 'author']]));
        const item = dexTitle(data);
        return item ? reply({ item }, 300) : reply({ error: 'Title unavailable.' }, 0, 404);
      }
      const feed = url.pathname.match(/^\/api\/chapters\/([a-f0-9-]+)$/i)?.[1];
      if (UUID.test(feed)) {
        const params = new URLSearchParams({ limit: '48', offset: String(offset), includeExternalUrl: '0', 'order[chapter]': order === 'desc' ? 'desc' : 'asc' });
        if (language !== 'all') params.set('translatedLanguage[]', language);
        for (const rating of ratings) params.append('contentRating[]', rating);
        params.append('includes[]', 'scanlation_group');
        const { data = [], total = 0 } = await getDex('/manga/' + feed + '/feed', params);
        return reply({ items: data.filter(item => item.attributes.pages && !item.attributes.externalUrl)
          .map(chapterInfo).filter(chapter => !chapter.groups.some(group => blockedGroups.has(group.id))),
          next: offset + data.length < Math.min(total, 10000) ? offset + data.length : null }, 180);
      }
      const chapterId = url.pathname.match(/^\/api\/pages\/([a-f0-9-]+)$/i)?.[1];
      if (UUID.test(chapterId)) {
        const chapter = await chapterPages(chapterId, blockedGroups);
        return chapter?.regular.length ? reply(chapter) : reply({ error: 'Pages are unavailable.' }, 0, 404);
      }
      return reply({ error: 'Not found.' }, 0, 404);
    } catch (error) {
      console.warn('Manga source unavailable:', error.message);
      return reply({ error: 'The source did not respond. Please try again.' }, 0, 502);
    }
  },
};
