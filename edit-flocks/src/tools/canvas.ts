export type AspectPreset = 'free' | '1:1' | '4:5' | '16:9' | '9:16' | '3:2';
export type OutputFormat = 'image/jpeg' | 'image/webp' | 'image/png';
export type PassportPresetId = 'india' | 'us' | 'eu' | 'pan';

export interface PassportPreset {
  id: PassportPresetId;
  label: string;
  sizeLabel: string;
  widthPx: number;
  heightPx: number;
}

export const PASSPORT_PRESETS: Record<PassportPresetId, PassportPreset> = {
  india: { id: 'india', label: 'India Passport / Visa', sizeLabel: '35×45 mm', widthPx: 413, heightPx: 531 },
  us: { id: 'us', label: 'US Passport / Visa', sizeLabel: '2×2 in', widthPx: 600, heightPx: 600 },
  eu: { id: 'eu', label: 'UK / EU Schengen', sizeLabel: '35×45 mm', widthPx: 413, heightPx: 531 },
  pan: { id: 'pan', label: 'PAN / Aadhaar', sizeLabel: '25×35 mm', widthPx: 295, heightPx: 413 },
};

export interface LoadedImage {
  name: string;
  originalBytes: number;
  width: number;
  height: number;
  bitmap: ImageBitmap;
}

export async function loadImageFromFile(file: File): Promise<LoadedImage> {
  const lower = file.name.toLowerCase();
  let sourceBlob: Blob = file;
  if (lower.endsWith('.heic') || lower.endsWith('.heif') || file.type === 'image/heic' || file.type === 'image/heif') {
    const heic2any = (await import('heic2any')).default;
    const converted = await heic2any({ blob: file, toType: 'image/png', quality: 0.92 });
    sourceBlob = Array.isArray(converted) ? converted[0] : converted;
  }
  const bitmap = await createImageBitmap(sourceBlob);
  return {
    name: file.name.replace(/\.(heic|heif)$/i, '.png'),
    originalBytes: file.size,
    width: bitmap.width,
    height: bitmap.height,
    bitmap,
  };
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: OutputFormat, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas export failed.'))),
      type,
      quality
    );
  });
}

export interface CropCompressOptions {
  aspect: AspectPreset;
  rotateDeg: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  targetWidth?: number;
  targetHeight?: number;
  format: OutputFormat;
  targetKb?: number; // 0 or undefined = high quality
  quality: number; // 0.1 - 1.0
}

function aspectRatioValue(aspect: AspectPreset): number | null {
  switch (aspect) {
    case '1:1': return 1;
    case '4:5': return 4 / 5;
    case '16:9': return 16 / 9;
    case '9:16': return 9 / 16;
    case '3:2': return 3 / 2;
    default: return null;
  }
}

