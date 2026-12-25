import { instagram, postSize } from './instagram.js?v=7';
import { summarizePost } from './post-summary.mjs?v=7';

(() => {
  const dialog = document.querySelector('#post-dialog');
  const canvas = document.querySelector('#post-canvas');
  const status = document.querySelector('#post-status');
  const download = document.querySelector('#post-download');
  const editor = document.querySelector('#post-editor');
  const summary = document.querySelector('#post-summary');
  const keywordInput = document.querySelector('#post-keyword');
  const regenerate = document.querySelector('#post-regenerate');
  const update = document.querySelector('#post-update');
  const drawPhoto = postSize(editor, canvas, renderPost);
  const suggest = instagram(editor, download);
  function updateCaption() {
    if (!activeStory) return;
    const story = activeStory;
    suggest([story.title, summary.value, story.source && 'Via ' + story.source],
      [keywordInput.value, story.category, 'Movie News', 'Movies Flock']);
  }
  keywordInput.addEventListener('input', updateCaption);
  let activeStory;
  let activeImage;
  let revision = 0;
  let exportTimer;
  const ctx = canvas.getContext('2d');
  let generation = 0;
  let downloadUrl;

  function lines(text, width, maxLines) {
    const words = text.trim().split(/\s+/);
    const result = [];
    let line = '';
    for (const word of words) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > width) {
        result.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) result.push(line);
    const visible = result.slice(0, maxLines);
    if (result.length > maxLines && visible.length) visible[visible.length - 1] += '…';
    return visible.map(value => {
      if (ctx.measureText(value).width <= width) return value;
      const chars = Array.from(value);
      while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
      return chars.join('').trimEnd() + '…';
    });
  }

  function draw(story, image, summaryText) {
    const size = 1080;
    const inset = canvas.height === 1920 ? 210 : 0;
    const offset = canvas.height - size - inset;
    const photoHeight = 520 + offset;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, canvas.height);
    if (!drawPhoto(ctx, image, 0, 0, size, photoHeight)) {
      const backdrop = ctx.createLinearGradient(0, 0, size, photoHeight);
      backdrop.addColorStop(0, '#4266fe');
      backdrop.addColorStop(1, '#101a51');
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, size, photoHeight);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 124px Arial, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('News Flocks', 48, photoHeight / 2);
    }

    ctx.textBaseline = 'middle';
    ctx.font = '800 28px Arial, sans-serif';
    const category = story.category.toUpperCase();
    ctx.fillStyle = '#3048cd';
    ctx.fillRect(0, photoHeight, size, 8);
    ctx.save();
    ctx.translate(0, offset);
    ctx.fillRect(48, 484, Math.min(ctx.measureText(category).width, 880) + 52, 76);
    ctx.fillStyle = '#fff';
    ctx.fillText(category, 74, 524, 880);

    ctx.fillStyle = '#101935';
    ctx.font = 'bold 56px Arial, sans-serif';
    const headline = lines(story.title, 984, 4);
    headline.forEach((line, i) => ctx.fillText(line, 48, 615 + i * 59));

    const summaryStart = 630 + headline.length * 59;
    ctx.fillStyle = '#364261';
    ctx.font = '34px Arial, sans-serif';
    lines(summaryText, 984, Math.floor((1019 - summaryStart) / 41))
      .forEach((line, i) => ctx.fillText(line, 48, summaryStart + i * 41));

    ctx.fillStyle = '#edf1ff';
    ctx.fillRect(0, 1000, size, 80 + inset);
    ctx.fillStyle = '#364261';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('Source: ' + story.source, 48, 1042, 690);
    ctx.fillStyle = '#3048cd';
    ctx.textAlign = 'right';
    ctx.fillText('MOVIES FLOCK', 1032, 1042);
    ctx.restore();
  }

  async function loadImage(url) {
    if (!url) return null;
    for (const src of ['./api/post-image?url=' + encodeURIComponent(url), url]) {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.referrerPolicy = 'no-referrer';
      image.src = src;
      try {
        await image.decode();
        return image;
      } catch {
        // Try direct CORS if the publisher supports it.
      }
    }
    return null;
  }

  async function loadSummary(story, keyword = '') {
    const fallback = summarizePost(story.title, story.text || '', story.summary);
    const groups = { 'Indian Cinema': 'india', Hollywood: 'hollywood', Superheroes: 'superheroes' };
    try {
      const query = new URLSearchParams({ v: '2', group: groups[story.category], article: story.url });
      if (keyword) {
        query.set('keyword', keyword);
        query.set('v', '12');
      }
      const response = await fetch('./api/post-summary?' + query, { signal: AbortSignal.timeout(15000) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not generate a summary right now.');
      return result.summary || fallback;
    } catch (error) {
      if (keyword) throw error;
      return fallback;
    }
  }

  function renderPost() {
    updateCaption();
    const current = generation;
    const version = ++revision;
    download.hidden = true;
    update.disabled = true;
    draw(activeStory, activeImage, summary.value);
    canvas.hidden = false;
    clearTimeout(exportTimer);
    exportTimer = setTimeout(() => canvas.toBlob(blob => {
      if (!dialog.open || current !== generation || version !== revision) return;
      if (!blob) {
        status.textContent = 'Could not create the PNG. Try updating the preview.';
        update.disabled = false;
        return;
      }
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = URL.createObjectURL(blob);
      const slug = activeStory.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 65);
      download.download = 'movies-flock' + (slug ? '-' + slug : '') + '.png';
      download.href = downloadUrl;
      suggest.image(blob, download.download);
      download.hidden = false;
      status.textContent = activeImage ? '1080 × ' + canvas.height + ' PNG' : '1080 × ' + canvas.height + ' PNG · story image unavailable';
    }, 'image/png'), 120);
  }

  summary.addEventListener('input', () => {
    updateCaption();
    revision++;
    download.hidden = true;
    update.disabled = false;
    status.textContent = 'Update the preview to download your edited summary.';
  });
  update.addEventListener('click', renderPost);
  regenerate.addEventListener('click', async () => {
    const keyword = keywordInput.value.trim();
    if (!keyword) {
      keywordInput.focus();
      return;
    }
    const current = generation;
    editor.disabled = true;
    download.hidden = true;
    status.textContent = 'Generating a summary with your wording…';
    try {
      const result = await loadSummary(activeStory, keyword);
      if (!dialog.open || current !== generation) return;
      summary.value = result;
      renderPost();
    } catch (error) {
      if (!dialog.open || current !== generation) return;
      download.hidden = !update.disabled || !downloadUrl;
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      const alreadyInDraft = new RegExp('(?<![\\p{L}\\p{M}\\p{N}])' + escaped + '(?![\\p{L}\\p{M}\\p{N}])', 'iu').test(summary.value);
      status.textContent = alreadyInDraft
        ? 'Your draft already includes that wording.'
        : error.message || 'Could not generate a summary right now.';
    } finally {
      if (dialog.open && current === generation) editor.disabled = false;
    }
  });
  dialog.addEventListener('close', () => {
    suggest.image(null);
    generation++;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = undefined;
    download.removeAttribute('href');
  });

  document.addEventListener('movies-flock-post', async ({ detail: story }) => {
    suggest([], [], true);
    const current = ++generation;
    download.hidden = true;
    canvas.hidden = true;
    editor.disabled = true;
    summary.value = '';
    keywordInput.value = '';
    status.textContent = 'Preparing your post…';
    if (!dialog.open) dialog.showModal();
    const [image, suggestedSummary] = await Promise.all([loadImage(story.image), loadSummary(story)]);
    if (!dialog.open || current !== generation) return;
    activeStory = story;
    activeImage = image;
    summary.value = suggestedSummary;
    editor.disabled = false;
    renderPost();
  });
})();
