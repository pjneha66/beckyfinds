import { instagramCaption } from '../instagram-caption.mjs';
import JSON5 from 'json5'
import { parseHTML } from 'linkedom'

const origin = 'https://sacnic.com'
const pages = {
  '/': 'Global box office', '/india-box-office': 'India', '/us-box-office': 'United States',
  '/uk-box-office': 'United Kingdom', '/box-office-records': 'Records',
  '/advance-booking': 'Advance booking', '/weekend-box-office': 'Weekend box office',
  '/movie/bollywood-box-office-2026': 'Bollywood 2026', '/articles': 'Articles', '/analysis': 'Analysis'
}
const markets = { '/india-box-office': 'IN', '/us-box-office': 'US', '/uk-box-office': 'GB' }
const storyPath = path => /^\/(?:article|analysis)\/[a-z0-9-]+$/.test(path)
const allowedPage = path => storyPath(path) || Object.hasOwn(pages, path) || /^\/(?:movie|records|highest-grossing|day)\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/.test(path)
const items = (root, selector) => [...root.querySelectorAll(selector)]
const clean = value => (value || '').replace(/\s+/g, ' ').trim()
const label = node => clean(node?.textContent)
const text = (root, selector) => label(root.querySelector(selector))
const local = value => typeof value === 'string' && /^\/[a-z0-9/_-]+$/.test(value) ? value : ''
function posterUrl(value) {
  if (!value) return null
  try {
    const url = new URL(value, origin)
    if (url.username || url.password) return null
    const imagePath = url.origin === origin ? /^\/images\// : url.origin === 'https://image.tmdb.org' ? /^\/t\/p\// : null
    return imagePath?.test(url.pathname) && /\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname) ? url : null
  } catch {
    return null
  }
}
const media = value => {
  const url = posterUrl(value)
  return url ? '/api/poster?src=' + encodeURIComponent(url.href) : ''
}

async function servePoster(request, url, ctx) {
  const image = posterUrl(url.searchParams.get('src'))
  if (!image) return new Response(null, { status: 404 })
  const head = request.method === 'HEAD'
  const key = new Request(url.origin + '/api/poster?src=' + encodeURIComponent(image.href))
  const cache = globalThis.caches?.default
  const saved = await cache?.match(key)
  if (saved) return head ? new Response(null, { headers: saved.headers }) : saved

  const candidates = [image.href]
  if (image.origin === origin && image.pathname.startsWith('/images/thumbs/')) {
    candidates.push(origin + image.pathname.replace('/images/thumbs/', '/images/'))
  }
  const attempts = []
  for (const candidate of candidates) {
    try {
      const upstream = await fetch(candidate, { redirect: 'manual', headers: { Accept: 'image/avif,image/webp,image/*,*/*;q=0.8' }, signal: AbortSignal.timeout(8000) })
      const type = upstream.headers.get('Content-Type')?.split(';')[0]
      attempts.push(upstream.status + (type ? ' ' + type : ''))
      if (!upstream.ok || !/^image\/(?:jpeg|png|webp|avif|gif)$/i.test(type || '')) continue
      const response = new Response(upstream.body, { headers: {
        'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff'
      } })
      if (cache && ctx) ctx.waitUntil(cache.put(key, response.clone()).catch(console.error))
      return head ? new Response(null, { headers: response.headers }) : response
    } catch (error) {
      attempts.push(error.name)
      console.error(error)
    }
  }
  return new Response(null, { status: 404, headers: { 'X-Poster-Source-Status': attempts.join(', ') } })
}
const filmPoster = path => /^\/movie\/[a-z0-9-]+$/.test(path) ? media('/images/thumbs/' + path.split('/').pop() + '.jpg') : ''
const movie = entry => ({
  title: entry.t, path: local(entry.u),
  poster: filmPoster(entry.u),
  period: entry.wg, total: entry.tg, day: entry.ch, change: entry.dc, language: entry.lang
})
const release = entry => ({
  title: entry.t, date: entry.date, path: entry.slug ? local('/movie/' + entry.slug) : '',
  poster: media(entry.poster) || filmPoster(entry.slug ? '/movie/' + entry.slug : '')
})
const link = node => ({ title: label(node), path: local(node.getAttribute('href')) })
const article = entry => ({
  title: entry.title, date: entry.date,
  path: local('/article/' + entry.slug),
  films: (entry.related_films || []).map(slug => local('/movie/' + slug)).filter(Boolean),
  poster: filmPoster('/movie/' + (entry.related_films?.[0] || ''))
})

