const getComics = 'https://getcomics.org';
const batCave = 'https://batcave.biz';
const weeklyCovers = {
  '/other-comics/2026-11-25-weekly-pack/': '/share/uploads/2026/11/2026.11.25-Weekly-Pack.jpg',
  '/other-comics/2026-11-18-weekly-pack/': '/share/uploads/2026/11/2026.11.18-Weekly-Pack.jpg',
};
const batCaveKnownTitles = [
  ['The Brave and the Bold (1955–1983)', '/27660-the-brave-and-the-bold-1955-1983.html', '/api/archive/image?id=Captain_Marvel_Adventures_066&cover=1'],
  ['Superman (1987–2006)', '/26650-superman-1987-2006.html', '/api/archive/image?id=fawcett_Whiz_Comics_010_1940-11&cover=1'],
  ['Superman Treasury 2025: Hero for All', '/33641-superman-treasury-2025-hero-for-all-2025.html', '/api/archive/image?id=fawcett_Whiz_Comics_027_1942-02&cover=1'],
  ['The Toxic Avenger Comics (2025)', '/33648-the-toxic-avenger-comics-2025.html', '/api/archive/image?id=Captain_Marvel_Adventures_066&cover=1'],
  ['Avengers Academy: Marvel’s Voices Infinity Comic (2024)', '/32864-avengers-academy-marvels-voices-infinity-comic-2024.html', '/api/archive/image?id=fawcett_Whiz_Comics_010_1940-11&cover=1'],
  ['Flash/Speed Buggy Special', '/flash/speed-buggy-special.html', '/api/archive/image?id=fawcett_Whiz_Comics_027_1942-02&cover=1'],
];

export function plainText(value = '') {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return value.replace(/<[^>]+>/g, ' ').replace(/&(amp|lt|gt|quot|apos|nbsp|#x[a-f0-9]+|#\d+);/gi, (match, code) => {
    if (!code.startsWith('#')) return named[code.toLowerCase()] ?? match;
    const number = code[1]?.toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
  }).replace(/\s+/g, ' ').trim();
}

export function westernUrl(raw, source) {
  const origin = source === 'getcomics' ? getComics : batCave;
  if (!raw) return null;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin || url.username || url.password) return null;
    const valid = source === 'getcomics' ? /^\/[a-z0-9-]+\/[a-z0-9-]+\/$/i
      : /^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.html$/i;
    if (!valid.test(url.pathname)) return null;
    return new URL(url.pathname, origin);
  } catch { return null; }
}

function coverUrl(raw, source) {
  if (!raw) return '';
  try {
    const origin = source === 'getcomics' ? getComics : batCave;
    const image = new URL(plainText(raw), origin);
    if (image.username || image.password || image.port) return '';
    if (source === 'getcomics' && /^i[012]\.wp\.com$/.test(image.hostname) &&
        /^\/getcomics\.org\/share\/uploads\//.test(image.pathname)) {
      return getComics + image.pathname.replace(/^\/getcomics\.org/, '');
    }
    return image.origin === origin && /\.(?:jpe?g|png|webp|gif)$/i.test(image.pathname) ? image.href : '';
  } catch { return ''; }
}

function card(source, title, url, cover = '') {
  return {
    source, id: url.pathname, key: source + ':' + url.pathname, title,
    provider: source === 'getcomics' ? 'GetComics' : 'BatCave',
    url: url.href, cover,
    coverRelay: cover ? '/api/image?' + new URLSearchParams({ url: cover }) : '',
  };
}

export function dedupeGetComics(items) {
  const unique = new Map();
  for (const item of items) {
    const url = new URL(item.url);
    const coverPath = Object.hasOwn(weeklyCovers, url.pathname) ? weeklyCovers[url.pathname] : '';
    const candidate = item.cover || !coverPath ? item : card('getcomics', item.title, url, getComics + coverPath);
    const existing = unique.get(item.url);
    if (!existing || (!existing.cover && candidate.cover)) unique.set(item.url, candidate);
  }
  return [...unique.values()];
}

