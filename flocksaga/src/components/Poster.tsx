import { useState } from 'react';
import type { Work } from '../types';

export function Poster({
  work,
  showBadge = true,
  caption,
  rank,
  eager = false,
  className = '',
}: {
  work: Work;
  showBadge?: boolean;
  caption?: { title: string; subtitle?: string };
  rank?: number | string;
  eager?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const accent = work.accent ?? '#28d58a';
  return (
    <div className={`poster ${className}`} style={{ ['--poster-accent' as string]: accent }} aria-label={`${work.title} poster`}>
      {work.poster && !failed ? (
        <img
          src={work.poster}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="poster-fallback" aria-hidden="true">
          <span className="poster-kind">{work.kind === 'comic' ? 'Comic' : work.kind === 'film' ? 'Film' : 'Series'}</span>
          <span className="poster-monogram clamp-3" style={{ fontSize: 'clamp(20px, 2.2vw, 34px)' }}>
            {work.title}
          </span>
        </div>
      )}
      {showBadge && (
        <span className="poster-badge">
          {work.kind === 'comic' ? 'Comic' : work.kind === 'film' ? 'Film' : 'Series'}
        </span>
      )}
      {rank !== undefined && <span className="poster-rank">{rank}</span>}
      {caption && (
        <div className="poster-caption">
          <strong>{caption.title}</strong>
          {caption.subtitle && <span>{caption.subtitle}</span>}
        </div>
      )}
    </div>
  );
}

export function PosterSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`poster ${className}`}
      style={{ background: 'linear-gradient(110deg, var(--surface-3) 25%, var(--surface-2) 40%, var(--surface-3) 55%)', backgroundSize: '200% 100%' }}
      aria-hidden="true"
    />
  );
}
