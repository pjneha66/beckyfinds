import {
  loadImageFromFile,
  canvasToBlob,
  processCropResizeCompress,
  renderPassportTile,
  renderPassportSheet,
  renderBeautifier,
  type AspectPreset,
  type LoadedImage,
  type OutputFormat,
  type PassportPresetId,
} from './tools/canvas';

type ToolId = 'compress' | 'passport' | 'beautify' | 'bg-remove' | 'magic-eraser' | 'upscale';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const state = {
  tool: 'compress' as ToolId,
  files: [] as File[],
  activeIndex: 0,
  loaded: null as LoadedImage | null,
  revision: 0,
  fileRequest: 0,
  editedBlob: null as Blob | null,
  rotateDeg: 0,
  flipX: false,
  targetKb: 100,
  gradient: 'sunset' as 'sunset' | 'ocean' | 'emerald' | 'obsidian' | 'parchment',
  sliderPct: 50,
  compareOriginalOnly: false,
  strokes: [] as Array<Array<{ x: number; y: number; r: number }>>,
  aiWorker: null as Worker | null,
  aiReqId: 0,
  aiPending: new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void; onProgress?: (pct: number, label: string) => void }>(),
};

const dropzone = $<HTMLDivElement>('dropzone');
const fileInput = $<HTMLInputElement>('file-input');
const emptyState = $<HTMLDivElement>('empty-state');
const stageActive = $<HTMLDivElement>('stage-active');
const beforeCanvas = $<HTMLCanvasElement>('before-canvas');
const afterCanvas = $<HTMLCanvasElement>('after-canvas');
const afterLayer = $<HTMLDivElement>('after-layer');
const maskCanvas = $<HTMLCanvasElement>('mask-canvas');
const sliderHandle = $<HTMLDivElement>('slider-handle');
const compareWrap = $<HTMLDivElement>('compare-wrap');

const metaFilename = $<HTMLSpanElement>('meta-filename');
const metaDims = $<HTMLSpanElement>('meta-dims');
const metaSize = $<HTMLSpanElement>('meta-size');
const exportDims = $<HTMLSpanElement>('export-dims');
const exportKb = $<HTMLSpanElement>('export-kb');
const downloadBtn = $<HTMLButtonElement>('download-btn');
const applyBatchBtn = $<HTMLButtonElement>('apply-batch-btn');
const batchCountBadge = $<HTMLSpanElement>('batch-count-badge');
const batchExportZipBtn = $<HTMLButtonElement>('batch-export-zip-btn');
const batchList = $<HTMLUListElement>('batch-list');

const aiProgressBar = $<HTMLDivElement>('ai-progress-bar');
const aiProgressLabel = $<HTMLSpanElement>('ai-progress-label');
const aiProgressPct = $<HTMLSpanElement>('ai-progress-pct');
const aiProgressFill = $<HTMLDivElement>('ai-progress-fill');

const aiCacheBadge = $<HTMLSpanElement>('ai-cache-badge');
const offlineCacheStatus = $<HTMLElement>('offline-cache-status');
const offlineProgressWrap = $<HTMLDivElement>('offline-progress-wrap');
const offlineProgressLabel = $<HTMLSpanElement>('offline-progress-label');
const offlineProgressPct = $<HTMLSpanElement>('offline-progress-pct');
const offlineProgressFill = $<HTMLDivElement>('offline-progress-fill');