export async function processCropResizeCompress(
  img: LoadedImage,
  opts: CropCompressOptions
): Promise<{ blob: Blob; canvas: HTMLCanvasElement; width: number; height: number }> {
  const rotated90 = opts.rotateDeg === 90 || opts.rotateDeg === 270;
  const baseW = rotated90 ? img.height : img.width;
  const baseH = rotated90 ? img.width : img.height;

  const oriented = document.createElement('canvas');
  oriented.width = baseW;
  oriented.height = baseH;
  const octx = oriented.getContext('2d')!;
  octx.save();
  octx.translate(baseW / 2, baseH / 2);
  octx.rotate((opts.rotateDeg * Math.PI) / 180);
  octx.scale(opts.flipH ? -1 : 1, opts.flipV ? -1 : 1);
  octx.drawImage(img.bitmap, -img.width / 2, -img.height / 2);
  octx.restore();

  const ratio = aspectRatioValue(opts.aspect);
  let sx = 0;
  let sy = 0;
  let sw = baseW;
  let sh = baseH;
  if (ratio) {
    const current = baseW / baseH;
    if (current > ratio) {
      sw = Math.round(baseH * ratio);
      sx = Math.round((baseW - sw) / 2);
    } else {
      sh = Math.round(baseW / ratio);
      sy = Math.round((baseH - sh) / 2);
    }
  }

  let outW = opts.targetWidth && opts.targetWidth > 0 ? opts.targetWidth : sw;
  let outH = opts.targetHeight && opts.targetHeight > 0 ? opts.targetHeight : sh;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d')!;
  if (opts.format === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.drawImage(oriented, sx, sy, sw, sh, 0, 0, outW, outH);

  if (!opts.targetKb || opts.targetKb <= 0) {
    const blob = await canvasToBlob(outCanvas, opts.format, opts.quality);
    return { blob, canvas: outCanvas, width: outW, height: outH };
  }

  const targetBytes = opts.targetKb * 1024;
  if (opts.format === 'image/png') {
    let blob = await canvasToBlob(outCanvas, 'image/png');
    // PNG ignores quality param; downscale iteratively if over targetBytes
    let scale = 0.85;
    while (blob.size > targetBytes && scale >= 0.25) {
      const scaled = document.createElement('canvas');
      scaled.width = Math.max(32, Math.round(outW * scale));
      scaled.height = Math.max(32, Math.round(outH * scale));
      scaled.getContext('2d')!.drawImage(outCanvas, 0, 0, scaled.width, scaled.height);
      blob = await canvasToBlob(scaled, 'image/png');
      if (blob.size <= targetBytes) {
        return { blob, canvas: scaled, width: scaled.width, height: scaled.height };
      }
      scale -= 0.15;
    }
    return { blob, canvas: outCanvas, width: outW, height: outH };
  }

  // Binary search quality for JPEG/WebP
  let low = 0.08;
  let high = 0.95;
  const highest = await canvasToBlob(outCanvas, opts.format, high);
  if (highest.size <= targetBytes) {
    return { blob: highest, canvas: outCanvas, width: outW, height: outH };
  }
  let bestBlob = await canvasToBlob(outCanvas, opts.format, low);
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToBlob(outCanvas, opts.format, mid);
    if (candidate.size <= targetBytes) {
      bestBlob = candidate;
      low = mid;
    } else {
      high = mid;
    }
  }
  return { blob: bestBlob, canvas: outCanvas, width: outW, height: outH };
}

export interface PassportOptions {
  preset: PassportPresetId;
  zoom: number; // 0.6 - 2.4
  panX: number; // -100 to 100
  panY: number; // -100 to 100
  bgColor: string;
  showGuide: boolean;
}

export function renderPassportTile(
  source: ImageBitmap | HTMLCanvasElement,
  opts: PassportOptions,
  includeGuide = false
): HTMLCanvasElement {
  const preset = PASSPORT_PRESETS[opts.preset];
  const canvas = document.createElement('canvas');
  canvas.width = preset.widthPx;
  canvas.height = preset.heightPx;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = opts.bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const srcW = source.width;
  const srcH = source.height;
  const coverScale = Math.max(canvas.width / srcW, canvas.height / srcH) * opts.zoom;
  const drawW = srcW * coverScale;
  const drawH = srcH * coverScale;
  const x = (canvas.width - drawW) / 2 + (opts.panX / 100) * (canvas.width * 0.4);
  const y = (canvas.height - drawH) / 2 + (opts.panY / 100) * (canvas.height * 0.4);
  ctx.drawImage(source, x, y, drawW, drawH);

  if (includeGuide && opts.showGuide) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 184, 65, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(
      canvas.width / 2,
      canvas.height * 0.44,
      canvas.width * 0.27,
      canvas.height * 0.31,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }
  return canvas;
}

