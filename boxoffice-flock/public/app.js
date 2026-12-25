import { articlePostData, createPost } from './post.js?v=13'

const content = document.querySelector('#content')
const status = document.querySelector('#status')
const title = document.querySelector('#title')
const path = location.pathname.replace(/\/$/, '') || '/'
const names = { IN: 'India', US: 'United States', GB: 'United Kingdom' }
const routes = { IN: '/india-box-office', US: '/us-box-office', GB: '/uk-box-office' }
const search = document.querySelector('#search')
const results = document.querySelector('#results')
const theme = document.querySelector('#theme')
let tab = 'Chart'
let current
let refreshTimer

function element(tag, text, className) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (className) node.className = className
  return node
}

function link(text, href) {
  const node = element(href ? 'a' : 'span', text)
  if (href) node.href = href
  return node
}

function image(src, className, fallback) {
  const node = element('img', null, className)
  node.src = src
  node.alt = ''
  node.loading = 'lazy'
  node.addEventListener('error', () => {
    if (fallback && node.getAttribute('src') !== fallback) node.src = fallback
    else node.remove()
  })
  return node
}

function section(title, body, more) {
  const node = element('section', null, 'section')
  const head = element('div', null, 'section-head')
  head.append(element('h2', title))
  if (more) head.append(link('Full chart', more))
  node.append(head, body)
  return node
}

function table(headers, rows, stacked = false) {
  const wrap = element('div', null, 'surface scroll')
  const grid = element('table')
  if (stacked) {
    wrap.classList.add('stacked-table')
    grid.setAttribute('role', 'table')
  }
  if (headers?.length) {
    const thead = grid.createTHead()
    const head = thead.insertRow()
    if (stacked) {
      thead.setAttribute('role', 'rowgroup')
      head.setAttribute('role', 'row')
    }
    for (const label of headers) {
      const cell = element('th', label)
      cell.scope = 'col'
      if (stacked) cell.setAttribute('role', 'columnheader')
      head.append(cell)
    }
  }
  const body = grid.createTBody()
  if (stacked) body.setAttribute('role', 'rowgroup')
  for (const row of rows) {
    const tr = body.insertRow()
    if (stacked) tr.setAttribute('role', 'row')
    let index = 0
    for (const value of row) {
      const cell = tr.insertCell()
      const span = Number(value?.dataset?.colspan) || 1
      if (span > 1) cell.colSpan = span
      if (stacked) {
        cell.setAttribute('role', 'cell')
        if (headers[index]) cell.dataset.label = headers[index]
        if (headers[index] === 'Film' || headers[index] === 'Day') cell.classList.add('row-title')
        if (value === '') cell.classList.add('empty-cell')
      }
      if (value instanceof Node) cell.append(value)
      else cell.textContent = value ?? '—'
      index += span
    }
  }
  wrap.append(grid)
  return wrap
}

function list(rows, limit = rows.length) {
  const node = element('ul', null, 'surface list')
  for (const row of rows.slice(0, limit)) {
    const item = element('li')
    const caption = link(row.title || row.detail, row.path || row.url)
    if (row.poster) {
      caption.className = 'list-film'
      caption.prepend(image(row.poster))
    }
    item.append(caption)
    const detail = row.total || row.date || (row.title && row.detail)
    if (detail) item.append(element('small', detail))
    node.append(item)
  }
  return node
}

function drawCharts(charts, dashboard) {
  const node = element('div', null, dashboard ? 'charts' : '')
  for (const chart of charts) {
    const rows = chart.rows.slice(0, dashboard ? 10 : undefined).map((row, index) => {
      const film = element('div', null, 'film')
      if (row.poster) film.append(image(row.poster))
      const name = element('div')
      name.append(link(row.title, row.path))
      if (row.path?.startsWith('/movie/')) {
        const post = link('Create post', row.path + '#create-post')
        post.className = 'post-link'
        name.append(post)
      }
      if (!dashboard && row.day) name.append(element('small', [row.day, row.change].filter(Boolean).join(' · '), 'mobile-run'))
      film.append(name)
      const cells = [index + 1, film, element('span', row.period || '—', 'num'), row.total]
      if (!dashboard) cells.push(row.day, row.change)
      return cells
    })
    const headers = ['Rank', 'Film', chart.key === 'GB' ? 'Weekend' : 'Latest day', chart.key === 'IN' ? 'India net' : 'Total gross']
    if (!dashboard) headers.push('Run', 'Change')
    const body = element('div')
    const grid = table(headers, rows)
    grid.classList.add('chart-table')
    if (!dashboard) grid.classList.add('market-table')
    body.append(element('p', chart.date, 'muted'), grid)
    node.append(section(names[chart.key], body, dashboard && routes[chart.key]))
  }
  return node
}

function storyCards(rows, limit = rows.length) {
  const grid = element('ul', null, 'story-grid')
  for (const row of rows.slice(0, limit)) {
    const item = element('li')
    const card = link(null, row.path)
    card.className = 'story-card'
    if (row.poster) card.append(image(row.poster, 'story-thumb'))
    const caption = element('div', null, 'story-caption')
    caption.append(element('strong', row.title), element('time', row.date))
    card.append(caption)
    item.append(card)
    grid.append(item)
  }
  return grid
}

