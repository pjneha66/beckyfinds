const origin = 'https://temp-moctale-addon.onrender.com';
export const catalogId = /^(?:tt\d{7,12}|moctale:[a-z0-9][a-z0-9-]{0,160})$/;
const labels = [['Perfection', 'essential'], ['Go For It', 'worth'], ['Timepass', 'mixed'], ['Skip', 'pass']];

async function lookup(path) {
  const response = await fetch(origin + path, {
    signal: AbortSignal.timeout(25000),
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 300, '400-599': 0 } },
  });
  if (!response.ok) throw new Error('Catalog unavailable');
  return response.json();
}

function image(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

export function audienceCounts(description) {
  if (!/^Moctale Meter:/m.test(description)) return null;
  const counts = {};
  for (const [label, key] of labels) {
    const pattern = new RegExp('^.*?' + label + ':\\s*[\\d.]+%[^\\n]*?([\\d,]+)\\s*$', 'mi');
    const match = description.match(pattern);
    counts[key] = match ? Number(match[1].replaceAll(',', '')) : 0;
  }
  const expected = description.match(/^Moctale Meter:.*\(([\d,]+) votes?\)/m);
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return expected && total === Number(expected[1].replaceAll(',', '')) ? counts : null;
}

function title(meta, type) {
  if (!catalogId.test(meta.id) || typeof meta.name !== 'string' || !['movie', 'series'].includes(type)) return null;
  const text = typeof meta.description === 'string' ? meta.description : '';
  return {
    id: meta.id, type, title: meta.name, year: String(meta.releaseInfo || meta.year || ''),
    description: text.split(/\n\s*\n(?:Moctale Meter:|Interest:|Vibe\b)|\bMore on Moctale:/)[0].trim(),
    genres: Array.isArray(meta.genres) ? meta.genres.filter(value => typeof value === 'string') : [],
    poster: image(meta.poster), background: image(meta.background),
    runtime: typeof meta.runtime === 'string' ? meta.runtime : '',
    audienceCounts: audienceCounts(text),
  };
}

export async function searchTitles(query) {
  const { metas } = await lookup('/catalog/movie/moctale_search.json?' + new URLSearchParams({ search: query }));
  return (metas ?? []).slice(0, 36).map(meta => title(meta, meta.type)).filter(Boolean);
}

export async function featuredShelves() {
  const [trending, television, cinema] = await Promise.all([
    '/catalog/movie/moctale_trending.json',
    '/catalog/series/moctale_series.json',
    '/catalog/movie/moctale_perfection.json',
  ].map(async path => {
    const { metas } = await lookup(path);
    return (metas ?? []).slice(0, 12).map(meta => title(meta, meta.type)).filter(Boolean);
  }));
  if (!trending.length || !television.length || !cinema.length) throw new Error('Catalog incomplete');
  return { trending, television, cinema };
}

export async function titleDetails(type, id) {
  const encoded = encodeURIComponent(id);
  const { meta } = await lookup('/meta/' + type + '/' + encoded + '.json');
  const item = meta && title(meta, type);
  if (!item) return null;
  if (!item.audienceCounts) {
    try {
      const { streams } = await lookup('/stream/' + type + '/' + encoded + '.json');
      const meter = streams?.find(stream => /^Moctale (?:Series )?Meter$/.test(stream.name));
      item.audienceCounts = meter ? audienceCounts(meter.description || '') : null;
    } catch {
      // Keep metadata available if the verdict breakdown is temporarily unavailable.
    }
  }
  return item;
}