function showToast(msg: string) {
  const t = $<HTMLDivElement>('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  window.clearTimeout((showToast as any)._t);
  (showToast as any)._t = window.setTimeout(() => t.classList.add('hidden'), 2800);
}

function drawCanvasToDisplay(src: HTMLCanvasElement | ImageBitmap, dest: HTMLCanvasElement) {
  dest.width = src.width;
  dest.height = src.height;
  const ctx = dest.getContext('2d')!;
  ctx.clearRect(0, 0, dest.width, dest.height);
  ctx.drawImage(src, 0, 0);
}

function updateSlider(pct: number) {
  state.sliderPct = Math.max(0, Math.min(100, pct));
  const p = state.compareOriginalOnly ? 100 : state.tool === 'magic-eraser' ? 0 : state.sliderPct;
  afterLayer.style.clipPath = `inset(0 0 0 ${p}%)`;
  sliderHandle.style.left = `${p}%`;
  sliderHandle.setAttribute('aria-valuenow', String(Math.round(p)));
}

function updateBatchUI() {
  batchCountBadge.textContent = String(state.files.length);
  const supportsBatch = ['compress', 'passport', 'beautify'].includes(state.tool);
  applyBatchBtn.disabled = batchExportZipBtn.disabled = !supportsBatch || !state.files.length;
  applyBatchBtn.title = supportsBatch ? '' : 'Batch ZIP supports Crop, Passport and Beautifier';
  batchList.innerHTML = '';
  state.files.forEach((f, idx) => {
    const li = document.createElement('li');
    li.className = 'batch-item';
    const nameSpan = document.createElement('span');
    nameSpan.textContent = `${f.name} (${Math.round(f.size / 1024)} KB)`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost btn-xs';
    btn.textContent = idx === state.activeIndex ? 'Active' : 'Open';
    btn.addEventListener('click', () => {
      void activateFile(idx);
      $('batch-modal').classList.add('hidden');
    });
    li.append(nameSpan, btn);
    batchList.appendChild(li);
  });
}

async function activateFile(index: number) {
  const file = state.files[index];
  if (!file) return;
  const request = ++state.fileRequest;
  try {
    const loaded = await loadImageFromFile(file);
    if (request !== state.fileRequest) {
      loaded.bitmap.close();
      return;
    }
    state.loaded?.bitmap.close();
    state.loaded = loaded;
    state.activeIndex = index;
  } catch (err) {
    if (request !== state.fileRequest) return;
    state.files.splice(index, 1);
    if (state.activeIndex > index) state.activeIndex--;
    updateBatchUI();
    showToast(`Failed to load ${file.name}: ${(err as Error).message}`);
    return;
  }

  emptyState.classList.add('hidden');
  stageActive.classList.remove('hidden');

  metaFilename.textContent = file.name;
  metaDims.textContent = `${state.loaded.width} × ${state.loaded.height}`;
  metaSize.textContent = `${(file.size / 1024).toFixed(1)} KB`;

  drawCanvasToDisplay(state.loaded.bitmap, beforeCanvas);
  maskCanvas.width = state.loaded.width;
  maskCanvas.height = state.loaded.height;
  maskCanvas.style.width = `min(100%, ${100 * state.loaded.width / state.loaded.height}cqh)`;
  state.strokes = [];
  redrawMask();

  updateBatchUI();
  await renderCurrentTool();
}

async function ingestFiles(files: FileList | File[]) {
  const valid = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!valid.length) {
    showToast('Please drop or select image files (JPG, PNG, WebP, HEIC).');
    return;
  }
  state.files = [...state.files, ...valid];
  await activateFile(state.files.length - valid.length);
}

function getCompressOptions() {
  const aspect = $<HTMLSelectElement>('aspect-select').value as AspectPreset;
  const wVal = Number($<HTMLInputElement>('resize-width').value) || undefined;
  const hVal = Number($<HTMLInputElement>('resize-height').value) || undefined;
  const format = $<HTMLSelectElement>('output-format').value as OutputFormat;
  const quality = Number($<HTMLInputElement>('quality-range').value) / 100;
  const targetKb = Number($<HTMLInputElement>('target-kb-input').value) || 0;
  return {
    aspect,
    targetWidth: wVal,
    targetHeight: hVal,
    rotateDeg: state.rotateDeg,
    flipH: state.flipX,
    flipV: false,
    format,
    quality,
    targetKb: targetKb > 0 ? targetKb : undefined,
  };
}