function drawStory(data) {
  const { story } = data
  const article = element('article', null, 'story-report')
  const lead = element('div', null, 'story-lead')
  if (story.poster) lead.append(image(story.poster, 'story-poster', story.posterFallback))
  const details = element('div', null, 'story-details')
  if (story.date) details.append(element('time', story.date, 'muted'))

  const report = element('div', null, 'story-recap')
  if (story.stats.length) {
    report.append(section('Box office figures', list(story.stats)))
  } else if (story.figures.length) {
    const figures = element('ul', null, 'figures')
    for (const value of story.figures) figures.append(element('li', value))
    report.append(section('Figures cited in the report', figures))
  }
  details.append(report)
  lead.append(details)
  article.append(lead)
  if (story.related.length) article.append(section('Related films', list(story.related)))

  if (path.startsWith('/article/') && story.related.length) {
    const postSlot = element('div')
    lead.after(postSlot)
    addArticlePost(data, report, postSlot)
  }
  return article
}

async function addArticlePost(article, report, target) {
  const { story } = article
  const { path } = story.related[0]
  try {
    const response = await fetch('/api/box-office?path=' + encodeURIComponent(path))
    if (!response.ok) throw new Error('Film figures unavailable')
    const film = await response.json()
    const preset = articlePostData(article, film)
    const post = createPost({ ...film, poster: story.poster || film.poster }, element, preset.day ? preset : undefined)
    if (post) target.append(post)
    if (preset.day && preset.day.net !== 'Pending' && preset.day.total !== 'Pending') {
      const { day, data, worldwide } = preset
      const market = data.country ? ' in ' + data.country : ' domestically'
      const recap = day.label + ' (' + day.date + ') brought in ' + day.net + ' ' + data.domesticMetric + market +
        ', bringing the domestic ' + data.domesticMetric + ' total through that day to ' + day.total + '.' +
        (worldwide ? ' The reported worldwide gross reached ' + worldwide + '.' : '')
      report.prepend(element('p', recap, 'story-recap-text'))
    }
  } catch {
    // The article figures remain available if the film page cannot be fetched.
  }
}

function reportCell(cell) {
  if (!cell.path && !cell.details?.length && !cell.span) return cell.text
  const box = element('div', null, cell.poster ? 'report-film' : '')
  if (cell.span) box.dataset.colspan = cell.span
  if (cell.poster) box.append(image(cell.poster, null, cell.fallback))
  const copy = element('div')
  copy.append(link(cell.text, cell.path))
  if (cell.note) copy.append(element('small', cell.note, 'film-note'))
  if (cell.details?.length) {
    const details = element('details', null, 'day-details')
    const values = element('dl')
    for (const stat of cell.details) values.append(element('dt', stat.title), element('dd', stat.total))
    details.append(element('summary', 'Daily details'), values)
    copy.append(details)
  }
  box.append(copy)
  return box
}

