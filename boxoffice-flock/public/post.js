import { instagram, postSize } from './instagram.js?v=7';
export function postData(film) {
  const daily = film.tables?.find(table => table.headers?.[0]?.text === 'Day' && table.headers?.[1]?.text === 'Date')
  const metric = daily?.headers[2]?.text || ''
  const unit = metric.match(/\(([₹$£])\s*(Cr|M|L|B)?\)/i)
  if (!unit) return null

  const country = /^India\b/i.test(metric) ? 'India'
    : /^US\b/i.test(metric) ? 'United States'
    : /^UK\b/i.test(metric) ? 'United Kingdom' : ''
  const format = amount => unit[1] + amount + (unit[2] || '')
  const amountFrom = text => text?.match(/^\d[\d,]*(?:\.\d+)?/)?.[0]
  let totalCents = 0
  const days = daily.rows.flatMap(([day, date, collection]) => {
    const label = day?.text.match(/^(Day\s+\d+|Premiere\b)/i)?.[0]
    const amount = amountFrom(collection?.text)
    if (!label || !date?.text) return []
    if (!amount) {
      const gross = day.details?.find(item => item.title === 'Gross')?.total
      totalCents = NaN
      return [{ label, date: date.text, net: 'Pending', total: 'Pending', gross }]
    }
    totalCents += Math.round(Number(amount.replace(/,/g, '')) * 100)
    return [{ label, date: date.text, net: format(amount), total: Number.isFinite(totalCents) ? format((totalCents / 100).toFixed(2)) : 'Pending' }]
  })
  if (!days.length) return null

  const official = daily.rows.find(row => /^Running Total\b/i.test(row[0]?.text || ''))
  const lastDay = official?.[0].text.match(/(?:–|-|—)D(\d+)\)/i)?.[1]
  const officialAmount = amountFrom(official?.[official[0].span === 2 ? 1 : 2]?.text)
  const match = days.find(day => day.label === 'Day ' + lastDay)
  if (match && officialAmount) match.total = format(officialAmount)

  const worldwide = film.tables.flatMap(table => table.rows)
    .find(row => /^(?:🌍\s*)?Worldwide Gross\*?$/i.test(row[0]?.text || ''))?.[1]?.text
  return {
    days,
    country,
    domesticMetric: /net/i.test(metric) ? 'net' : 'gross',
    worldwide: worldwide && /\d/.test(worldwide) ? worldwide : ''
  }
}

export function articlePostData(article, film) {
  const number = article.title.match(/\bDay\s+(\d+)\b/i)?.[1]
  const data = postData(film)
  const dayLabel = number ? 'Day ' + Number(number) : ''
  const selectedIndex = data?.days.findIndex(day => day.label === dayLabel) ?? -1
  const day = data?.days[selectedIndex]
  const stats = article.story.stats
  const worldwide = stats.find(stat => /^worldwide(?: box office)? gross\*?$/i.test(stat.title))?.total || ''
  if (!day) return { worldwide, selectedIndex, dayLabel }

  // A dated article can preserve the numbers reported then, before later revisions.
  const daily = stats.find(stat => new RegExp('^Day ' + Number(number) + ' (?:Add|India Net|US Domestic|Net|Gross)$', 'i').test(stat.title))?.total
  const market = data.country === 'India' ? 'India' : data.country === 'United States' ? 'US(?: Domestic)?' : 'UK(?: Domestic)?'
  const total = stats.find(stat => new RegExp('^(?:Lifetime |Total )' + market + '(?: ' + data.domesticMetric + ')?$', 'i').test(stat.title))?.total
  return {
    data, selectedIndex, dayLabel, worldwide,
    day: { ...day, net: /\d/.test(daily || '') ? daily : day.net, total: /\d/.test(total || '') ? total : day.total }
  }
}

const amountUnits = { k: 1e3, thousand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5,
  m: 1e6, million: 1e6, cr: 1e7, crore: 1e7, crores: 1e7, b: 1e9, billion: 1e9 }

