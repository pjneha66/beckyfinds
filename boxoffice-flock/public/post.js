export function postData(film) {
  const daily = film.tables?.find(table => table.headers?.[0]?.text === 'Day' && table.headers?.[1]?.text === 'Date')
  const metric = daily?.headers[2]?.text || ''
  const unit = metric.match(/\(([₹$£])\s*(Cr|M|L|B)?\)/i)
  if (!unit) return null

  const days = daily.rows.flatMap(([day, date, collection]) => {
    const label = day?.text.match(/^(Day\s+\d+|Premiere\b)/i)?.[0]
    const value = collection?.text.match(/^[\d,.]+/)?.[0]
    return label && date?.text && value
      ? [{ label, date: date.text, net: unit[1] + value + (unit[2] || '') }]
      : []
  })
  if (!days.length) return null

  const worldwide = film.tables.flatMap(table => table.rows)
    .find(row => /^(?:🌍\s*)?Worldwide Gross\*?$/i.test(row[0]?.text || ''))?.[1]?.text
  return {
    days,
    domesticLabel: /net/i.test(metric) ? 'Domestic net' : 'Domestic gross',
    worldwide: worldwide && /\d/.test(worldwide) ? worldwide : ''
  }
}

function fit(context, text, x, y, width, size, weight = 700) {
  do {
    context.font = weight + ' ' + size + 'px sans-serif'
    size -= 2
  } while (context.measureText(text).width > width && size > 20)
  context.fillText(text, x, y, width)
}

function paint(canvas, film, day, domesticLabel, worldwide, worldwideNote, poster) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#101412'
  ctx.fillRect(0, 0, 1080, 1080)
  ctx.fillStyle = '#c7f783'
  ctx.fillRect(0, 0, 1080, 12)
  fit(ctx, 'Movies Flock', 64, 105, 950, 50, 800)

  if (poster?.complete && poster.naturalWidth) {
    const height = 420
    const width = 280
    const scale = Math.max(width / poster.naturalWidth, height / poster.naturalHeight)
    const sourceWidth = width / scale
    const sourceHeight = height / scale
    ctx.drawImage(poster, (poster.naturalWidth - sourceWidth) / 2, (poster.naturalHeight - sourceHeight) / 2,
      sourceWidth, sourceHeight, 734, 166, width, height)
  }

  const titleWidth = poster?.naturalWidth ? 620 : 950
  const words = film.split(/\s+/)
  const lines = []
  let line = ''
  ctx.font = '800 76px sans-serif'
  for (const word of words) {
    const next = line ? line + ' ' + word : word
    if (line && ctx.measureText(next).width > titleWidth && lines.length < 2) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)

  ctx.fillStyle = '#f1f5ec'
  lines.forEach((text, index) => fit(ctx, text, 64, 267 + index * 90, titleWidth, 76, 800))
  ctx.fillStyle = '#a7b4a6'
  fit(ctx, day.label + ' · ' + day.date, 64, 560, titleWidth, 38)

  ctx.fillStyle = '#303a32'
  ctx.fillRect(64, 650, 952, 2)
  ctx.fillRect(538, 716, 2, 244)
  ctx.fillStyle = '#a7b4a6'
  fit(ctx, domesticLabel, 64, 752, 440, 40)
  fit(ctx, 'Worldwide gross', 574, 752, 440, 40)
  ctx.fillStyle = '#c7f783'
  fit(ctx, day.net, 64, 865, 440, 82)
  fit(ctx, worldwide || 'Unavailable', 574, 865, 440, 82)
  if (worldwideNote) {
    ctx.fillStyle = '#a7b4a6'
    fit(ctx, worldwideNote, 574, 940, 440, 32, 500)
  }
}

export function createPost(film, element) {
  const data = postData(film)
  if (!data) return null
  const panel = element('details', null, 'post-maker surface')
  const toggle = element('summary', 'Create a square post')
  const body = element('div', null, 'post-controls')
  const select = element('select')
  data.days.forEach((day, index) => {
    const option = element('option', day.label + ' · ' + day.date)
    option.value = index
    select.append(option)
  })
  select.selectedIndex = data.days.length - 1
  const dayLabel = element('label', 'Collection day')
  dayLabel.append(select)
  const override = element('input')
  override.type = 'text'
  override.maxLength = 24
  override.placeholder = 'e.g. ₹125.50Cr'
  const overrideLabel = element('label', 'Worldwide gross for that day (optional)')
  overrideLabel.append(override)
  const canvas = element('canvas', 'Square Movies Flock post preview')
  canvas.width = canvas.height = 1080
  canvas.setAttribute('aria-label', 'Square Movies Flock post preview')
  const button = element('button', 'Download PNG')
  const status = element('p', '', 'muted')
  status.setAttribute('role', 'status')
  const amounts = new Map()
  const reports = new Map()
  let articleIndex
  const poster = film.poster ? new Image() : null

  function render() {
    const day = data.days[Number(select.value)]
    const amount = override.value.trim()
    const reported = reports.get(select.value)
    const worldwide = amount || reported || data.worldwide
    const note = amount ? 'Entered figure' : reported ? 'Reported through selected day' : worldwide ? 'Latest reported total' : ''
    paint(canvas, film.title, day, data.domesticLabel, worldwide, note, poster)
  }

  async function loadDayReport() {
    const selected = select.value
    if (reports.has(selected)) return
    const day = data.days[Number(selected)]
    const number = day.label.match(/\d+/)?.[0]
    if (!number) return
    const filmPath = location.pathname.replace(/\/$/, '')
    if (!filmPath.startsWith('/movie/')) return
    const get = path => fetch('/api/box-office?path=' + encodeURIComponent(path)).then(response => {
      if (!response.ok) throw new Error('Report unavailable')
      return response.json()
    })
    try {
      articleIndex ||= get('/articles').catch(error => { articleIndex = undefined; throw error })
      const { articles } = await articleIndex
      const dayPattern = new RegExp('\\bDay\\s+' + number + '\\b', 'i')
      const entry = articles.find(article => article.films?.length === 1 && article.films[0] === filmPath && dayPattern.test(article.title))
      const report = entry ? await get(entry.path) : null
      const worldwide = report?.story?.stats.find(stat => /^worldwide(?: box office)? gross$/i.test(stat.title))?.total
      reports.set(selected, worldwide && /\d/.test(worldwide) ? worldwide : '')
      if (select.value === selected) render()
    } catch {
      // The most recent total is already labeled on the preview.
    }
  }

  if (poster) poster.addEventListener('load', render)
  panel.addEventListener('toggle', () => {
    if (!panel.open) return
    if (poster && !poster.getAttribute('src')) poster.src = film.poster
    loadDayReport()
  })
  select.addEventListener('change', () => {
    override.value = amounts.get(select.value) || ''
    render()
    loadDayReport()
  })
  override.addEventListener('input', () => {
    amounts.set(select.value, override.value)
    render()
  })
  button.addEventListener('click', () => {
    canvas.toBlob(blob => {
      if (!blob) {
        status.textContent = 'The image could not be exported.'
        return
      }
      const url = URL.createObjectURL(blob)
      const link = element('a')
      link.href = url
      const title = film.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'film'
      const day = data.days[Number(select.value)].label.toLowerCase().replace(/\s+/g, '-')
      link.download = title + '-' + day + '-movies-flock.png'
      body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, 'image/png')
  })
  body.append(dayLabel, overrideLabel, canvas, button, status)
  panel.append(toggle, body)
  render()
  return panel
}