function getPassportOptions() {
  return {
    preset: $<HTMLSelectElement>('passport-preset').value as PassportPresetId,
    zoom: Number($<HTMLInputElement>('passport-zoom').value),
    panX: Number($<HTMLInputElement>('passport-pan-x').value),
    panY: Number($<HTMLInputElement>('passport-pan-y').value),
    bgColor: $<HTMLSelectElement>('passport-bg').value === 'original' ? '#ffffff' : $<HTMLSelectElement>('passport-bg').value,
    showGuide: $<HTMLInputElement>('passport-oval').checked,
  };
}

function getBeautifierOptions() {
  return {
    background: state.gradient,
    padding: Number($<HTMLInputElement>('beautify-padding').value),
    radius: Number($<HTMLInputElement>('beautify-radius').value),
    shadow: Number($<HTMLInputElement>('beautify-shadow').value),
    macDots: $<HTMLInputElement>('beautify-chrome').checked,
    caption: $<HTMLInputElement>('beautify-caption').value,
    ratio: $<HTMLSelectElement>('beautify-ratio').value as 'auto' | '16:9' | '1:1' | '4:5' | '9:16',
  };
}

function beginEdit() {
  state.editedBlob = null;
  downloadBtn.disabled = true;
  hideStageProgress();
  return ++state.revision;
}

async function renderCurrentTool() {
  if (!state.loaded) return;
  const revision = beginEdit();
  try {
    await renderPreview(revision);
  } catch (err) {
    if (revision === state.revision) showToast((err as Error).message);
  }
}

async function renderPreview(revision: number) {
  if (!state.loaded) return;
  const toolAtStart = state.tool;

  if (toolAtStart === 'compress') {
    const res = await processCropResizeCompress(state.loaded, getCompressOptions());
    if (revision !== state.revision) return;
    state.editedBlob = res.blob;
    drawCanvasToDisplay(res.canvas, afterCanvas);
    exportDims.textContent = `${res.width} × ${res.height}`;
    exportKb.textContent = `${(res.blob.size / 1024).toFixed(1)} KB`;
    downloadBtn.disabled = false;
  } else if (state.tool === 'passport') {
    const opts = getPassportOptions();
    const showOval = $<HTMLInputElement>('passport-oval').checked;
    const cutLines = $<HTMLInputElement>('passport-cutlines').checked;
    const sheetType = $<HTMLSelectElement>('passport-sheet').value as 'single' | '4x6' | 'a4';
    const tileWithGuide = renderPassportTile(state.loaded.bitmap, opts, showOval);
    const tileClean = renderPassportTile(state.loaded.bitmap, opts, false);

    const previewCanvas = sheetType === 'single' ? tileWithGuide : renderPassportSheet(tileClean, sheetType, cutLines);
    const exportCanvas = sheetType === 'single' ? tileClean : renderPassportSheet(tileClean, sheetType, cutLines);
    const blob = await canvasToBlob(exportCanvas, 'image/jpeg', 0.94);
    if (revision !== state.revision) return;

    state.editedBlob = blob;
    drawCanvasToDisplay(previewCanvas, afterCanvas);
    exportDims.textContent = `${exportCanvas.width} × ${exportCanvas.height} (300 DPI)`;
    exportKb.textContent = `${(blob.size / 1024).toFixed(1)} KB`;
    downloadBtn.disabled = false;
  } else if (state.tool === 'beautify') {
    const canvas = renderBeautifier(state.loaded, getBeautifierOptions());
    const blob = await canvasToBlob(canvas, 'image/png', 0.95);
    if (revision !== state.revision) return;
    state.editedBlob = blob;
    drawCanvasToDisplay(canvas, afterCanvas);
    exportDims.textContent = `${canvas.width} × ${canvas.height}`;
    exportKb.textContent = `${(blob.size / 1024).toFixed(1)} KB`;
    downloadBtn.disabled = false;
  } else {
    drawCanvasToDisplay(state.loaded.bitmap, afterCanvas);
    exportDims.textContent = `${state.loaded.width} × ${state.loaded.height}`;
    exportKb.textContent = 'Run AI tool';
    downloadBtn.disabled = true;
  }
}