export function amountInWords(amount) {
  const match = amount.trim().match(/^([₹$£€])\s*([\d,]+(?:\.\d+)?)\s*([a-z]+)?\*?$/i)
  if (!match) return ''
  const [, currency, number, suffix] = match
  const unit = suffix ? amountUnits[suffix.toLowerCase()] : 1
  const value = Number(number.replace(/,/g, '')) * unit
  if (!Number.isFinite(value)) return ''
  const scales = currency === '₹'
    ? [[1e7, 'crore'], [1e5, 'lakh'], [1e3, 'thousand']]
    : [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]
  const scale = scales.find(([size]) => value >= size)
  if (!scale) {
    const name = { '₹': 'rupee', '$': 'dollar', '£': 'pound', '€': 'euro' }[currency]
    return new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(value) + ' ' + name + (value === 1 ? '' : 's')
  }
  const [size, word] = scale
  return currency + new Intl.NumberFormat('en', { maximumFractionDigits: 8 }).format(value / size) + ' ' + word
}

function fit(context, text, x, y, width, size, weight = 700) {
  do {
    context.font = weight + ' ' + size + 'px Arial, sans-serif'
    size -= 2
  } while (context.measureText(text).width > width && size > 20)
  context.fillText(text, x, y, width)
}

function paint(canvas, film, day, data, worldwide, worldwideNote, poster, drawPhoto) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#141417'
  ctx.fillRect(0, 0, 1080, canvas.height)
  const inset = canvas.height === 1920 ? 210 : 0
  const extra = canvas.height - 1080 - 2 * inset
  ctx.save()
  ctx.translate(0, inset)
  ctx.fillStyle = '#ffab64'
  ctx.fillRect(0, 0, 1080, 108)
  ctx.fillStyle = '#201810'
  fit(ctx, 'BOX OFFICE', 56, 70, 530, 44, 900)
  ctx.textAlign = 'right'
  fit(ctx, 'Movies Flock', 1024, 67, 400, 34)
  ctx.textAlign = 'left'

  const height = extra ? 444 + extra : 360
  const width = extra ? 1080 : 240
  if (drawPhoto(ctx, poster, extra ? 0 : 776, extra ? 108 : 152, width, height) && extra) {
    const shade = ctx.createLinearGradient(0, 108, 0, 552 + extra)
    shade.addColorStop(0, 'transparent')
    shade.addColorStop(.55, '#141417a8')
    shade.addColorStop(1, '#141417')
    ctx.fillStyle = shade
    ctx.fillRect(0, 108, width, height)
  }

  ctx.translate(0, extra)
  const titleWidth = !extra && poster?.naturalWidth ? 620 : 950
  const words = film.split(/\s+/)
  const lines = []
  let line = ''
  ctx.font = '800 76px Arial, sans-serif'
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

  ctx.fillStyle = '#fff'
  lines.forEach((text, index) => fit(ctx, text, 64, 316 - (poster?.naturalWidth ? 0 : extra / 2) + (index - (lines.length - 1) / 2) * 78, titleWidth, 76, 800))
  ctx.fillStyle = '#ffab64'
  fit(ctx, day.label + ' · ' + day.date, 64, 490, titleWidth, 38)

  const country = data.country || 'Domestic'
  const rows = [
    day.gross && day.net === 'Pending' ? [country + ' · ' + day.label + ' gross', day.gross] :
    [country + ' · ' + day.label + ' ' + data.domesticMetric, day.net],
    [country + ' · Total ' + data.domesticMetric, day.total, 'Through ' + day.label.toLowerCase()],
    ['Worldwide gross', worldwide || 'Unavailable', worldwideNote]
  ]
  rows.forEach(([label, amount, note], index) => {
    const top = 552 + index * 168
    ctx.fillStyle = index === 0 ? '#ffab64' : '#242429'
    ctx.beginPath()
    ctx.roundRect(32, top, 1016, 154, 24)
    ctx.fill()
    const secondary = index === 0 ? '#543318' : '#c1c1ca'
    ctx.fillStyle = index === 0 ? '#201810' : '#fff'
    fit(ctx, label, 64, top + (note ? 68 : 91), 440, 39)
    if (note) {
      ctx.fillStyle = secondary
      fit(ctx, note, 64, top + 113, 440, 30, 500)
    }
    ctx.fillStyle = index === 0 ? '#201810' : '#ffab64'
    ctx.textAlign = 'right'
    fit(ctx, amount, 1016, top + 74, 480, 68, 800)
    const words = amountInWords(amount)
    if (words) {
      ctx.fillStyle = secondary
      fit(ctx, words, 1016, top + 116, 475, 35, 600)
    }
    ctx.textAlign = 'left'
  })
  ctx.restore()
}

