(() => {
  const dialog = document.querySelector('#post-dialog');
  const canvas = document.querySelector('#post-canvas');
  const status = document.querySelector('#post-status');
  const download = document.querySelector('#post-download');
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

  function draw(story, image) {
    const size = 1080;
    const photoHeight = 520;
    ctx.fillStyle = '#151711';
    ctx.fillRect(0, 0, size, size);
    if (image) {
      const scale = Math.max(size / image.naturalWidth, photoHeight / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, photoHeight);
      ctx.clip();
      ctx.drawImage(image, (size - width) / 2, (photoHeight - height) / 2, width, height);
      ctx.restore();
    } else {
      const backdrop = ctx.createLinearGradient(0, 0, size, photoHeight);
      backdrop.addColorStop(0, '#334126');
      backdrop.addColorStop(1, '#171c14');
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, size, photoHeight);
    }

    ctx.fillStyle = '#dcfa87';
    ctx.fillRect(55, 50, 290, 62);
    ctx.fillRect(0, photoHeight, size, 5);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#151711';
    ctx.font = '800 32px system-ui, sans-serif';
    ctx.fillText('MOVIES FLOCK', 76, 81);

    ctx.fillStyle = '#dcfa87';
    ctx.font = '700 27px system-ui, sans-serif';
    ctx.fillText(story.category, 55, 565);

    ctx.fillStyle = '#f1f2e9';
    ctx.font = 'bold 49px Georgia, serif';
    const headline = lines(story.title, 970, 4);
    headline.forEach((line, i) => ctx.fillText(line, 55, 624 + i * 55));

    const summaryStart = 635 + headline.length * 55;
    ctx.fillStyle = '#e3e7d8';
    ctx.font = '32px system-ui, sans-serif';
    lines((story.summary || story.text || '').split(/\n\s*\n/)[0], 970, Math.floor((1000 - summaryStart) / 37))
      .forEach((line, i) => ctx.fillText(line, 55, summaryStart + i * 37));

    ctx.fillStyle = '#454c3a';
    ctx.fillRect(55, 1006, 970, 1);
    ctx.fillStyle = '#bbc0b0';
    ctx.font = '600 23px system-ui, sans-serif';
    ctx.fillText('Source: ' + story.source, 55, 1042, 970);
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

  dialog.addEventListener('close', () => {
    generation++;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = undefined;
    download.removeAttribute('href');
  });

  document.addEventListener('movies-flock-post', async ({ detail: story }) => {
    const current = ++generation;
    download.hidden = true;
    canvas.hidden = true;
    status.textContent = 'Preparing your post…';
    if (!dialog.open) dialog.showModal();
    const image = await loadImage(story.image);
    if (!dialog.open || current !== generation) return;
    draw(story, image);
    canvas.hidden = false;
    canvas.toBlob(blob => {
      if (!dialog.open || current !== generation) return;
      if (!blob) {
        status.textContent = 'Could not create the PNG. Close the preview and try again.';
        return;
      }
      downloadUrl = URL.createObjectURL(blob);
      const slug = story.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 65);
      download.download = 'movies-flock' + (slug ? '-' + slug : '') + '.png';
      download.href = downloadUrl;
      download.hidden = false;
      status.textContent = image ? '1080 × 1080 PNG' : '1080 × 1080 PNG · story image unavailable';
    }, 'image/png');
  });
})();
