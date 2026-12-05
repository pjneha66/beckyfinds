import React from "react";

export function HeroTempleBackdrop({ animated = false }: { animated?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Lightweight radial sun glow (no heavy blur filter) */}
      <div
        className={`absolute inset-0 ${animated ? "animate-breathe-glow" : ""}`}
        style={{
          background: "radial-gradient(circle at 82% 22%, rgba(251, 191, 36, 0.22), transparent 52%)",
        }}
      />

      {/* Subtle temple shikhara silhouette + lotus petals */}
      <svg
        viewBox="0 0 400 220"
        className="absolute bottom-0 right-0 h-full w-auto max-w-none opacity-20"
        fill="none"
      >
        <circle cx="300" cy="88" r="54" stroke="#FDE68A" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="300" cy="88" r="74" stroke="#FDE68A" strokeWidth="0.75" opacity="0.6" />
        <path
          d="M240 220 L255 155 L270 140 L278 108 L292 84 L300 60 L308 84 L322 108 L330 140 L345 155 L360 220 Z"
          fill="#FDE68A"
          fillOpacity="0.18"
          stroke="#FDE68A"
          strokeWidth="1"
        />
        <path
          d="M270 220 C270 198 283 182 300 182 C317 182 330 198 330 220"
          fill="#4A0D0D"
          fillOpacity="0.6"
        />
        {/* Drifting lotus petals */}
        <path className={animated ? "animate-petal-float" : ""} d="M120 42 C126 36 134 38 132 46 C128 50 120 48 120 42 Z" fill="#FCD34D" fillOpacity="0.55" />
        <path className={animated ? "animate-petal-float-slow" : ""} d="M210 28 C215 22 223 24 221 31 C217 35 210 33 210 28 Z" fill="#FDBA74" fillOpacity="0.5" />
      </svg>
    </div>
  );
}

export function DiyaFlameIcon({ className = "h-5 w-5", animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      <path
        className={`${animated ? "animate-diya-flame" : ""} origin-bottom`}
        d="M16 4 C19 9 20 12 18.5 15.5 C17.5 17 14.5 17 13.5 15.5 C12 12 13 9 16 4 Z"
        fill="#FBBF24"
      />
      <path
        d="M16 8.5 C17.4 11 17.7 12.8 17 14.2 C16.5 15 15.5 15 15 14.2 C14.3 12.8 14.6 11 16 8.5 Z"
        fill="#FEF3C7"
      />
      <path
        d="M6 19 C6 23.5 10.5 26 16 26 C21.5 26 26 23.5 26 19 L22 19 C20 20.5 12 20.5 10 19 Z"
        fill="#D97706"
        stroke="#FDE68A"
        strokeWidth="1"
      />
    </svg>
  );
}

export function LotusDivider({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-1" aria-hidden="true">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--border)] to-saffron/50" />
      <div className="flex items-center gap-1.5 text-saffron">
        <svg viewBox="0 0 36 20" className="h-4 w-7" fill="none">
          <path d="M18 2 C20 7 20 13 18 17 C16 13 16 7 18 2 Z" fill="currentColor" fillOpacity="0.85" />
          <path d="M18 17 C13 15 10 11 10 6 C14 7 17 11 18 17 Z" fill="currentColor" fillOpacity="0.55" />
          <path d="M18 17 C23 15 26 11 26 6 C22 7 19 11 18 17 Z" fill="currentColor" fillOpacity="0.55" />
          <path d="M18 17 C11 17 6 15 4 11 C9 11 14 13 18 17 Z" fill="currentColor" fillOpacity="0.35" />
          <path d="M18 17 C25 17 30 15 32 11 C27 11 22 13 18 17 Z" fill="currentColor" fillOpacity="0.35" />
        </svg>
        {label && <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">{label}</span>}
      </div>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--border)] to-saffron/50" />
    </div>
  );
}

export function MandalaBackdrop() {
  return (
    <svg
      viewBox="0 0 240 240"
      className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 opacity-[0.09] dark:opacity-[0.12]"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="120" cy="120" r="110" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
      <circle cx="120" cy="120" r="92" stroke="currentColor" strokeWidth="1" />
      <circle cx="120" cy="120" r="72" stroke="currentColor" strokeWidth="0.75" />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30} 120 120)`}>
          <path d="M120 16 C126 32 126 48 120 62 C114 48 114 32 120 16 Z" stroke="currentColor" strokeWidth="1" />
        </g>
      ))}
    </svg>
  );
}

export function EmptyStateArt() {
  return (
    <svg viewBox="0 0 120 90" className="mx-auto h-20 w-28 text-saffron" fill="none" aria-hidden="true">
      <rect x="22" y="20" width="76" height="52" rx="8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.5" fill="currentColor" fillOpacity="0.06" />
      <path d="M60 28 C64 34 64 42 60 48 C56 42 56 34 60 28 Z" fill="currentColor" fillOpacity="0.7" />
      <path d="M60 48 C53 45 48 40 48 34 C54 36 58 41 60 48 Z" fill="currentColor" fillOpacity="0.45" />
      <path d="M60 48 C67 45 72 40 72 34 C66 36 62 41 60 48 Z" fill="currentColor" fillOpacity="0.45" />
      <line x1="36" y1="58" x2="84" y2="58" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.35" strokeLinecap="round" />
    </svg>
  );
}

const RASHI_PATHS: Record<string, string> = {
  mesha: "M10 22 C10 13 14 9 18 14 C22 9 26 13 26 22 M18 14 L18 28",
  vrishabha: "M11 10 C11 14 14 16 18 16 C22 16 25 14 25 10 M18 16 A6 6 0 1 0 18 28 A6 6 0 1 0 18 16",
  mithuna: "M11 10 L25 10 M11 26 L25 26 M15 10 L15 26 M21 10 L21 26",
  karka: "M11 15 A4 4 0 1 1 19 15 A4 4 0 1 1 11 15 M15 11 C21 11 25 14 26 17 M25 21 A4 4 0 1 1 17 21 A4 4 0 1 1 25 21 M21 25 C15 25 11 22 10 19",
  simha: "M12 22 A3.5 3.5 0 1 1 15 16 C18 12 24 12 24 18 C24 23 20 26 25 26",
  kanya: "M10 12 L10 24 M10 15 C10 11 15 11 15 15 L15 24 M15 15 C15 11 20 11 20 15 L20 24 C20 27 24 27 26 23 M20 18 C24 18 26 21 22 25",
  tula: "M9 24 L27 24 M9 20 L13 20 A5 5 0 0 1 23 20 L27 20",
  vrishchika: "M10 12 L10 24 M10 15 C10 11 15 11 15 15 L15 24 M15 15 C15 11 20 11 20 15 L20 24 C20 26 23 27 26 24 L24 22 M26 24 L27 21",
  dhanu: "M11 25 L25 11 M19 11 L25 11 L25 17 M13 17 L19 23",
  makara: "M10 12 L14 23 L18 14 L22 23 C24 26 27 24 26 20 C25 17 21 19 22 22",
  kumbha: "M9 15 L13 12 L17 15 L21 12 L25 15 M9 22 L13 19 L17 22 L21 19 L25 22",
  meena: "M11 10 C15 14 15 22 11 26 M25 10 C21 14 21 22 25 26 M10 18 L26 18",
};

export function RashiEmblem({ id, className = "h-9 w-9" }: { id: string; className?: string }) {
  const path = RASHI_PATHS[id] ?? RASHI_PATHS.mesha;
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="16.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" fill="currentColor" fillOpacity="0.08" />
      <path d={path} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
