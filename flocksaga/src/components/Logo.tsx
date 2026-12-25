export function LogoMark({ size = 38, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="fs-mark-bg" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#12233f" />
          <stop offset="1" stopColor="#07101e" />
        </linearGradient>
        <linearGradient id="fs-mark-wing" x1="8" y1="30" x2="33" y2="9" gradientUnits="userSpaceOnUse">
          <stop stopColor="#28d58a" />
          <stop offset="0.62" stopColor="#64e3b1" />
          <stop offset="1" stopColor="#ffb454" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11.5" fill="url(#fs-mark-bg)" stroke="rgba(255,255,255,0.16)" />
      <path
        d="M7.5 30.5C11 20 18 12.4 32.5 9.2C27.6 13.5 24.4 17.2 22.4 21.4C26 19.5 29.2 19.2 33.2 20.1C26.8 22.7 21.4 26.5 17.6 32.2C16 29.2 14.3 28.5 11.6 29.4C10.2 29.9 8.7 30.2 7.5 30.5Z"
        fill="url(#fs-mark-wing)"
      />
      <path d="M9.4 16.4H21.2" stroke="#eef5ff" strokeOpacity="0.6" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10" cy="11.6" r="2" fill="#ffb454" />
      <circle cx="16.6" cy="10.4" r="1.3" fill="#ffb454" fillOpacity="0.72" />
      <circle cx="8.4" cy="22.2" r="1.5" fill="#28d58a" />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <LogoMark className="brand-mark" />
      {!compact && (
        <span className="brand-text">
          <span className="brand-name">
            Flock<em>Saga</em>
          </span>
          <span className="brand-sub">ChronoFlock · Movies Flock</span>
        </span>
      )}
    </span>
  );
}