export function createPost(film, element, preset) {
  const data = preset?.data || postData(film)
  if (!data) return null
  const panel = element('details', null, 'post-maker surface')
  const toggle = element('summary', 'Create post')
  const dimensions = element('small', '1080 × 1080 PNG')
  toggle.append(dimensions)
  const body = element('div', null, 'post-controls')
  const select = element('select')
  data.days.forEach((day, index) => {
    const option = element('option', day.label + ' · ' + day.date)
    option.value = index
    select.append(option)
  })
  select.selectedIndex = preset?.selectedIndex >= 0 ? preset.selectedIndex : data.days.length - 1
  const dayLabel = element('label', 'Collection day')
  dayLabel.append(select)
  const override = element('input')
  override.type = 'text'
  override.maxLength = 24
  override.placeholder = 'e.g. ₹125.50Cr'
  const overrideLabel = element('label', 'Worldwide gross through that day (optional)')
  overrideLabel.append(override)
  const canvas = element('canvas', 'Movies Flock post preview')
  canvas.width = canvas.height = 1080
  canvas.setAttribute('aria-label', 'Movies Flock post preview')
  const button = element('button', 'Download PNG')
  const status = element('p', '', 'muted')
  status.setAttribute('role', 'status')
  const amounts = new Map()
  const reports = new Map()
  if (preset?.day && /\d/.test(preset.worldwide)) reports.set(String(preset.selectedIndex), preset.worldwide)
  let articleIndex
  let poster = film.poster ? new Image() : null
  const uploadLabel = element('label', 'Upload image')
  const upload = element('input')
  upload.type = 'file'
  upload.accept = 'image/*'
  uploadLabel.append(upload)
  upload.addEventListener('change', async () => {
    const file = upload.files[0]
    if (!file) return
    const photo = new Image()
    photo.src = URL.createObjectURL(file)
    try {
      await photo.decode()
      if (file !== upload.files[0]) return
      poster = photo
      status.textContent = ''
      render()
    } catch {
      status.textContent = 'Cannot open this image. Try a JPEG or PNG.'
    } finally {
      URL.revokeObjectURL(photo.src)
    }
  })

  const fields = element('div', null, 'post-fields')
  fields.append(dayLabel, overrideLabel, uploadLabel, status)
  const drawPhoto = postSize(fields, canvas, render)
  const suggest = instagram(fields, button)
  let previewVersion = 0
  let exportTimer
  let png
  let filename
  let captionDay
  function render() {
    dimensions.textContent = '1080 × ' + canvas.height + ' PNG'
    const index = Number(select.value)
    const day = index === preset?.selectedIndex ? preset.day : data.days[index]
    const amount = override.value.trim()
    const reported = reports.get(select.value)
    const worldwide = amount || reported || data.worldwide
    const note = amount ? 'Entered figure' : reported ? 'Reported through selected day' : worldwide ? 'Latest reported total' : ''
    const market = data.country || 'Domestic'
    const gross = day.gross && day.net === 'Pending'
    suggest([film.title + ' • ' + day.label + ' box office (' + day.date + ')',
      [market + ' ' + (gross ? 'gross' : data.domesticMetric) + ': ' + (gross ? day.gross : day.net),
       'Total ' + data.domesticMetric + ': ' + day.total,
       worldwide && 'Worldwide gross: ' + worldwide + ' (' + note.toLowerCase() + ')'].filter(Boolean).join('\n')],
      [film.title, 'Box Office', day.label, data.country, 'Movies Flock'], captionDay !== index)
    captionDay = index
    paint(canvas, film.title, day, data, worldwide, note, poster, drawPhoto)
    const version = ++previewVersion
    button.disabled = true
    if (!panel.open) return
    clearTimeout(exportTimer)
    exportTimer = setTimeout(() => canvas.toBlob(blob => {
      if (version !== previewVersion) return
      if (!blob) {
        status.textContent = 'The image could not be exported.'
        return
      }
      const title = film.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'film'
      filename = title + '-' + day.label.toLowerCase().replace(/\s+/g, '-') + '-movies-flock.png'
      png = blob
      suggest.image(blob, filename)
      button.disabled = false
    }, 'image/png'), 120)
  }

  async function loadDayReport() {
    const selected = select.value
    if (reports.has(selected)) return
    const day = data.days[Number(selected)]
    const number = day.label.match(/\d+/)?.[0]
    if (!number || !URL.canParse(film.source)) return
    const filmPath = new URL(film.source).pathname.replace(/\/$/, '')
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
    render()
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
    const url = URL.createObjectURL(png)
    const link = element('a')
    link.href = url
    link.download = filename
    body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })
  body.append(canvas, fields, button)
  panel.append(toggle, body)
  render()
  return panel
}
