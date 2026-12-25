/// <reference lib="webworker" />

type TransformersModule = typeof import('@huggingface/transformers');

const AI_CACHE = 'edit-flocks-ai-v1';
const BG_MODEL = 'Xenova/modnet';

let transformersMod: TransformersModule | null = null;
let bgModelInstance: unknown = null;
let bgProcessorInstance: unknown = null;

async function getTransformers(): Promise<TransformersModule> {
  if (!transformersMod) {
    transformersMod = await import('@huggingface/transformers');
    transformersMod.env.allowLocalModels = false;
    transformersMod.env.useBrowserCache = true;
    transformersMod.env.remoteHost = `${self.location.origin}/api/hf/`;
    if (transformersMod.env.backends?.onnx?.wasm) {
      transformersMod.env.backends.onnx.wasm.wasmPaths = '/ort/';
    }
  }
  return transformersMod;
}

async function getDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = self.navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };
    if (nav.gpu && (await nav.gpu.requestAdapter())) return 'webgpu';
  } catch {
    // Fallback to WASM
  }
  return 'wasm';
}

async function loadBgRemoval(onProgress?: (pct: number, label: string) => void) {
  if (bgModelInstance && bgProcessorInstance) {
    return { model: bgModelInstance, processor: bgProcessorInstance };
  }
  const { AutoModel, AutoProcessor } = await getTransformers();
  const device = await getDevice();
  onProgress?.(10, `Initializing ${device.toUpperCase()} runtime…`);
  bgProcessorInstance = await AutoProcessor.from_pretrained(BG_MODEL);
  onProgress?.(35, 'Loading segmentation weights…');
  bgModelInstance = await AutoModel.from_pretrained(BG_MODEL, {
    device: device === 'webgpu' ? 'webgpu' : 'wasm',
    progress_callback: (info: { status?: string; progress?: number }) => {
      if (typeof info.progress === 'number') {
        onProgress?.(Math.min(95, 35 + Math.round(info.progress * 0.6)), 'Downloading model…');
      }
    },
  });
  return { model: bgModelInstance, processor: bgProcessorInstance };
}

function inpaintPatch(rgba: Uint8ClampedArray, mask: Uint8Array, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  const currentMask = new Uint8Array(mask);
  const nextMask = new Uint8Array(mask);
  const dirs = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-1, -1], [1, -1], [-1, 1], [1, 1],
  ];

  // Iterative onion-peel diffusion inpainting (fast, OOM-safe on mobile)
  for (let pass = 0; pass < 48; pass++) {
    let remaining = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        if (currentMask[idx] === 0) continue;
        remaining++;
        let r = 0, g = 0, b = 0, count = 0;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const nIdx = ny * width + nx;
          if (currentMask[nIdx] === 0) {
            const p = nIdx * 4;
            r += out[p];
            g += out[p + 1];
            b += out[p + 2];
            count++;
          }
        }
        if (count > 0) {
          const p = idx * 4;
          out[p] = Math.round(r / count);
          out[p + 1] = Math.round(g / count);
          out[p + 2] = Math.round(b / count);
          out[p + 3] = 255;
          nextMask[idx] = 0;
        }
      }
    }
    if (remaining === 0) break;
    currentMask.set(nextMask);
  }
  return out;
}

function tiledUpscale(id: number, rgba: Uint8ClampedArray, width: number, height: number, scale: 2 | 4): {
  out: Uint8ClampedArray;
  outW: number;
  outH: number;
} {
  const outW = width * scale;
  const outH = height * scale;
  const out = new Uint8ClampedArray(outW * outH * 4);
  const tileH = 128;

  for (let ty = 0; ty < outH; ty += tileH) {
    const yEnd = Math.min(outH, ty + tileH);
    for (let y = ty; y < yEnd; y++) {
      const sy = (y + 0.5) / scale - 0.5;
      const y0 = Math.max(0, Math.min(height - 1, Math.floor(sy)));
      const y1 = Math.max(0, Math.min(height - 1, y0 + 1));
      const fy = Math.max(0, sy - y0);

      for (let x = 0; x < outW; x++) {
        const sx = (x + 0.5) / scale - 0.5;
        const x0 = Math.max(0, Math.min(width - 1, Math.floor(sx)));
        const x1 = Math.max(0, Math.min(width - 1, x0 + 1));
        const fx = Math.max(0, sx - x0);

        const p00 = (y0 * width + x0) * 4;
        const p10 = (y0 * width + x1) * 4;
        const p01 = (y1 * width + x0) * 4;
        const p11 = (y1 * width + x1) * 4;
        const dst = (y * outW + x) * 4;

        for (let c = 0; c < 4; c++) {
          const top = rgba[p00 + c] * (1 - fx) + rgba[p10 + c] * fx;
          const bot = rgba[p01 + c] * (1 - fx) + rgba[p11 + c] * fx;
          out[dst + c] = Math.round(top * (1 - fy) + bot * fy);
        }
      }
    }
    self.postMessage({ id, type: 'progress', pct: Math.round((yEnd / outH) * 85), label: `Upscaling tiles (${scale}×)…` });
  }

  // Unsharp detail pass
  const sharp = new Uint8ClampedArray(out);
  const amount = 0.35;
  for (let y = 1; y < outH - 1; y++) {
    for (let x = 1; x < outW - 1; x++) {
      const idx = (y * outW + x) * 4;
      for (let c = 0; c < 3; c++) {
        const center = out[idx + c];
        const avg =
          (out[idx - 4 + c] + out[idx + 4 + c] + out[idx - outW * 4 + c] + out[idx + outW * 4 + c]) * 0.25;
        sharp[idx + c] = Math.max(0, Math.min(255, Math.round(center + (center - avg) * amount)));
      }
    }
  }
  return { out: sharp, outW, outH };
}

