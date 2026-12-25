// Each Worker serves its own public directory. Keep this module identical across post editors.
export function postSize(editor, canvas, redraw) {
  const label = document.createElement('label');
  label.textContent = 'Post size';
  label.style.cssText = 'display:grid;gap:6px;min-width:0';
  const select = document.createElement('select');
  select.name = 'post-size';
  select.style.cssText = 'width:100%;min-width:0;padding:10px;border-radius:10px;font:400 16px system-ui';
  select.add(new Option('Square · 1:1', '1080'));
  select.add(new Option('Portrait · 4:5', '1350'));
  select.add(new Option('Story · 9:16', '1920'));
  label.append(select);
  editor.prepend(label);
  select.addEventListener('change', () => {
    canvas.height = Number(select.value);
    canvas.style.aspectRatio = 'auto';
    canvas.style.maxWidth = canvas.height === 1080 ? '' : (64 * canvas.width / canvas.height) + 'dvh';
    canvas.style.justifySelf = 'center';
    redraw();
  });
  const controls = document.createElement('div');
  controls.hidden = true;
  controls.innerHTML = `
    <div style="display:grid;gap:6px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <strong>Frame image</strong>
        <button type="button" style="width:auto;min-height:36px;padding:6px 12px">Reset position</button>
      </div>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
        <input type="checkbox" style="width:20px;height:20px;margin:0;accent-color:#6254ce">Fit full image
      </label>
      <small>Drag to reposition. Zoom out to adjust background blur and brightness.</small>
      <label>Zoom <span data-percent>100%</span><input aria-label="Image zoom" type="range" min="25" max="400" value="100"></label>
      <label>Horizontal<input aria-label="Horizontal position" type="range" min="0" max="100" value="50"></label>
      <label>Vertical<input aria-label="Vertical position" type="range" min="0" max="100" value="50"></label>
      <div data-background hidden>
        <label>Background blur <span data-percent></span><input aria-label="Background blur" type="range" min="0" max="100" value="50"></label>
        <label>Background brightness <span data-percent></span><input aria-label="Background brightness" type="range" min="0" max="150" value="80"></label>
      </div>
    </div>`;
  label.after(controls);
  const background = controls.querySelector('[data-background]');
  const sliders = controls.querySelectorAll('input[type=range]');
  const [zoom, horizontal, vertical, softness, brightness] = sliders;
  for (const slider of sliders) {
    slider.style.cssText = 'display:block;width:100%;height:30px;padding:0;margin:0;cursor:pointer';
    slider.addEventListener('input', () => {
      if (background.contains(slider)) backdrop = null;
      redraw();
    });
  }
  const [percent, blurValue, brightnessValue] = controls.querySelectorAll('[data-percent]');
  const fit = controls.querySelector('input[type=checkbox]');
  let photo, frame, drag, backdrop;
  function reset() {
    zoom.value = 100;
    horizontal.value = 50;
    vertical.value = fit.checked ? 50 : (frame?.initialY ?? 50);
    drag = null;
  }
  fit.onchange = () => { reset(); redraw(); };
  controls.querySelector('button').onclick = () => { fit.checked = false; reset(); redraw(); };

  canvas.addEventListener('pointerdown', event => {
    if (!frame || !event.isPrimary || event.button !== 0 || select.matches(':disabled')) return;
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    const x = (event.clientX - rect.left) * scale - frame.x;
    const y = (event.clientY - rect.top) * scale - frame.y;
    if (x < 0 || x > frame.width || y < 0 || y > frame.height) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, scale,
      left: horizontal.valueAsNumber, top: vertical.valueAsNumber };
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const before = [horizontal.value, vertical.value];
    if (!horizontal.disabled) horizontal.value = drag.left - (event.clientX - drag.x) * drag.scale * 100 / frame.dx;
    if (!vertical.disabled) vertical.value = drag.top - (event.clientY - drag.y) * drag.scale * 100 / frame.dy;
    if (before[0] !== horizontal.value || before[1] !== vertical.value) redraw();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });

  return function drawPhoto(ctx, image, x, y, width, height, initialY = 50) {
    if (photo !== image) {
      photo = image;
      softness.value = softness.defaultValue;
      brightness.value = brightness.defaultValue;
      backdrop = null;
      fit.checked = false;
      frame = { initialY };
      reset();
    }
    controls.hidden = !image?.naturalWidth;
    if (controls.hidden) {
      frame = null;
      canvas.style.touchAction = canvas.style.cursor = '';
      return false;
    }
    const sx = width / image.naturalWidth;
    const sy = height / image.naturalHeight;
    const cover = Math.max(sx, sy);
    const scale = (fit.checked ? Math.min(sx, sy) : cover) * zoom.value / 100;
    const dx = image.naturalWidth * scale - width;
    const dy = image.naturalHeight * scale - height;
    frame = { x, y: y + ctx.getTransform().f, width, height, dx, dy, initialY };
    horizontal.disabled = Math.abs(dx) < 1;
    vertical.disabled = Math.abs(dy) < 1;
    percent.textContent = zoom.value + '%';
    canvas.style.cursor = horizontal.disabled && vertical.disabled ? '' : 'grab';
    canvas.style.touchAction = vertical.disabled ? 'pan-y' : 'none';
    background.hidden = scale >= cover;
    if (!background.hidden) {
      blurValue.textContent = softness.value + '%';
      brightnessValue.textContent = brightness.value + '%';
      // Cache a small, overscanned background so dragging only moves the sharp layer.
      if (!backdrop || backdrop.width !== width || backdrop.height !== height) {
        const tile = document.createElement('canvas');
        const blur = tile.getContext('2d');
        const amount = softness.valueAsNumber / 100;
        const light = brightness.valueAsNumber / 100;
        const longest = Math.max(width, height);
        // Downsample more on browsers without canvas filters. Zero blur keeps full detail.
        const limit = 'filter' in blur ? 144 : 12 / amount;
        const ratio = amount ? Math.min(1, limit / longest) : 1;
        tile.width = Math.max(1, Math.round(width * ratio));
        tile.height = Math.max(1, Math.round(height * ratio));
        const w = image.naturalWidth * cover * ratio * 1.4;
        const h = image.naturalHeight * cover * ratio * 1.4;
        if ('filter' in blur) blur.filter = 'blur(' + amount * 12 + 'px) brightness(' + light + ')';
        blur.drawImage(image, (tile.width - w) / 2, (tile.height - h) / 2, w, h);
        if (!('filter' in blur)) {
          blur.globalAlpha = Math.abs(light - 1);
          if (light > 1) {
            blur.globalCompositeOperation = 'lighter';
            blur.drawImage(tile, 0, 0);
          } else {
            blur.fillRect(0, 0, tile.width, tile.height);
          }
        }
        backdrop = { tile, width, height };
      }
      ctx.drawImage(backdrop.tile, x, y, width, height);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.drawImage(image, x - dx * horizontal.value / 100, y - dy * vertical.value / 100,
      width + dx, height + dy);
    ctx.restore();
    return true;
  };
}

