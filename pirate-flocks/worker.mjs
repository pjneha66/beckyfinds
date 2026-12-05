const refreshAfter = 6 * 60 * 60 * 1000;
const retainFor = 2 * 24 * 60 * 60;
const root = 'https://rentry.org/megathread';
const sports = 'https://fmhy.net/video';
const entities = {amp:'&', apos:"'", quot:'"', lt:'<', gt:'>', nbsp:' ', ndash:'–', mdash:'—'};

function decode(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, key) => {
    if (!key.startsWith('#')) return entities[key.toLowerCase()] ?? entity;
    const point = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1));
    return point <= 0x10ffff ? String.fromCodePoint(point) : entity;
  });
}

function plain(html) {
  return decode(html.replace(/<[^>]*>/g,'')).replace(/[\s\u200b]+/g,' ').trim();
}

function sectionName(html) {
  return plain(html).replace(/^[\p{Extended_Pictographic}\p{Variation_Selector}\s➜]+/u,'') || 'Directory';
}

function collectLinks(html, source, headingLevels) {
  const items = [];
  const seen = new Set();
  let group = 'Directory';
  let previous = '';
  const alternate = /^(?:alt\s*\d*|mirror\s*\d*|website|link|download)$/i;
  function add(attributes, body, context = '') {
    const href = attributes.match(/\bhref="([^"]+)"/i)?.[1];
    let name = plain(body);
    if (!href || href.startsWith('#') || !name) return;
    let url;
    try { url = new URL(decode(href),source); } catch { return; }
    if (!['http:','https:','magnet:'].includes(url.protocol)) return;
    if (alternate.test(name) && (context || previous)) name = (context || previous) + ' · ' + name;
    else previous = name;
    const key = group + '\n' + url.href;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({name,url:url.href,group});
  }
  for (const match of html.matchAll(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>|<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    if (!match[1]) {
      add(match[3],match[4]);
      continue;
    }
    if (headingLevels.includes(Number(match[1]))) {
      group = sectionName(match[2]);
      previous = '';
    }
    const links = [...match[2].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
    const context = links.map(link => plain(link[2])).find(name => name && !alternate.test(name)) ?? '';
    for (const link of links) add(link[1],link[2],context);
  }
  return items;
}

function collectUnsafe(html) {
  let group = 'Directory';
  const items = [];
  for (const match of html.matchAll(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>|<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    if (match[1]) {
      group = sectionName(match[1]);
      continue;
    }
    const cells = [...match[2].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(cell => plain(cell[1]));
    if (cells[0] && cells[1]) items.push({name:cells[0],note:cells[1],group});
  }
  return items;
}

export function collectTab(id, html, source) {
  if (id === 'sports') {
    const start = html.search(/<h2\b[^>]*\bid="live-tv-sports"/i);
    if (start < 0) return [];
    const next = html.slice(start + 4).search(/<h2\b/i);
    return collectLinks(html.slice(start,next < 0 ? undefined : start + 4 + next),source,[3]);
  }
  let article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1];
  if (!article) return [];
  if (id === 'unsafe-sites') return collectUnsafe(article);
  if (id === 'main') article = article.split('<h1 id="table-of-contents"',1)[0];
  if (id === 'other') article = article.split('<h1 id="other-treasures"')[1]?.split('<h2 id="return-to-',1)[0] ?? '';
  return collectLinks(article,source,id === 'main' ? [2,3] : [2]);
}

async function loadSource(url) {
  const response = await fetch(url,{signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw Error('Directory source unavailable');
  const html = await response.text();
  if (html.length > 3_000_000) throw Error('Directory source too large');
  return html;
}

async function refreshDirectory(seed, previous, cache, key) {
  const sources = new Map();
  let checked = 0;
  const tabs = await Promise.all(seed.tabs.map(async tab => {
    const prior = previous.tabs.find(item => item.id === tab.id) ?? tab;
    const source = ['main','other'].includes(tab.id) ? root : tab.id === 'sports' ? sports : root + '-' + tab.id;
    try {
      if (!sources.has(source)) sources.set(source,loadSource(source));
      const items = collectTab(tab.id,await sources.get(source),tab.source);
      // A challenge page or incomplete response must not replace a populated category.
      if (items.length < Math.max(1,Math.ceil(tab.items.length / 4))) return prior;
      checked++;
      return {...tab,items};
    } catch {
      return prior;
    }
  }));
  if (!checked) return;
  const now = new Date().toISOString();
  const snapshot = {updated:now.slice(0,10),checkedAt:now,tabs};
  await cache.put(key,Response.json(snapshot,{headers:{'Cache-Control':'max-age=' + retainFor}}));
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/directory') return env.ASSETS.fetch(request);
    if (request.method !== 'GET') return new Response(null,{status:405,headers:{Allow:'GET'}});
    const seedResponse = await env.ASSETS.fetch(new Request(url.origin + '/directory.json'));
    if (!seedResponse.ok) return new Response('Directory unavailable',{status:503});
    const seed = await seedResponse.json();
    const cache = caches.default;
    const key = new Request(url.origin + '/api/directory-snapshot-v1');
    const cached = await cache.match(key);
    const previous = cached ? await cached.json() : seed;
    if (!previous.checkedAt || Date.now() - Date.parse(previous.checkedAt) >= refreshAfter) {
      ctx.waitUntil(refreshDirectory(seed,previous,cache,key).catch(() => {}));
    }
    return Response.json(previous,{headers:{'Cache-Control':'public, max-age=120'}});
  }
};
