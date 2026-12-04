import { artworkPath } from './artwork.js';

const colors = ['#f0be73', '#8da58a', '#a594bb', '#d97c68'];
const verdictLabels = ['Perfection', 'Go for it', 'Timepass', 'Skip'];
const keys = ['essential', 'worth', 'mixed', 'pass'];
const dialog = document.getElementById('post-dialog');
const canvas = document.getElementById('post-canvas');
const caption = document.getElementById('post-caption');
const status = document.getElementById('post-status');
const download = document.getElementById('post-download');
const update = document.getElementById('post-update');
const ctx = canvas.getContext('2d');
let revision = 0;
let active;
let image;
let downloadUrl;

function lines(text, width, limit) {
  const words = text.trim().split(/\s+/);
  const rows = [];
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > width) {
      rows.push(line);
      line = word;
    } else line = next;
  }
  if (line) rows.push(line);
  return rows.slice(0, limit).map((row, index) => {
    const truncated = index === limit - 1 && rows.length > limit;
    const chars = Array.from(row);
    if (!truncated && ctx.measureText(row).width <= width) return row;
    while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
    return chars.join('').trimEnd() + '…';
  });
}

function paint() {
  const { item } = active;
  const counts = item.audienceCounts;
  ctx.fillStyle = '#151217';
  ctx.fillRect(0, 0, 1080, 1080);
  const gradient = ctx.createLinearGradient(0, 0, 1080, 525);
  gradient.addColorStop(0, '#2e202a');
  gradient.addColorStop(1, '#584036');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 525);
  if (image) {
    const landscape = image.naturalWidth >= image.naturalHeight;
    const scale = (landscape ? Math.max : Math.min)(1080 / image.naturalWidth, 525 / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 1080, 525);
    ctx.clip();
    ctx.drawImage(image, (1080 - width) / 2, (525 - height) / 2, width, height);
    ctx.restore();
  }
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f0be73';
  ctx.fillRect(0, 525, 1080, 4);
  ctx.font = '700 25px system-ui,sans-serif';
  ctx.fillText([item.type === 'series' ? 'SERIES' : 'FILM', item.year].filter(Boolean).join(' · '), 50, 570);
  ctx.fillStyle = '#fbf4e8';
  ctx.font = '600 53px Georgia,serif';
  const heading = lines(item.title, 620, 3);
  heading.forEach((line, index) => ctx.fillText(line, 50, 633 + index * 55));
  const captionY = 656 + heading.length * 55;
  ctx.fillStyle = '#ded1c7';
  ctx.font = '31px system-ui,sans-serif';
  lines(caption.value, 620, Math.floor((989 - captionY) / 40))
    .forEach((line, index) => ctx.fillText(line, 50, captionY + index * 40));

  const total = keys.reduce((sum, key) => sum + (counts?.[key] || 0), 0);
  const cx = 875;
  const cy = 718;
  const radius = 106;
  let angle = -Math.PI / 2;
  for (const [index, key] of keys.entries()) {
    const fraction = total ? (counts[key] || 0) / total : 0;
    if (!fraction) continue;
    const end = angle + fraction * 2 * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, angle, end);
    ctx.fillStyle = colors[index];
    ctx.fill();
    angle = end;
  }
  if (!total) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.fillStyle = '#343039';
    ctx.fill();
  }
  ctx.fillStyle = '#f0be73';
  ctx.font = '700 23px system-ui,sans-serif';
  ctx.fillText('AUDIENCE PIE', 743, 570);
  keys.forEach((key, i) => {
    const y = 850 + i * 30;
    ctx.fillStyle = colors[i];
    ctx.fillRect(743, y - 6, 12, 12);
    ctx.fillStyle = '#fbf4e8';
    ctx.font = '500 22px system-ui,sans-serif';
    ctx.fillText(verdictLabels[i], 768, y);
    ctx.textAlign = 'right';
    ctx.fillText(total ? Math.round((counts[key] || 0) * 100 / total) + '%' : '—', 1030, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#4e3b3d';
  ctx.fillRect(50, 1001, 980, 2);
  ctx.fillStyle = '#c7beb4';
  ctx.font = '600 22px system-ui,sans-serif';
  ctx.fillText(!counts ? 'Audience votes unavailable' : total ? total.toLocaleString() + (total === 1 ? ' audience vote' : ' audience votes') : 'No audience votes yet', 50, 1043);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f0be73';
  ctx.font = '700 32px Georgia,serif';
  ctx.fillText('FlockPie', 1030, 1043);
  ctx.textAlign = 'left';
}

function redraw() {
  if (!active || !dialog.open) return;
  const current = ++revision;
  paint();
  download.hidden = true;
  canvas.toBlob(blob => {
    if (!blob || current !== revision || !dialog.open) return;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(blob);
    const slug = active.item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 75);
    download.download = 'flockpie' + (slug ? '-' + slug : '') + '.png';
    download.href = downloadUrl;
    download.hidden = false;
    status.textContent = image ? '1080 × 1080 PNG' : '1080 × 1080 PNG · Artwork unavailable';
  }, 'image/png');
}

async function postImage(item) {
  for (const kind of ['background', 'poster']) {
    const candidate = new Image();
    candidate.src = artworkPath(item, kind);
    try {
      await candidate.decode();
      return candidate;
    } catch { /* Try the other image size. */ }
  }
  return null;
}

export async function openPost(item, details) {
  const current = ++revision;
  active = null;
  image = null;
  canvas.hidden = true;
  download.hidden = true;
  caption.disabled = true;
  update.disabled = true;
  caption.value = '';
  status.textContent = 'Preparing the post…';
  if (!dialog.open) dialog.showModal();
  const [art, richer] = await Promise.all([postImage(item), details.catch(() => item)]);
  if (current !== revision || !dialog.open) return;
  active = { item: richer?.audienceCounts ? richer : { ...richer, audienceCounts: item.audienceCounts } };
  image = art;
  caption.value = (richer?.description || item.description || '').slice(0, 400);
  caption.disabled = update.disabled = false;
  canvas.hidden = false;
  redraw();
}

caption.addEventListener('input', () => {
  revision++;
  download.hidden = true;
  status.textContent = 'Update the preview to use your edits.';
});
update.addEventListener('click', redraw);
dialog.addEventListener('close', () => {
  revision++;
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = undefined;
});