function draw(data) {
  const dashboard = path === '/'
  const nodes = []
  if (data.story) nodes.push(drawStory(data))
  if (data.summary) nodes.push(element('p', data.summary, 'section muted'))
  if (data.poster) nodes.push(image(data.poster, 'poster'))
  if (path.startsWith('/movie/') || path.startsWith('/day/')) {
    const post = createPost(data, element)
    if (post) {
      post.id = 'create-post'
      post.open = location.hash === '#create-post'
      nodes.push(post)
    } else if (location.hash === '#create-post') {
      nodes.push(element('p', 'Daily figures are not available for this film yet.', 'section'))
    }
  }
  if (dashboard && data.charts?.length) {
    const leaders = element('nav', null, 'leaders')
    leaders.setAttribute('aria-label', 'Market leaders')
    for (const chart of data.charts) {
      const first = chart.rows[0]
      if (!first) continue
      const card = link('', first.path || routes[chart.key])
      if (first.poster) card.append(image(first.poster))
      const copy = element('div')
      copy.append(element('small', '#1 · ' + names[chart.key]), element('strong', first.title),
        element('span', first.total + ' total'))
      card.append(copy)
      leaders.append(card)
    }
    if (leaders.childElementCount) nodes.unshift(leaders)
  }
  if (data.charts) {
    if (!dashboard) {
      const controls = element('div', null, 'tabs')
      for (const option of ['Chart', 'Releases', 'Articles']) {
        const button = element('button', option)
        button.type = 'button'
        button.setAttribute('aria-pressed', String(option === tab))
        button.addEventListener('click', () => { tab = option; draw(data); content.querySelector('[aria-pressed=true]')?.focus() })
        controls.append(button)
      }
      nodes.push(controls)
    }
    if (tab === 'Chart') nodes.push(drawCharts(data.charts, dashboard))
    if (dashboard || tab === 'Releases') {
      const releases = element('div', null, 'columns')
      for (const [market, entries] of Object.entries(data.releases)) {
        if (entries.length) releases.append(section('Upcoming · ' + names[market], list(entries, dashboard ? 6 : entries.length)))
      }
      nodes.push(releases)
    }
    if (tab === 'Articles') {
      nodes.push(data.articles?.length ? storyCards(data.articles, 30) : link('Browse all articles', '/articles'))
    }
  }
  if (data.trending?.length) nodes.push(section('India · In progress', list(data.trending)))
  if (dashboard && data.latest?.length) nodes.push(section('Latest day-by-day reports', list(data.latest, 10)))
  if (data.records?.length) nodes.push(section('India · Highest net in 2026', list(data.records)))
  if (data.groups?.length) {
    const groups = element('div', null, 'columns')
    for (const group of data.groups) groups.append(section(group.title, list(group.rows)))
    nodes.push(groups)
  }
  for (const [index, entry] of (data.tables || []).entries()) {
    nodes.push(section(entry.title || (index === 0 ? 'Box office figures' : 'Additional figures'), table(entry.headers?.map(cell => cell.text), entry.rows.map(row => row.map(reportCell)), Boolean(entry.headers?.length >= 4))))
  }
  if (dashboard && data.articles?.length) nodes.push(section('Latest articles', storyCards(data.articles, 10)))
  if (data.articles?.length && !data.charts) {
    const filter = element('input')
    filter.type = 'search'
    filter.placeholder = 'Filter article headlines'
    filter.setAttribute('aria-label', 'Filter article headlines')
    const area = element('div')
    let shown = 40
    function update() {
      const matching = data.articles.filter(row => row.title.toLowerCase().includes(filter.value.trim().toLowerCase()))
      area.replaceChildren(matching.length ? storyCards(matching, shown) : element('p', 'No matching articles.'))
      if (matching.length > shown) {
        const more = element('button', 'Show more articles')
        more.addEventListener('click', () => { shown += 40; update() })
        area.append(more)
      }
    }
    filter.addEventListener('input', () => { shown = 40; update() })
    update()
    nodes.push(filter, area)
  }
  if ((dashboard || path === '/analysis') && data.comparisons?.length) {
    nodes.push(section('Box office comparisons', list(data.comparisons, dashboard ? 6 : data.comparisons.length)))
  }
  if (!nodes.length) nodes.push(link('View the original report', data.source))
  content.replaceChildren(...nodes)
  if (location.hash === '#create-post') document.getElementById('create-post')?.scrollIntoView()
}

async function load() {
  let delay = current?.refreshSeconds || 3600
  try {
    const response = await fetch('/api/box-office?path=' + encodeURIComponent(path))
    const data = await response.json()
    if (!response.ok) throw new Error(data.error)
    delay = data.stale ? Math.min(data.refreshSeconds, 300) : Math.max(1, data.refreshSeconds - (Date.now() - Date.parse(data.checkedAt)) / 1000)
    title.textContent = data.title
    document.title = data.title + ' | Boxoffice Flock'
    document.querySelector('#source').href = data.source
    status.textContent = (data.stale ? 'Source unavailable · Last checked ' : 'Source checked ') + new Date(data.checkedAt).toLocaleString()
    if (!current || current.checkedAt !== data.checkedAt) {
      current = data
      draw(data)
    }
  } catch (error) {
    status.textContent = error.message
    if (!current) {
      const retry = element('button', 'Try again')
      retry.addEventListener('click', load, { once: true })
      content.replaceChildren(retry)
    }
    delay = Math.min(delay, 60)
  } finally {
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(load, delay * 1000)
  }
}

let searchTimer
let searchRequest
search.addEventListener('input', () => {
  clearTimeout(searchTimer)
  searchRequest?.abort()
  const query = search.value.trim()
  results.hidden = true
  if (query.length < 2) return
  searchTimer = setTimeout(async () => {
    const request = new AbortController()
    searchRequest = request
    try {
      const response = await fetch('/api/search?q=' + encodeURIComponent(query), { signal: request.signal })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      results.replaceChildren(...data.results.map(row => {
        const node = link(row.title, row.path)
        node.append(element('small', row.detail))
        return node
      }))
      if (!data.results.length) results.append(element('p', 'No films found.'))
    } catch (error) {
      if (request.signal.aborted) return
      results.replaceChildren(element('p', 'Search is temporarily unavailable.'))
    }
    results.hidden = false
  }, 250)
})
document.addEventListener('click', event => { if (!event.target.closest('.search')) results.hidden = true })
document.querySelector('.search').addEventListener('keydown', event => {
  if (event.key === 'Escape') { results.hidden = true; search.focus() }
})
document.querySelector('.nav a[href="' + CSS.escape(path) + '"]')?.setAttribute('aria-current', 'page')
theme.value = localStorage.getItem('flock-theme') || 'dark'
document.documentElement.dataset.theme = theme.value
theme.addEventListener('change', () => {
  document.documentElement.dataset.theme = theme.value
  localStorage.setItem('flock-theme', theme.value)
})
load()