async function source(path, type = 'text') {
  const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(12000) })
  if (!response.ok) throw new Error('Source returned ' + response.status)
  return response[type]()
}

function literal(script, name) {
  const value = new RegExp('^const ' + name + ' = (\\{[\\s\\S]*?^\\s*[\\]\\}]*\\});', 'm').exec(script)?.[1]
  if (!value) throw new Error('Missing data block ' + name)
  return JSON5.parse(value)
}

function chart(data, key) {
  const entry = data[key]
  return { key, date: entry.wk, rows: entry.data.map(movie) }
}

function readPage(html, path) {
  const { document } = parseHTML(html)
  const root = document.querySelector('main') || document.querySelector('h1')?.parentElement?.parentElement || document.body
  const title = text(root, 'h1') || text(document, 'h1') || pages[path] || text(document, 'title').split('|')[0].trim()
  const tables = []
  let heading = ''
  for (const node of items(root, 'h2,h3,.adv-tab,table')) {
    if (node.localName !== 'table') {
      heading = label(node)
      continue
    }
    const rows = []
    let headers = null
    const directRows = items(node, 'tr').filter(row => row.closest('table') === node)
    for (const row of directRows) {
      if (row.matches('.day-detail-row')) {
        const previous = rows.at(-1)?.[0]
        if (previous) previous.details = items(row, '.dd-stats > div').map(stat => ({
          title: text(stat, '.dd-stat-label'), total: text(stat, '.dd-stat-val')
        })).filter(stat => stat.title && stat.total)
        continue
      }
      const cells = [...row.children].filter(cell => cell.matches('th,td')).map(cell => {
        const anchor = cell.querySelector('a[href]')
        const path = anchor ? local(anchor.getAttribute('href')) : ''
        const film = path.startsWith('/movie/')
        const copy = cell.cloneNode(true)
        items(copy, '.day-toggle-icon,.day-details-btn,.week-toggle-icon').forEach(node => node.remove())
        const value = film ? label(anchor) : label(copy).replace(/\s*▾\s*$/, '')
        const span = Number(cell.getAttribute('colspan')) || 1
        return {
          ...(span > 1 && { span }),
          text: value === 'detail' ? '' : value, path,
          ...(film && {
            poster: media(cell.querySelector('img')?.getAttribute('src')) || filmPoster(path),
            fallback: filmPoster(path), note: text(cell, '.rec-year,.cr-role')
          })
        }
      })
      if (!cells.length) continue
      if (!headers && !rows.length && [...row.children].every(cell => cell.localName === 'th')) headers = cells
      else rows.push(cells)
    }
    if (rows.length) tables.push({ title: node.querySelector('caption')?.textContent.trim() ||
      node.closest('.adv-panel')?.getAttribute('data-k') ||
      (path === '/weekend-box-office' ? ['India · Weekend net', 'United States · Weekend gross'][tables.length] : heading), headers, rows })
  }
  const groups = items(root, '.hub-card').map(node => ({
    title: text(node, 'h2'),
    rows: items(node, 'a[href]').map(anchor => ({ ...link(anchor), title: clean(anchor.firstChild?.textContent) }))
  }))
  const comparisons = [...new Map(items(document, 'a[href^="/analysis/"]').map(link)
    .filter(row => row.title && row.path).map(row => [row.path, row])).values()]
    .map(row => ({ title: row.title, path: row.path }))
  const trending = items(root, '.tr-card').map(node => ({
    title: text(node, '.tr-name') || text(node, '.tr-title'),
    detail: [text(node, '.tr-meta'), text(node, '.tr-fig'), text(node, '.tr-sofar')].filter(Boolean).join(' · '), path: local(node.getAttribute('href')), poster: media(node.querySelector('img')?.getAttribute('src'))
  }))
  const records = items(root, '.rec-row').map(node => ({
    title: text(node, '.rec-title'), total: text(node, '.rec-net'), path: local(node.getAttribute('href')), poster: media(node.querySelector('img')?.getAttribute('src'))
  }))
  const latest = items(root, 'a[href^="/day/"]').slice(0, 15).map(link)
  const summary = [text(root, '.movie-hero-meta'), text(root, '.verdict-badge')].filter(Boolean).join(' · ')
  const poster = media(document.querySelector('#sidebarPoster, .movie-hero-info img, img.movie-hero-poster, .movie-hero img')?.getAttribute('src')) || filmPoster(path)
  const sourceUrl = origin + path
  if (storyPath(path)) {
    const body = root.querySelector('.article-body') || root
    const relatedFilms = [...new Set(items(root, 'a[href^="/movie/"]').map(anchor => local(anchor.getAttribute('href'))))].filter(Boolean)
    const posterNode = body.querySelector('#article-poster, img.article-img, img')
    const storyPoster = media(posterNode?.getAttribute('src')) || filmPoster(relatedFilms[0])
    const stats = items(body, '.stat-row').map(row => ({
      title: text(row, '.stat-label'), total: text(row, '.stat-value')
    })).filter(row => row.title && row.total)
    const lead = text(body, 'p')
    const figures = [...new Set(lead.match(/(?:₹|£|\$)\s*\d[\d,.]*(?:\s*(?:Cr|L|M|B)\b)?|[+-]?\d+(?:\.\d+)?%/gi) || [])].slice(0, 8)
    const date = root.querySelector('time')?.getAttribute('datetime') ||
      document.querySelector('meta[property="article:published_time"]')?.getAttribute('content')?.slice(0, 10)
    return { title, tables, source: sourceUrl, story: { date, poster: storyPoster, posterFallback: filmPoster(relatedFilms[0]),
      stats, figures, related: relatedFilms.slice(0, 4).map(path => ({
        path, title: path.split('/').pop().replace(/-box-office(?:-collection)?$/, '').replace(/-/g, ' ')
      })) } }
  }
  return { title, tables, groups, comparisons, trending, records, latest, summary, poster, source: sourceUrl }
}