self.onmessage = async (event: MessageEvent) => {
  const { id, task, payload } = event.data;
  try {
    if (task === 'cache-all') {
      self.postMessage({ id, type: 'progress', pct: 5, label: 'Checking device capabilities…' });
      await loadBgRemoval((pct, label) => self.postMessage({ id, type: 'progress', pct, label }));
      const cache = await caches.open(AI_CACHE);
      await cache.put('/__ai_cached__', new Response(JSON.stringify({ model: BG_MODEL, cachedAt: Date.now() })));
      self.postMessage({ id, type: 'done', cached: true, sizeLabel: '~26 MB' });
      return;
    }

    if (task === 'clear-cache') {
      await caches.delete(AI_CACHE);
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.includes('transformers')).map((k) => caches.delete(k)));
      bgModelInstance = null;
      bgProcessorInstance = null;
      self.postMessage({ id, type: 'done', cleared: true });
      return;
    }

    if (task === 'bg-remove') {
      const { rgba, width, height } = payload as { rgba: Uint8ClampedArray; width: number; height: number };
      const { RawImage } = await getTransformers();
      const { model, processor } = await loadBgRemoval((pct, label) =>
        self.postMessage({ id, type: 'progress', pct, label })
      );
      self.postMessage({ id, type: 'progress', pct: 90, label: 'Generating alpha matte…' });
      const rawImg = new RawImage(rgba, width, height, 4);
      const { pixel_values } = await (processor as (img: unknown) => Promise<{ pixel_values: unknown }>)(rawImg);
      const runModel = model as (inputs: { input: unknown }) => Promise<{ output: { data: Float32Array; dims: number[] } }>;
      const { output: outTensor } = await runModel({ input: pixel_values });
      const matteH = outTensor.dims[outTensor.dims.length - 2];
      const matteW = outTensor.dims[outTensor.dims.length - 1];
      const alpha = new Uint8ClampedArray(width * height);
      for (let y = 0; y < height; y++) {
        const my = Math.min(matteH - 1, Math.floor((y / height) * matteH));
        for (let x = 0; x < width; x++) {
          const mx = Math.min(matteW - 1, Math.floor((x / width) * matteW));
          const val = outTensor.data[my * matteW + mx];
          alpha[y * width + x] = Math.max(0, Math.min(255, Math.round(val * 255)));
        }
      }
      self.postMessage({ id, type: 'done', alpha, width, height }, [alpha.buffer]);
      return;
    }

    if (task === 'magic-eraser') {
      const { rgba, mask, width, height } = payload as {
        rgba: Uint8ClampedArray;
        mask: Uint8Array;
        width: number;
        height: number;
      };
      self.postMessage({ id, type: 'progress', pct: 30, label: 'Inpainting masked region…' });
      const out = inpaintPatch(rgba, mask, width, height);
      self.postMessage({ id, type: 'done', rgba: out, width, height }, [out.buffer]);
      return;
    }

    if (task === 'upscale') {
      const { rgba, width, height, scale } = payload as {
        rgba: Uint8ClampedArray;
        width: number;
        height: number;
        scale: 2 | 4;
      };
      const { out, outW, outH } = tiledUpscale(id, rgba, width, height, scale);
      self.postMessage({ id, type: 'done', rgba: out, width: outW, height: outH }, [out.buffer]);
      return;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const urlMatch = msg.match(/https?:\/\/[^\s'"]+/);
    const detail = urlMatch ? `${msg} (${urlMatch[0]})` : msg;
    self.postMessage({ id, type: 'error', error: detail || 'AI task failed.' });
  }
};
