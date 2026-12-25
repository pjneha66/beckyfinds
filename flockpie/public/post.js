import { instagram, postSize } from './instagram.js?v=7';
import { artworkPath } from './artwork.js';

const colors = ['#d3fc52', '#43decc', '#b39bff', '#ff8265'];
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
let exportTimer;
let active;
let image;
const upload = document.getElementById('post-image');
upload.addEventListener('change', async () => {
  const file = upload.files[0];
  if (!file || !active) return;
  const state = active;
  const photo = new Image();
  photo.src = URL.createObjectURL(file);
  try {
    await photo.decode();
    if (active !== state || upload.files[0] !== file) return;
    state.custom = true;
    state.loadingArtwork = false;
    state.caption = caption.value;
    image = photo;
    redraw();
  } catch {
    if (active === state && upload.files[0] === file) status.textContent = 'Cannot open this image. Try a JPEG or PNG.';
  } finally {
    URL.revokeObjectURL(photo.src);
  }
});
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
  ctx.fillStyle = '#0b1011';
  ctx.fillRect(0, 0, 1080, canvas.height);
  const offset = canvas.height - 1080 - (canvas.height === 1920 ? 210 : 0);
  const photoHeight = 540 + offset;
  const portrait = !offset && image && image.naturalHeight > image.naturalWidth;
  const gradient = ctx.createLinearGradient(0, 0, 1080, photoHeight);
  gradient.addColorStop(0, '#304640');
  gradient.addColorStop(1, '#12181c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, photoHeight);
  const x = portrait ? 406 : 48;
  ctx.font = 'bold 70px Arial, sans-serif';
  const heading = lines(item.title, 1032 - x, 4);
  const y = portrait || !image ? 307 + offset / 2 - (heading.length - 1) * 37 : 472 + offset - (heading.length - 1) * 74;
  if (drawPhoto(ctx, image, 0, 0, portrait ? 360 : 1080, photoHeight) && !portrait) {
    const shade = ctx.createLinearGradient(0, y - 230, 0, photoHeight);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(.5, '#030707ab');
    shade.addColorStop(1, '#030707fa');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1080, photoHeight);
  }
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  heading.forEach((line, i) => ctx.fillText(line, x, y + i * 74));
  ctx.font = 'bold 27px Arial, sans-serif';
  ctx.fillStyle = '#d3fc52';
  ctx.fillText([item.type === 'series' ? 'SERIES' : 'FILM', item.year].filter(Boolean).join('  /  '), x, y - 70);
  ctx.save();
  ctx.translate(0, offset);
  ctx.fillRect(48, 585, 64, 7);
  ctx.fillStyle = '#edf4f0';
  ctx.font = '36px Arial, sans-serif';
  lines(active.caption, 625, 8).forEach((line, i) => ctx.fillText(line, 48, 643 + i * 45));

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
  ctx.beginPath();
  ctx.arc(cx, cy, total ? 64 : radius, 0, 2 * Math.PI);
  ctx.fillStyle = total ? '#0b1011' : '#343b39';
  ctx.fill();
  ctx.fillStyle = '#d3fc52';
  ctx.font = '700 28px Arial,sans-serif';
  ctx.fillText('AUDIENCE PIE', 743, 570);
  keys.forEach((key, i) => {
    const y = 858 + i * 36;
    ctx.fillStyle = colors[i];
    ctx.fillRect(743, y - 6, 12, 12);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 29px Arial,sans-serif';
    ctx.fillText(verdictLabels[i], 768, y);
    ctx.textAlign = 'right';
    ctx.fillText(total ? Math.round((counts[key] || 0) * 100 / total) + '%' : '—', 1030, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#31403b';
  ctx.fillRect(50, 1001, 980, 2);
  ctx.fillStyle = '#c5d3cd';
  ctx.font = 'bold 29px Arial,sans-serif';
  ctx.fillText(!counts ? 'Audience votes unavailable' : total ? total.toLocaleString() + (total === 1 ? ' audience vote' : ' audience votes') : 'No audience votes yet', 50, 1043);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d3fc52';
  ctx.font = 'bold 30px Arial,sans-serif';
  ctx.fillText('Movies Flock', 1030, 1043);
  ctx.restore();
}

const editor = document.getElementById('post-editor');
const drawPhoto = postSize(editor, canvas, updatePreview);
const suggest = instagram(editor, download);
function updateCaption(fresh = false) {
  const { title, type, year } = active.item;
  const series = type === 'series';
  suggest([year ? title + ' (' + year + ')' : title, caption.value,
    'How would you rate it? Perfection, Go for it, Timepass or Skip?'],
    [title, series ? 'Series Review' : 'Movie Review', 'Audience Poll', 'FlockPie'], fresh);
}

function redraw() {
  if (!active || !dialog.open) return;
  const current = ++revision;
  paint();
  download.hidden = true;
  if (active.loadingArtwork) return;
  clearTimeout(exportTimer);
  exportTimer = setTimeout(() => canvas.toBlob(blob => {
    if (!blob || current !== revision || !dialog.open) return;
    if (caption.value !== active.caption) {
      status.textContent = 'Update the preview to use your edits.';
      return;
    }
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(blob);
    const slug = active.item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 75);
    download.download = 'movies-flock' + (slug ? '-' + slug : '') + '.png';
    download.href = downloadUrl;
    suggest.image(blob, download.download);
    download.hidden = false;
    status.textContent = image ? '1080 × ' + canvas.height + ' PNG' : '1080 × ' + canvas.height + ' PNG · Artwork unavailable';
  }, 'image/png'), 120);
}

async function postImage(item) {
  const kinds = item.background ? ['background', 'poster'] : ['poster'];
  const attempts = kinds.map(async (kind, index) => {
    if (index) await new Promise(resolve => setTimeout(resolve, 250));
    const candidate = new Image();
    candidate.src = artworkPath(item, kind);
    await candidate.decode();
    return candidate;
  });
  let timeout;
  try {
    return await Promise.race([
      Promise.any(attempts).catch(() => null),
      new Promise(resolve => { timeout = setTimeout(() => resolve(null), 4500); }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

export function openPost(item, details) {
  const state = {
    item,
    caption: (item.description || '').slice(0, 400),
    loadingArtwork: true,
  };
  active = state;
  image = null;
  upload.value = '';
  caption.value = state.caption;
  updateCaption(true);
  caption.disabled = update.disabled = false;
  canvas.hidden = false;
  status.textContent = 'Loading artwork…';
  if (!dialog.open) dialog.showModal();
  redraw();
  const current = () => active === state && dialog.open;

  const artwork = postImage(item).then(art => {
    if (!current() || state.custom) return;
    image = art;
    state.loadingArtwork = false;
    redraw();
  });

  if (!item.audienceCounts || !item.description) {
    details.then(richer => {
      if (!current() || !richer) return;
      state.item = { ...richer, audienceCounts: richer.audienceCounts ?? state.item.audienceCounts };
      if (!state.caption && !caption.value && richer.description) {
        caption.value = state.caption = richer.description.slice(0, 400);
      }
      updateCaption();
      redraw();
    }).catch(() => {});
  }
  return artwork;
}

caption.addEventListener('input', () => {
  updateCaption();
  revision++;
  download.hidden = true;
  status.textContent = 'Update the preview to use your edits.';
});
update.addEventListener('click', updatePreview);
function updatePreview() {
  if (!active) return;
  active.caption = caption.value;
  redraw();
}
dialog.addEventListener('close', () => {
  suggest.image(null);
  active = null;
  revision++;
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = undefined;
});
