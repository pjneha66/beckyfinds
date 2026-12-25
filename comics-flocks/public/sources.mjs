export const getComics = 'https://getcomics.org';
export const batCave = 'https://batcave.biz';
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

export function coverUrl(raw, source) {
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

export function card(source, title, url, cover = '') {
  return {
    source, id: url.pathname, key: source + ':' + url.pathname, title,
    provider: source === 'getcomics' ? 'GetComics' : 'BatCave',
    url: url.href, cover,
    coverRelay: cover ? '/api/image?' + new URLSearchParams({ url: cover }) : '',
  };
}

export function batCards(html) {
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

const readerPath = /^\/reader\/[a-z0-9_-]+(?:\/[a-z0-9._-]+)*\/?$/i;

export function readerImages(html, origin, prefix) {
  const pages = new Set();
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const raw = tag.match(/\b(?:data-src|data-original|data-lazy-src)=["']([^"']+)/i)?.[1] ||
      tag.match(/\ssrc=["']([^"']+)/i)?.[1];
    if (!raw) continue;
    try {
      const url = new URL(plainText(raw), origin);
      if (url.origin !== origin || url.username || url.password || !url.pathname.startsWith(prefix) ||
          /\/(?:cover|thumbs?)\//i.test(url.pathname) || !/\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname)) continue;
      pages.add('/api/image?' + new URLSearchParams({ url: url.href }));
    } catch { continue; }
  }
  return pages.size ? { regular: [...pages], saver: [] } : null;
}

export async function batPages(id, fetchPage) {
  if (!readerPath.test(id) || id.includes('..')) return null;
  return readerImages(await fetchPage(new URL(id, batCave)), batCave, '/uploads/');
}

export async function batDetail(url, fetchPage) {
  const source = 'batcave';
  const html = await fetchPage(url).catch(() => '');
  const chapters = new Map();
  for (const [, href, body] of html.matchAll(/<a\b[^>]*href=["']([^"']*\/reader\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const link = new URL(href, batCave);
    if (link.origin !== batCave || !readerPath.test(link.pathname)) continue;
    const title = plainText(body) || 'Read issue';
    chapters.set(link.pathname, { id: link.pathname, title, url: link.href, source });
  }
  return { chapters: [...chapters.values()], listingOnly: !chapters.size,
    notice: chapters.size ? '' : 'BatCave could not provide chapters for this title.' };
}

export async function browserHtml(url, signal) {
  const target = new URL(url);
  if (![batCave, 'https://readcomicsonline.ru'].includes(target.origin)) throw new Error('Invalid source');
  const timeout = AbortSignal.timeout(5000);
  const response = await fetch(target, {
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw new Error('Source unavailable');
  return response.text();
}

export async function readComicsPages(id, fetchPage) {
  if (!/^[a-z0-9-]+\/[a-z0-9_-][a-z0-9._-]*$/i.test(id || '')) return null;
  return readerImages(await fetchPage('https://readcomicsonline.ru/comic/' + id), 'https://cdn.readcomicsonline.ru', '/uploads/manga/' + id.split('/')[0] + '/');
}