async function dataFor(path) {
  if (path === '/articles') {
    const entries = await source('/data/articles.json', 'json')
    return { title: pages[path], articles: entries.map(article), source: origin + path }
  }
  if (path === '/' || markets[path]) {
    const [script, html, feed, stories] = await Promise.all([
      source('/script.js'), path === '/' ? source('/') : null,
      source('/data/upcoming.json', 'json').catch(() => ({})),
      source('/data/articles.json', 'json').catch(() => [])
    ])
    const charts = literal(script, 'BOX_OFFICE')
    const upcoming = literal(script, 'UPCOMING')
    const keys = path === '/' ? ['IN', 'US', 'GB'] : [markets[path]]
    const releases = Object.fromEntries(keys.map(key => {
      const films = new Map((upcoming[key] || []).map(entry => [entry.t.toLowerCase(), entry]))
      for (const entry of feed[key] || []) {
        const title = entry.t.toLowerCase()
        const previous = films.get(title)
        films.set(title, { ...previous, ...entry, slug: entry.slug || previous?.slug })
      }
      return [key, [...films.values()].map(release)]
    }))
    const filmPaths = new Set(keys.flatMap(key => charts[key].data.map(entry => entry.u)))
    const articles = stories.filter(entry => path === '/' || entry.related_films?.some(slug => filmPaths.has('/movie/' + slug))).slice(0, 30).map(article)
    return { ...(html ? readPage(html, path) : {}), title: pages[path], charts: keys.map(key => chart(charts, key)), releases, articles, source: origin + path }
  }
  return readPage(await source(path), path)
}

