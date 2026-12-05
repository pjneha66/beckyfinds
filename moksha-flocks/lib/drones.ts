export type DroneKind = "tanpura" | "om" | "ambience";

let activeCtx: AudioContext | null = null;
let activeKind: DroneKind | null = null;

export function getActiveDrone(): DroneKind | null {
  return activeKind;
}

export function stopDrone() {
  if (activeCtx) {
    void activeCtx.close().catch(() => {});
    activeCtx = null;
  }
  activeKind = null;
}

export function startDrone(kind: DroneKind) {
  stopDrone();
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(kind === "om" ? 420 : 680, ctx.currentTime);

    filter.connect(master);
    master.connect(ctx.destination);

    const freqs =
      kind === "tanpura"
        ? [130.81, 196.0, 261.63, 262.1]
        : kind === "om"
          ? [68.05, 136.1, 204.15, 272.2]
          : [130.81, 196.0, 293.66];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      g.gain.setValueAtTime(idx === 0 ? 0.45 : 0.22 / (idx + 0.5), ctx.currentTime);
      osc.connect(g);
      g.connect(filter);
      osc.start();
    });

    activeCtx = ctx;
    activeKind = kind;
    return true;
  } catch {
    return false;
  }
}
