export type SacredPadId = "cathedral" | "organ" | "rain";

export interface SacredPadInfo {
  id: SacredPadId;
  title: string;
  subtitle: string;
}

export const SACRED_PADS: SacredPadInfo[] = [
  {
    id: "cathedral",
    title: "Warm Cathedral Pad",
    subtitle: "0 KB • Offline Web Audio • F Major Fifths",
  },
  {
    id: "organ",
    title: "Soft Organ Drone",
    subtitle: "0 KB • Offline Web Audio • Warm Drawbars",
  },
  {
    id: "rain",
    title: "Peaceful Rain & Strings",
    subtitle: "0 KB • Offline Web Audio • Gentle Ambience",
  },
];

let ctx: AudioContext | null = null;
let activeId: SacredPadId | null = null;
let cleanupNodes: (() => void) | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function subscribePad(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getActivePad(): SacredPadId | null {
  return activeId;
}

export function stopPad(): void {
  if (cleanupNodes) {
    try {
      cleanupNodes();
    } catch {
      // Ignore cleanup errors
    }
    cleanupNodes = null;
  }
  activeId = null;
  notify();
}

export function startPad(id: SacredPadId): void {
  if (typeof window === "undefined") return;
  if (activeId === id) {
    stopPad();
    return;
  }
  stopPad();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  if (!ctx) {
    ctx = new AudioCtx();
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => undefined);
  }

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.14, now + 1.2);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(id === "rain" ? 780 : 620, now);
  filter.connect(master);
  master.connect(ctx.destination);

  const oscs: OscillatorNode[] = [];
  let noiseSource: AudioBufferSourceNode | null = null;

  if (id === "cathedral") {
    const freqs = [174.61, 261.63, 349.23, 262.1]; // F3, C4, F4 + subtle shimmer
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      osc.connect(filter);
      osc.start();
      oscs.push(osc);
    }
  } else if (id === "organ") {
    const freqs = [130.81, 196.0, 261.63, 329.63]; // C3, G3, C4, E4
    freqs.forEach((f, i) => {
      if (!ctx) return;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(i === 0 ? 0.5 : 0.25, now);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      oscs.push(osc);
    });
  } else {
    // Rain + soft string fifth
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 1.8;
    }
    noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;
    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.35, now);
    noiseSource.connect(rainGain);
    rainGain.connect(filter);
    noiseSource.start();

    for (const f of [196.0, 293.66]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      oscs.push(osc);
    }
  }

  cleanupNodes = () => {
    oscs.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore
      }
    });
    if (noiseSource) {
      try {
        noiseSource.stop();
        noiseSource.disconnect();
      } catch {
        // ignore
      }
    }
    master.disconnect();
    filter.disconnect();
  };

  activeId = id;
  notify();
}