function ttl(env) {
  return Math.max(1, Number(env.REFRESH_SECONDS) || 3600)
}

async function loadSnapshot(path) {
  if (path === '/search') {
    return { entries: (await source('/data/search.json', 'json')).map(entry => ({
      title: entry.t, path: local(entry.u), detail: entry.s, cast: entry.c || []
    })) }
  }
  return dataFor(path)
}

export class Snapshot {
  constructor(state, env) {
    this.storage = state.storage
    this.env = env
  }

  refresh(path) {
    if (!this.pending) {
      this.pending = (async () => {
        const payload = { ...await loadSnapshot(path), checkedAt: new Date().toISOString(), schema: 4 }
        await this.storage.put('snapshot', payload)
        return payload
      })().finally(() => { this.pending = undefined })
    }
    return this.pending
  }

  async fetch(request) {
    const path = new URL(request.url).searchParams.get('path')
    const previous = await this.storage.get('snapshot')
    const maxAge = ttl(this.env) * 1000
    const age = Date.now() - Date.parse(previous?.checkedAt)
    if (path === '/search' || Object.hasOwn(pages, path)) {
      if (await this.storage.getAlarm() == null) {
        await this.storage.put('scheduledPath', path)
        await this.storage.setAlarm(Date.now() + (previous && age < maxAge ? maxAge - age : maxAge))
      }
    }
    if (previous?.schema === 4 && age < maxAge) return json(previous)
    try {
      return json(await this.refresh(path))
    } catch (error) {
      console.error(error)
      if (previous) return json({ ...previous, stale: true })
      return json({ error: 'The box office data source is temporarily unavailable.' }, 502)
    }
  }

  async alarm() {
    const path = await this.storage.get('scheduledPath')
    if (!path) return
    let seconds = ttl(this.env)
    try {
      await this.refresh(path)
    } catch (error) {
      console.error(error)
      seconds = Math.min(seconds, 300)
    }
    await this.storage.setAlarm(Date.now() + seconds * 1000)
  }
}

async function snapshot(env, path) {
  const url = new URL('https://snapshot.internal/')
  url.searchParams.set('path', path)
  const response = await env.SNAPSHOTS.getByName(path).fetch(new Request(url))
  if (!response.ok) throw new Error('Snapshot returned ' + response.status + ' for ' + path)
  return response.json()
}

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname === '/api/instagram-caption') return instagramCaption(request, env.AI, true);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (url.pathname === '/api/poster' && ['GET', 'HEAD'].includes(request.method)) return servePoster(request, url, ctx)
    if (request.method !== 'GET') return json({ error: 'Method unavailable' }, 405)

    const path = url.searchParams.get('path') || '/'
    try {
      if (url.pathname === '/api/search') {
        const query = clean(url.searchParams.get('q')).toLowerCase().slice(0, 100)
        if (!query) return json({ results: [] })
        const index = await snapshot(env, '/search')
        return json({ results: index.entries.filter(entry => entry.path && [entry.title, entry.detail, ...entry.cast].some(value => value?.toLowerCase().includes(query))).slice(0, 25), stale: index.stale })
      }
      if (url.pathname !== '/api/box-office' || !allowedPage(path)) return json({ error: 'Page unavailable' }, 404)
      return json({ ...await snapshot(env, path), refreshSeconds: ttl(env) })
    } catch (error) {
      console.error(error)
      return json({ error: 'The box office data source is temporarily unavailable.' }, 502)
    }
  }
}