function setTool(tool: ToolId) {
  if (state.tool === tool) return;
  state.tool = tool;
  updateSlider(state.sliderPct);
  document.querySelectorAll('#slider-handle, .compare-label').forEach(el =>
    el.classList.toggle('hidden', tool === 'magic-eraser')
  );
  updateBatchUI();
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.tool === tool);
    b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
  });
  document.querySelectorAll<HTMLElement>('.tool-pane').forEach((p) => {
    p.classList.toggle('hidden', p.dataset.pane !== tool);
  });
  maskCanvas.classList.toggle('hidden', tool !== 'magic-eraser');
  void renderCurrentTool();
}

function getAiWorker(): Worker {
  if (!state.aiWorker) {
    state.aiWorker = new Worker(new URL('./workers/ai.worker.ts', import.meta.url), { type: 'module' });
    state.aiWorker.onerror = () => {
      for (const entry of state.aiPending.values()) entry.reject(new Error('Could not start the AI worker. Please retry.'));
      state.aiPending.clear();
      state.aiWorker?.terminate();
      state.aiWorker = null;
    };
    state.aiWorker.onmessage = (e: MessageEvent) => {
      const msg = e.data;
      const entry = state.aiPending.get(msg.id);
      if (!entry) return;
      if (msg.type === 'progress') {
        entry.onProgress?.(msg.pct ?? 0, msg.label ?? 'Processing...');
      } else if (msg.type === 'done') {
        state.aiPending.delete(msg.id);
        entry.resolve(msg);
      } else if (msg.type === 'error') {
        state.aiPending.delete(msg.id);
        entry.reject(new Error(msg.error || 'AI worker error'));
      }
    };
  }
  return state.aiWorker;
}

function runAiTask(
  task: string,
  payload: unknown,
  onProgress?: (pct: number, label: string) => void
): Promise<any> {
  const id = ++state.aiReqId;
  const worker = getAiWorker();
  return new Promise((resolve, reject) => {
    state.aiPending.set(id, { resolve, reject, onProgress });
    worker.postMessage({ id, task, payload });
  });
}