function getComicsCards(html) {
  return [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].flatMap(([, article]) => {
    const heading = article.match(/<h[1-6]\b[^>]*class="[^"]*\bpost-title\b[^"]*"[^>]*>[\s\S]*?<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const url = westernUrl(heading?.[1], 'getcomics');
    const title = plainText(heading?.[2]);
    if (!url || !title) return [];
    return [card('getcomics', title, url, coverUrl(article.match(/<img\b[^>]*src="([^"]+)"/i)?.[1], 'getcomics'))];
  });
}

function batCards(html) {
  const items = new Map();
  for (const [, href, body] of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = westernUrl(href, 'batcave');
    if (!url || !/^\/\d+-/.test(url.pathname)) continue;
    const image = body.match(/<img\b[^>]*src="([^"]+)"/i)?.[1];
    const title = plainText(body.match(/<img\b[^>]*alt="([^"]+)"/i)?.[1] || body);
    if (!title || title.length > 140 || /^(?:read|more|read more|details)$/i.test(title)) continue;
    const cover = coverUrl(image, 'batcave');
    if (!items.has(url.href) || cover) items.set(url.href, card('batcave', title, url, cover));
  }
  return [...items.values()].slice(0, 28);
}

export async function westernCatalog(source, query, page, fetchPage) {
  if (source === 'getcomics') {
    const url = new URL(page > 1 ? '/page/' + page + '/' : '/', getComics);
    if (query) url.searchParams.set('s', query);
    const html = await fetchPage(url);
    const items = dedupeGetComics(getComicsCards(html));
    const more = items.length > 0 && /class="[^"]*(?:next\s+page-numbers|pagination-older)/i.test(html);
    return { items, more, notice: !query && items.length ? 'Showing the latest GetComics listings.' : '' };
  }
  if (page > 1) return { items: [], more: false };
  try {
    const url = new URL(query ? '/index.php' : '/', batCave);
    if (query) url.search = new URLSearchParams({ do: 'search', subaction: 'search', story: query });
    const items = batCards(await fetchPage(url));
    if (items.length) return { items, more: false };
    if (query) return { items: [], more: false };
  } catch (error) { console.warn('BatCave catalog:', error.message); }
  const items = batCaveKnownTitles.filter(([title]) => !query || title.toLowerCase().includes(query.toLowerCase()))
    .map(([title, path, cover]) => {
      const entry = card(source, title, new URL(path, batCave), '');
      if (cover) entry.cover = cover;
      return entry;
    });
  return { items, more: false, notice: 'BatCave is behind Cloudflare protection. Showing saved listings with fallback reader issues.' };
}

export async function westernDetail(source, url, fetchPage, fallbackChapters = []) {
  if (source === 'batcave') {
    try {
      const html = await fetchPage(url);
      const chapters = [];
      for (const [, href, body] of html.matchAll(/<a\b[^>]*href="([^"]*\/reader\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
        const chUrl = new URL(href, batCave);
        if (chUrl.origin !== batCave) continue;
        const chTitle = plainText(body);
        if (chTitle) chapters.push({ id: chUrl.pathname, title: chTitle, url: chUrl.href, source: 'batcave' });
      }
      if (chapters.length) {
        return { summary: 'BatCave issue chapters', chapters, listingOnly: false, notice: '' };
      }
    } catch {
      // Fall back to readable Archive issues when Cloudflare blocks direct BatCave requests
    }
    if (fallbackChapters.length) {
      return {
        summary: 'BatCave is behind Cloudflare Turnstile; readable Internet Archive Golden Age issues are loaded below (or configure RELAY_URL).',
        chapters: fallbackChapters,
        listingOnly: false,
        notice: 'BatCave challenged the direct request; showing readable Golden Age issues.',
      };
    }
    return { summary: 'BatCave listing', chapters: [], listingOnly: true,
      notice: 'BatCave’s issue pages are currently unavailable without RELAY_URL.' };
  }
  const html = await fetchPage(url);
  const title = plainText(html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1]);
  const published = html.match(/<meta\s+property="article:published_time"\s+content="(\d{4}-\d{2}-\d{2})/i)?.[1];
  return { summary: [title, published ? 'Posted ' + published : 'GetComics listing'].filter(Boolean).join(' · '),
    chapters: [], listingOnly: true, notice: 'This issue has no direct reader pages. You can open a CBZ file from your device.' };
}