export function renderPassportSheet(
  tile: HTMLCanvasElement,
  sheetType: '4x6' | 'a4',
  cutLines: boolean
): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  // 300 DPI dimensions
  sheet.width = sheetType === '4x6' ? 1800 : 2480;
  sheet.height = sheetType === '4x6' ? 1200 : 3508;
  const ctx = sheet.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, sheet.width, sheet.height);

  const margin = 48;
  const gap = 28;
  const cols = Math.max(1, Math.floor((sheet.width - margin * 2 + gap) / (tile.width + gap)));
  const rows = Math.max(1, Math.floor((sheet.height - margin * 2 + gap) / (tile.height + gap)));
  const startX = Math.round((sheet.width - (cols * tile.width + (cols - 1) * gap)) / 2);
  const startY = Math.round((sheet.height - (rows * tile.height + (rows - 1) * gap)) / 2);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = startX + c * (tile.width + gap);
      const ty = startY + r * (tile.height + gap);
      ctx.drawImage(tile, tx, ty);
      if (cutLines) {
        ctx.save();
        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(tx, ty, tile.width, tile.height);
        ctx.restore();
      }
    }
  }
  return sheet;
}

export interface BeautifierOptions {
  background: string; // preset key
  padding: number; // 24 - 160
  radius: number; // 0 - 48
  shadow: number; // 0 - 60
  macDots: boolean;
  caption: string;
  ratio: 'auto' | '16:9' | '1:1' | '4:5' | '9:16';
}

const BEAUTIFIER_BGS: Record<string, [string, string, string?]> = {
  sunset: ['#f59e0b', '#db2777', '#4f46e5'],
  ocean: ['#0ea5e9', '#2563eb', '#1e1b4b'],
  emerald: ['#10b981', '#0f766e', '#064e3b'],
  obsidian: ['#1f2937', '#111827'],
  parchment: ['#fef3c7', '#fde68a'],
};

export function renderBeautifier(img: LoadedImage, opts: BeautifierOptions): HTMLCanvasElement {
  const maxInner = 1080;
  const scale = Math.min(1, maxInner / Math.max(img.width, img.height));
  const innerW = Math.round(img.width * scale);
  const innerH = Math.round(img.height * scale);
  const titleBarH = opts.macDots ? 36 : 0;
  const captionH = opts.caption.trim() ? 52 : 0;

  let outW = innerW + opts.padding * 2;
  let outH = innerH + titleBarH + opts.padding * 2 + captionH;

  if (opts.ratio !== 'auto') {
    const [rw, rh] = opts.ratio.split(':').map(Number);
    const targetRatio = rw / rh;
    if (outW / outH > targetRatio) {
      outH = Math.round(outW / targetRatio);
    } else {
      outW = Math.round(outH * targetRatio);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d')!;

  const stops = BEAUTIFIER_BGS[opts.background] || BEAUTIFIER_BGS.sunset;
  const grad = ctx.createLinearGradient(0, 0, outW, outH);
  grad.addColorStop(0, stops[0]);
  if (stops[2]) {
    grad.addColorStop(0.5, stops[1]);
    grad.addColorStop(1, stops[2]);
  } else {
    grad.addColorStop(1, stops[1]);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, outW, outH);

  const cardW = innerW;
  const cardH = innerH + titleBarH;
  const cardX = Math.round((outW - cardW) / 2);
  const cardY = Math.round((outH - captionH - cardH) / 2);

  ctx.save();
  if (opts.shadow > 0) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = opts.shadow;
    ctx.shadowOffsetY = Math.round(opts.shadow * 0.35);
  }
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, opts.radius);
  ctx.fillStyle = '#18181b';
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, opts.radius);
  ctx.clip();
  if (opts.macDots) {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(cardX, cardY, cardW, titleBarH);
    const dotColors = ['#ef4444', '#f59e0b', '#22c55e'];
    dotColors.forEach((color, idx) => {
      ctx.beginPath();
      ctx.arc(cardX + 18 + idx * 18, cardY + titleBarH / 2, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });
  }
  ctx.drawImage(img.bitmap, cardX, cardY + titleBarH, innerW, innerH);
  ctx.restore();

  if (opts.caption.trim()) {
    ctx.save();
    ctx.fillStyle = opts.background === 'parchment' ? '#18181b' : '#ffffff';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.caption.trim(), outW / 2, outH - captionH / 2 - 6, outW - 48);
    ctx.restore();
  }

  return canvas;
}