function getLoadedImageData(): ImageData {
  if (!state.loaded) throw new Error('No image loaded');
  const c = document.createElement('canvas');
  c.width = state.loaded.width;
  c.height = state.loaded.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(state.loaded.bitmap, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

function showStageProgress(pct: number, label: string) {
  aiProgressBar.classList.remove('hidden');
  aiProgressLabel.textContent = label;
  aiProgressPct.textContent = `${Math.round(pct)}%`;
  aiProgressFill.style.width = `${Math.round(pct)}%`;
}

function hideStageProgress() {
  aiProgressBar.classList.add('hidden');
}

async function handleBgRemove() {
  if (!state.loaded) return;
  const revision = beginEdit();
  const imgData = getLoadedImageData();
  try {
    showStageProgress(5, 'Loading local AI...');
    const res = await runAiTask(
      'bg-remove',
      { rgba: imgData.data, width: imgData.width, height: imgData.height },
      (pct, label) => { if (state.revision === revision) showStageProgress(pct, label); }
    );
    if (state.revision !== revision) return;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = res.width;
    outCanvas.height = res.height;
    const ctx = outCanvas.getContext('2d')!;
    const mode = $<HTMLSelectElement>('bg-replace-mode').value;

    if (mode === 'blur') {
      ctx.filter = 'blur(14px)';
      ctx.drawImage(state.loaded.bitmap, 0, 0);
      ctx.filter = 'none';
    } else if (mode !== 'transparent') {
      ctx.fillStyle = mode;
      ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    }

    const fgCanvas = document.createElement('canvas');
    fgCanvas.width = res.width;
    fgCanvas.height = res.height;
    const fgCtx = fgCanvas.getContext('2d')!;
    const fgData = fgCtx.createImageData(res.width, res.height);
    const alpha: Uint8ClampedArray = res.alpha;
    for (let i = 0; i < res.width * res.height; i++) {
      fgData.data[i * 4] = imgData.data[i * 4];
      fgData.data[i * 4 + 1] = imgData.data[i * 4 + 1];
      fgData.data[i * 4 + 2] = imgData.data[i * 4 + 2];
      fgData.data[i * 4 + 3] = alpha[i];
    }
    fgCtx.putImageData(fgData, 0, 0);
    ctx.drawImage(fgCanvas, 0, 0);

    const blob = await canvasToBlob(outCanvas, mode === 'transparent' ? 'image/png' : 'image/jpeg', 0.94);
    if (state.revision !== revision) return;
    state.editedBlob = blob;
    drawCanvasToDisplay(outCanvas, afterCanvas);
    exportDims.textContent = `${outCanvas.width} × ${outCanvas.height}`;
    exportKb.textContent = `${(blob.size / 1024).toFixed(1)} KB`;
    downloadBtn.disabled = false;
    await refreshCacheStatus();
  } catch (err) {
    if (state.revision === revision) showToast((err as Error).message);
  } finally {
    if (state.revision === revision) hideStageProgress();
  }
}

function redrawMask() {
  maskCanvas.style.opacity = '1';
  if (state.tool === 'magic-eraser') beginEdit();
  const ctx = maskCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
  for (const stroke of state.strokes) {
    for (const pt of stroke) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

async function handleMagicEraser() {
  if (!state.loaded) return;
  if (!state.strokes.length) {
    showToast('Paint over the object you want to erase first.');
    return;
  }
  const revision = beginEdit();
  const imgData = getLoadedImageData();
  const mctx = maskCanvas.getContext('2d')!;
  const mData = mctx.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data;
  const mask = new Uint8Array(maskCanvas.width * maskCanvas.height);
  for (let i = 0; i < mask.length; i++) {
    mask[i] = mData[i * 4 + 3] > 20 ? 1 : 0;
  }

  try {
    showStageProgress(15, 'Inpainting masked pixels...');
    const res = await runAiTask(
      'magic-eraser',
      { rgba: imgData.data, mask, width: imgData.width, height: imgData.height },
      (pct, label) => { if (state.revision === revision) showStageProgress(pct, label); }
    );
    if (state.revision !== revision) return;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = res.width;
    outCanvas.height = res.height;
    const ctx = outCanvas.getContext('2d')!;
    const outImg = new ImageData(new Uint8ClampedArray(res.rgba), res.width, res.height);
    ctx.putImageData(outImg, 0, 0);

    const blob = await canvasToBlob(outCanvas, 'image/png', 0.95);
    if (state.revision !== revision) return;
    maskCanvas.style.opacity = '0';
    state.editedBlob = blob;
    drawCanvasToDisplay(outCanvas, afterCanvas);
    exportDims.textContent = `${outCanvas.width} × ${outCanvas.height}`;
    exportKb.textContent = `${(blob.size / 1024).toFixed(1)} KB`;
    downloadBtn.disabled = false;
  } catch (err) {
    if (state.revision === revision) showToast((err as Error).message);
  } finally {
    if (state.revision === revision) hideStageProgress();
  }
}

async function handleUpscale() {
  if (!state.loaded) return;
  const revision = beginEdit();
  const imgData = getLoadedImageData();
  const scale = Number($<HTMLSelectElement>('upscale-factor').value) === 4 ? 4 : 2;
  try {
    showStageProgress(10, `Upscaling ${scale}× locally...`);
    const res = await runAiTask(
      'upscale',
      { rgba: imgData.data, width: imgData.width, height: imgData.height, scale },
      (pct, label) => { if (state.revision === revision) showStageProgress(pct, label); }
    );
    if (state.revision !== revision) return;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = res.width;
    outCanvas.height = res.height;
    const ctx = outCanvas.getContext('2d')!;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(res.rgba), res.width, res.height), 0, 0);
    const blob = await canvasToBlob(outCanvas, 'image/png', 0.95);
    if (state.revision !== revision) return;
    state.editedBlob = blob;
    drawCanvasToDisplay(outCanvas, afterCanvas);
    exportDims.textContent = `${outCanvas.width} × ${outCanvas.height}`;
    exportKb.textContent = `${(blob.size / 1024).toFixed(1)} KB`;
    downloadBtn.disabled = false;
  } catch (err) {
    if (state.revision === revision) showToast((err as Error).message);
  } finally {
    if (state.revision === revision) hideStageProgress();
  }
}

async function refreshCacheStatus() {
  if (!('caches' in window)) return;
  try {
    const cache = await caches.open('edit-flocks-ai-v1');
    const keys = await cache.keys();
    if (keys.length > 0) {
      aiCacheBadge.textContent = 'Cached';
      aiCacheBadge.classList.remove('badge-muted');
      offlineCacheStatus.textContent = `Ready offline (${keys.length} cached files)`;
    } else {
      aiCacheBadge.textContent = '0 MB';
      aiCacheBadge.classList.add('badge-muted');
      offlineCacheStatus.textContent = 'Not cached yet';
    }
  } catch {
    // ignore
  }
}

async function processBatchZip() {
  if (!state.files.length) return;
  const tool = state.tool;
  if (!['compress', 'passport', 'beautify'].includes(tool)) return;
  const { zipSync } = await import('fflate');
  const entries: Record<string, Uint8Array> = {};

  for (let i = 0; i < state.files.length; i++) {
    const f = state.files[i];
    const loaded = await loadImageFromFile(f);
    let blob: Blob;
    let ext = 'jpg';

    if (tool === 'beautify') {
      const c = renderBeautifier(loaded, getBeautifierOptions());
      blob = await canvasToBlob(c, 'image/png', 0.95);
      ext = 'png';
    } else if (tool === 'passport') {
      const tile = renderPassportTile(loaded.bitmap, getPassportOptions(), false);
      const sheetType = $<HTMLSelectElement>('passport-sheet').value as 'single' | '4x6' | 'a4';
      const cutLines = $<HTMLInputElement>('passport-cutlines').checked;
      const out = sheetType === 'single' ? tile : renderPassportSheet(tile, sheetType, cutLines);
      blob = await canvasToBlob(out, 'image/jpeg', 0.94);
      ext = 'jpg';
    } else {
      const opts = getCompressOptions();
      const res = await processCropResizeCompress(loaded, opts);
      blob = res.blob;
      ext = opts.format === 'image/png' ? 'png' : opts.format === 'image/webp' ? 'webp' : 'jpg';
    }

    loaded.bitmap.close();
    const base = f.name.replace(/\.[^.]+$/, '');
    entries[`${base}-${i + 1}.${ext}`] = new Uint8Array(await blob.arrayBuffer());
  }

  const zipped = zipSync(entries, { level: 6 });
  const zipBlob = new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `edit-flocks-batch-${Date.now()}.zip`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Exported ${state.files.length} files to .zip`);
}

function loadSamplePhoto() {
  const c = document.createElement('canvas');
  c.width = 900;
  c.height = 675;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(0.55, '#0ea5e9');
  grad.addColorStop(1, '#10b981');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Portrait silhouette + geometric backdrop
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(450, 240, 86, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.ellipse(450, 490, 175, 190, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Edit Flocks Sample', 36, 54);

  c.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], 'sample-portrait.jpg', { type: 'image/jpeg' });
    void ingestFiles([file]);
  }, 'image/jpeg', 0.92);
}

function wireEvents() {
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => setTool(btn.dataset.tool as ToolId));
  });

  $('pick-files-btn').addEventListener('click', () => fileInput.click());
  $('change-photo-btn').addEventListener('click', () => fileInput.click());
  $('batch-add-more-btn').addEventListener('click', () => fileInput.click());
  $('load-sample-btn').addEventListener('click', loadSamplePhoto);

  fileInput.addEventListener('change', () => {
    if (fileInput.files?.length) void ingestFiles(fileInput.files);
    fileInput.value = '';
  });

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    if (e.dataTransfer?.files?.length) void ingestFiles(e.dataTransfer.files);
  });

  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.files;
    if (items?.length) void ingestFiles(items);
  });

  // Slider drag
  let dragging = false;
  const moveSlider = (clientX: number) => {
    const rect = compareWrap.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    updateSlider(pct);
  };
  sliderHandle.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    updateSlider(state.sliderPct + (e.key === 'ArrowLeft' ? -5 : 5));
  });
  sliderHandle.addEventListener('pointerdown', (e) => {
    dragging = true;
    sliderHandle.setPointerCapture(e.pointerId);
    moveSlider(e.clientX);
  });
  sliderHandle.addEventListener('pointermove', (e) => {
    if (dragging) moveSlider(e.clientX);
  });
  sliderHandle.addEventListener('pointerup', () => {
    dragging = false;
  });

  const quickCompareBtn = $('quick-compare-btn');
  quickCompareBtn.addEventListener('click', () => {
    state.compareOriginalOnly = !state.compareOriginalOnly;
    quickCompareBtn.setAttribute('aria-pressed', String(state.compareOriginalOnly));
    updateSlider(state.sliderPct);
  });

  // Compress controls
  ['aspect-select', 'resize-width', 'resize-height', 'output-format', 'target-kb-input', 'quality-range'].forEach(
    (id) => {
      $(id).addEventListener('input', () => {
        if (id === 'quality-range') {
          $('quality-val').textContent = `${$<HTMLInputElement>('quality-range').value}%`;
        }
        void renderCurrentTool();
      });
    }
  );

  document.querySelectorAll<HTMLButtonElement>('.chip-btn[data-kb]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chip-btn[data-kb]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      $<HTMLInputElement>('target-kb-input').value = btn.dataset.kb || '0';
      void renderCurrentTool();
    });
  });

  $('rotate-left-btn').addEventListener('click', () => {
    state.rotateDeg = (state.rotateDeg + 270) % 360;
    void renderCurrentTool();
  });
  $('rotate-right-btn').addEventListener('click', () => {
    state.rotateDeg = (state.rotateDeg + 90) % 360;
    void renderCurrentTool();
  });
  $('flip-x-btn').addEventListener('click', () => {
    state.flipX = !state.flipX;
    void renderCurrentTool();
  });

  // Passport controls
  ['passport-preset', 'passport-zoom', 'passport-bg', 'passport-pan-x', 'passport-pan-y', 'passport-oval', 'passport-cutlines', 'passport-sheet'].forEach(
    (id) => {
      $(id).addEventListener('input', () => {
        if (id === 'passport-zoom') {
          $('passport-zoom-val').textContent = `${Number($<HTMLInputElement>('passport-zoom').value).toFixed(2)}×`;
        }
        void renderCurrentTool();
      });
    }
  );

  // Beautifier controls
  document.querySelectorAll<HTMLButtonElement>('.swatch-btn[data-grad]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.swatch-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.gradient = btn.dataset.grad as any;
      void renderCurrentTool();
    });
  });

  ['beautify-padding', 'beautify-radius', 'beautify-shadow', 'beautify-ratio', 'beautify-chrome', 'beautify-caption'].forEach(
    (id) => {
      $(id).addEventListener('input', () => {
        $('beautify-padding-val').textContent = `${$<HTMLInputElement>('beautify-padding').value}px`;
        $('beautify-radius-val').textContent = `${$<HTMLInputElement>('beautify-radius').value}px`;
        $('beautify-shadow-val').textContent = $<HTMLInputElement>('beautify-shadow').value;
        void renderCurrentTool();
      });
    }
  );

  // AI Tools
  $('run-bg-remove-btn').addEventListener('click', () => void handleBgRemove());
  $('run-eraser-btn').addEventListener('click', () => void handleMagicEraser());
  $('run-upscale-btn').addEventListener('click', () => void handleUpscale());

  // Brush canvas
  let painting = false;
  let activeStroke: Array<{ x: number; y: number; r: number }> = [];
  const toCanvasPoint = (e: PointerEvent) => {
    const rect = maskCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * maskCanvas.width,
      y: ((e.clientY - rect.top) / rect.height) * maskCanvas.height,
      r: (Number($<HTMLInputElement>('brush-size').value) * maskCanvas.width) / rect.width,
    };
  };
  maskCanvas.addEventListener('pointerdown', (e) => {
    painting = true;
    maskCanvas.setPointerCapture(e.pointerId);
    activeStroke = [toCanvasPoint(e)];
    state.strokes.push(activeStroke);
    redrawMask();
  });
  maskCanvas.addEventListener('pointermove', (e) => {
    if (!painting) return;
    activeStroke.push(toCanvasPoint(e));
    redrawMask();
  });
  maskCanvas.addEventListener('lostpointercapture', () => {
    painting = false;
  });
  $('brush-size').addEventListener('input', () => {
    $('brush-size-val').textContent = `${$<HTMLInputElement>('brush-size').value}px`;
  });
  $('eraser-undo-btn').addEventListener('click', () => {
    state.strokes.pop();
    redrawMask();
  });
  $('eraser-clear-btn').addEventListener('click', () => {
    state.strokes = [];
    redrawMask();
  });

  // Download & Batch
  downloadBtn.addEventListener('click', () => {
    if (!state.editedBlob) return;
    const ext = state.editedBlob.type === 'image/png' ? 'png' : state.editedBlob.type === 'image/webp' ? 'webp' : 'jpg';
    const url = URL.createObjectURL(state.editedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edit-flocks-${state.tool}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  });

  const exportBatch = () => processBatchZip().catch(err => showToast(`Batch export failed: ${err.message}`));
  applyBatchBtn.addEventListener('click', exportBatch);
  batchExportZipBtn.addEventListener('click', exportBatch);

  // Drawers
  $('open-offline-ai').addEventListener('click', () => {
    $('offline-ai-modal').classList.remove('hidden');
    void refreshCacheStatus();
  });
  $('close-offline-ai').addEventListener('click', () => $('offline-ai-modal').classList.add('hidden'));
  $('toggle-batch-drawer').addEventListener('click', () => $('batch-modal').classList.remove('hidden'));
  $('close-batch-modal').addEventListener('click', () => $('batch-modal').classList.add('hidden'));

  $('download-all-ai-btn').addEventListener('click', async () => {
    offlineProgressWrap.classList.remove('hidden');
    try {
      await runAiTask('cache-all', {}, (pct, label) => {
        offlineProgressLabel.textContent = label;
        offlineProgressPct.textContent = `${Math.round(pct)}%`;
        offlineProgressFill.style.width = `${Math.round(pct)}%`;
      });
      await refreshCacheStatus();
      showToast('AI weights cached for offline use.');
    } catch (err) {
      showToast((err as Error).message);
    }
  });

  $('clear-ai-cache-btn').addEventListener('click', async () => {
    await runAiTask('clear-cache', {});
    await refreshCacheStatus();
    showToast('AI cache cleared.');
  });
}

wireEvents();
updateSlider(50);
void refreshCacheStatus();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
