import { instagram, postSize } from './instagram.js?v=7';
import { summarizePost } from './post-summary.mjs';

(() => {
  const dialog = document.querySelector('#post-dialog');
  const canvas = document.querySelector('#post-canvas');
  const status = document.querySelector('#post-status');
  const download = document.querySelector('#post-download');
  const editor = document.querySelector('#post-editor');
  const summary = document.querySelector('#post-summary');
  const keywordInput = document.querySelector('#post-keyword');
  const regenerate = document.querySelector('#post-regenerate');
  const headline = document.querySelector('#post-headline');
  const photo = document.querySelector('#post-photo');
  const choosePhoto = document.querySelector('#choose-photo');
  const resetPhoto = document.querySelector('#reset-photo');
  let originalImage;
  let exportTimer;
  const drawPhoto = postSize(editor, canvas, renderPost);
  const suggest = instagram(editor, download);
  function updateCaption() {
    if (!activeStory) return;
    const story = activeStory;
    suggest([headline.value.trim() || story.title, summary.value, story.source && 'Via ' + story.source],
      [keywordInput.value, ...story.promotions.filter(name => name !== 'Other'), story.category, 'Pro Wrestling', 'Wrestling News']);
  }
  keywordInput.addEventListener('input', updateCaption);
  let activeStory;
  let activeImage;
  let revision = 0;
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
    const poster = editor.querySelector('input[name=layout]:checked').value === 'poster';
    const ink = '#101219';
    const accent = poster ? '#e1fa3c' : '#ff5036';
    const title = headline.value.trim() || story.title;
    let fontSize = poster ? 92 : 76;
    let rows;
    do {
      ctx.font = '700 ' + fontSize + 'px Barlow, sans-serif';
      rows = lines(poster ? title.toUpperCase() : title, 968, 4);
      if (rows.length <= 3 || fontSize <= 60) break;
      fontSize -= 8;
    } while (true);
    ctx.font = '34px system-ui, sans-serif';
    const caption = lines(summaryText, 968, 4);
    const titleY = 976 + offset - caption.length * 43 - rows.length * fontSize - (caption.length ? 24 : 0);
    const photoHeight = poster ? canvas.height : titleY - 44;
    ctx.fillStyle = poster ? ink : '#fffaf0';
    ctx.fillRect(0, 0, size, canvas.height);
    if (!drawPhoto(ctx, image, 0, 0, size, photoHeight, 33)) {
      ctx.fillStyle = '#222634';
      ctx.fillRect(0, 0, size, photoHeight);
      ctx.fillStyle = '#363c4b';
      ctx.font = '700 510px Barlow, sans-serif';
      ctx.fillText('WF', 226, 400 + offset / 2);
    }
    const shade = ctx.createLinearGradient(0, 0, 0, photoHeight);
    shade.addColorStop(0, '#0007');
    shade.addColorStop(.2, '#0000');
    if (poster) {
      shade.addColorStop(titleY / canvas.height, '#090b11eb');
      shade.addColorStop(1, '#090b11');
    }
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, photoHeight);
    ctx.textBaseline = 'middle';
    ctx.font = '700 36px Barlow, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillRect(56, 52 + inset, 80, 56);
    ctx.fillStyle = poster ? ink : 'white';
    ctx.fillText('WF', 74, 78 + inset);
    ctx.fillStyle = 'white';
    ctx.fillText('WRESTLING FLOCKS', 151, 78 + inset);
    const tag = story.promotions.join(' / ').replace(/^Other$/, story.category).toUpperCase();
    const tagY = titleY - 68;
    ctx.fillStyle = accent;
    ctx.fillRect(56, tagY - 28, Math.min(968, ctx.measureText(tag).width + 38), 56);
    ctx.fillStyle = poster ? ink : 'white';
    ctx.fillText(tag, 75, tagY - 2, 930);
    ctx.fillStyle = poster ? 'white' : ink;
    ctx.font = '700 ' + fontSize + 'px Barlow, sans-serif';
    rows.forEach((row, i) => ctx.fillText(row, 56, titleY + (i + .42) * fontSize));
    ctx.font = '34px system-ui, sans-serif';
    ctx.fillStyle = poster ? '#e3e4eb' : '#343844';
    ctx.save();
    ctx.translate(0, offset);
    caption.forEach((row, i) => ctx.fillText(row, 56, 954 - (caption.length - i - 1) * 43));
    ctx.fillRect(56, 997, 968, 1);
    ctx.font = '600 25px system-ui, sans-serif';
    ctx.fillText('Source: ' + story.source, 56, 1036, 868);
    ctx.fillStyle = accent;
    for (let i = 0; i < 3; i++) ctx.fillRect(972 + 20 * i, 1022, 11, 28);
    ctx.restore();
    return [...rows, ...caption].some(row => row.endsWith('…'));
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
    try {
      const query = new URLSearchParams({ group: 'wrestling', article: story.url });
      if (keyword) {
        query.set('keyword', keyword);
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

  function renderPost(showSize = true) {
    updateCaption();
    const current = generation;
    const version = ++revision;
    download.hidden = true;
    clearTimeout(exportTimer);
    const clipped = draw(activeStory, activeImage, summary.value);
    canvas.hidden = false;
    exportTimer = setTimeout(() => canvas.toBlob(blob => {
      if (!dialog.open || current !== generation || version !== revision) return;
      if (!blob) {
        status.textContent = 'PNG failed. Edit the text to retry.';
        return;
      }
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = URL.createObjectURL(blob);
      const slug = activeStory.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 65);
      download.download = 'wrestling-flocks' + (slug ? '-' + slug : '') + '.png';
      download.href = downloadUrl;
      suggest.image(blob, download.download);
      download.hidden = false;
      if (showSize) status.textContent = ['1080 × ' + canvas.height, !activeImage && 'No photo', clipped && 'Text shortened'].filter(Boolean).join(' · ');
    }, 'image/png'), 150);
  }

  function setPhoto(image) {
    activeImage = image;
    resetPhoto.hidden = image === originalImage;
    choosePhoto.textContent = resetPhoto.hidden ? '＋ Custom image' : 'Change image';
    renderPost();
  }

  choosePhoto.addEventListener('click', () => photo.click());
  resetPhoto.addEventListener('click', () => setPhoto(originalImage));
  photo.addEventListener('change', async () => {
    const file = photo.files[0];
    if (!file) return;
    photo.value = '';
    const current = generation;
    const url = URL.createObjectURL(file);
    editor.disabled = true;
    download.hidden = true;
    clearTimeout(exportTimer);
    revision++;
    status.textContent = 'Loading image…';
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error();
      if (dialog.open && current === generation) setPhoto(image);
    } catch {
      if (!dialog.open || current !== generation) return;
      renderPost(false);
      status.textContent = 'Cannot open image. Try a JPG or PNG.';
    } finally {
      URL.revokeObjectURL(url);
      if (dialog.open && current === generation) editor.disabled = false;
    }
  });

  editor.addEventListener('input', event => {
    if (event.target === headline || event.target === summary || event.target.name === 'layout') renderPost();
  });
  regenerate.addEventListener('click', async () => {
    const keyword = keywordInput.value.trim();
    if (!keyword) {
      keywordInput.focus();
      return;
    }
    const current = generation;
    editor.disabled = true;
    revision++;
    clearTimeout(exportTimer);
    download.hidden = true;
    status.textContent = 'Generating a summary with your wording…';
    try {
      const result = await loadSummary(activeStory, keyword);
      if (!dialog.open || current !== generation) return;
      summary.value = result;
      renderPost();
    } catch (error) {
      if (!dialog.open || current !== generation) return;
      renderPost(false);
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
    activeImage = originalImage = null;
    resetPhoto.hidden = true;
    choosePhoto.textContent = '＋ Custom image';
    clearTimeout(exportTimer);
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = undefined;
    download.removeAttribute('href');
  });

  document.addEventListener('wrestling-flocks-post', async ({ detail: story }) => {
    suggest([], [], true);
    const current = ++generation;
    download.hidden = true;
    canvas.hidden = true;
    editor.disabled = true;
    headline.value = story.title;
    summary.value = '';
    keywordInput.value = '';
    status.textContent = 'Preparing your post…';
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.post-body').scrollTop = 0;
    const [image, suggestedSummary] = await Promise.all([loadImage(story.image), loadSummary(story), document.fonts.ready]);
    if (!dialog.open || current !== generation) return;
    activeStory = story;
    originalImage = image;
    summary.value = suggestedSummary;
    editor.disabled = false;
    setPhoto(image);
  });
})();