export function instagram(editor, download) {
  const label = document.createElement('label');
  label.textContent = 'Instagram caption';
  const field = document.createElement('textarea');
  field.rows = 5;
  field.maxLength = 2200;
  field.placeholder = 'Caption, keywords and hashtags';
  field.style.cssText = 'display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px;font:400 16px/1.4 system-ui;color:inherit;background:transparent;border:1px solid var(--line);border-radius:10px';
  label.append(field);
  const copy = document.createElement('button');
  const reset = document.createElement('button');
  copy.type = reset.type = 'button';
  copy.setAttribute('aria-live', 'polite');
  reset.textContent = 'Restore suggested caption';
  const controls = document.createElement('div');
  controls.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px';
  const keywords = document.createElement('input');
  keywords.type = 'text';
  keywords.maxLength = 160;
  keywords.placeholder = 'Keywords (comma-separated)';
  keywords.setAttribute('aria-label', 'Instagram keywords');
  keywords.style.minWidth = '0';
  const ask = document.createElement('button');
  ask.type = 'button';
  ask.textContent = 'Ask AI';
  ask.setAttribute('aria-label', 'Ask AI to regenerate Instagram caption');
  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  status.hidden = true;
  controls.append(keywords, ask);
  const share = document.createElement('button');
  share.type = 'button';
  share.style.cssText = 'min-height:44px;font-weight:700;background:linear-gradient(105deg,#7335bd,#ba2363);color:white;border:0;border-radius:10px';
  const hint = document.createElement('small');
  hint.setAttribute('role', 'status');
  editor.append(label, controls, status, copy, share, hint, reset);

  let file;
  let sharing = false;
  function refreshShare() {
    share.disabled = sharing || !file || download.hidden || download.disabled || !!pending;
    const supported = file && navigator.share && navigator.canShare?.({ files: [file] });
    share.textContent = file && !supported ? 'Save PNG + copy caption' : 'Share to Instagram';
    hint.textContent = !file || download.hidden || download.disabled ? 'Finish the preview to share your post.'
      : supported ? 'Choose Instagram in the share menu. Paste the copied caption if needed.'
      : 'Open Instagram and choose the saved image, then paste your caption.';
  }
  new MutationObserver(refreshShare).observe(download, { attributes: true, attributeFilter: ['hidden', 'disabled'] });
  share.onclick = async () => {
    if (share.disabled || download.hidden || download.disabled) return;
    const text = field.value;
    const files = [file];
    const payload = { files, text };
    sharing = share.disabled = true;
    // Start both operations in the tap handler while user activation is still available.
    let clipboard;
    try {
      if (text) clipboard = navigator.clipboard?.writeText(text).then(() => true, () => false);
    } catch { /* Clipboard access can be blocked independently of sharing. */ }
    try {
      if (navigator.share && navigator.canShare?.({ files })) {
        await navigator.share(navigator.canShare(payload) ? payload : { files });
      } else {
        download.click();
      }
      const copied = await clipboard;
      if (file === files[0] && text === field.value && text) {
        hint.textContent = copied ? 'Caption copied. Paste it into Instagram if needed.' : 'Use Copy caption if Instagram leaves the caption blank.';
      }
    } catch (error) {
      hint.textContent = error.name === 'AbortError' ? 'Sharing cancelled.' : 'Sharing unavailable. Use Download PNG and Copy caption.';
    } finally {
      sharing = false;
      share.disabled = !file || download.hidden || download.disabled || !!pending;
    }
  };

  let suggestion = '';
  let timer;
  let pending;
  let body = [];
  let terms = [];
  function cancel() {
    pending?.abort();
    pending = null;
    refreshShare();
    ask.disabled = !suggestion;
    ask.textContent = 'Ask AI';
    status.hidden = true;
  }
  keywords.addEventListener('input', cancel);
  ask.onclick = async () => {
    const controller = pending = new AbortController();
    refreshShare();
    ask.disabled = true;
    ask.textContent = 'Writing…';
    status.hidden = true;
    const timeout = setTimeout(() => controller.abort(), 20000);
    const custom = keywords.value.split(',').map(word => word.trim().replace(/^#+/, '')).filter(Boolean);
    try {
      const response = await fetch('/api/instagram-caption', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post: body.join('\n\n').slice(0, 2200), keywords: keywords.value.trim() }),
        signal: controller.signal
      });
      const result = await response.json();
      if (pending !== controller) return;
      if (!response.ok || !result.caption) throw new Error();
      const source = body.find(line => line.startsWith('Via '));
      const lines = editor.classList.contains('post-fields') ? [...body, result.caption] : [result.caption, source];
      field.value = format(lines.filter(Boolean), [...new Set([...custom, ...terms])]);
      sync();
    } catch {
      if (pending !== controller) return;
      status.textContent = 'Could not generate a caption. Your draft is safe. Try again.';
      status.hidden = false;
    } finally {
      clearTimeout(timeout);
      if (pending === controller) {
        pending = null;
        refreshShare();
        ask.disabled = false;
        ask.textContent = 'Ask AI';
      }
    }
  };
  function sync() {
    clearTimeout(timer);
    copy.textContent = 'Copy caption';
    copy.disabled = !field.value.trim();
    reset.hidden = field.value === suggestion;
  }
  field.addEventListener('input', () => { cancel(); sync(); });
  reset.onclick = () => {
    cancel();
    field.value = suggestion;
    sync();
  };
  copy.onclick = async () => {
    const text = field.value;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (text !== field.value) return;
      field.focus();
      field.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch {}
      if (!copied) {
        copy.textContent = 'Text selected — choose Copy';
        return;
      }
    }
    if (text !== field.value) return;
    copy.textContent = 'Copied ✓';
    timer = setTimeout(sync, 2000);
  };
  function format(body, terms) {
    const tags = terms.map(term => term.replace(/[^\p{L}\p{M}\p{N}_]/gu, ''))
      .filter(tag => tag && tag.length <= 48).slice(0, 5).map(tag => '#' + tag);
    return [...body, terms.length && '[' + terms.join(', ') + ']', tags.join(' ')].filter(Boolean).join('\n\n').slice(0, field.maxLength);
  }
  function suggest(parts, defaults, fresh = false) {
    terms = [...new Set(defaults.filter(Boolean).map(word => word.trim()).filter(Boolean))];
    body = [...new Set(parts.filter(Boolean).map(part => part.trim()).filter(Boolean))];
    const next = format(body, terms);
    if (!fresh && next === suggestion) return;
    if (fresh || field.value === suggestion) field.value = next;
    suggestion = next;
    if (fresh) keywords.value = '';
    cancel();
    sync();
  }
  suggest.image = (blob, name) => {
    file = blob && new File([blob], name, { type: 'image/png' });
    refreshShare();
  };
  refreshShare();
  return suggest;
}
