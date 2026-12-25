import { useEffect, useState } from 'react';

/**
 * Subscribes to a CSS media query. Used only for behaviour that cannot be expressed
 * with CSS alone (virtualized row heights, mobile-first chart renderers).
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const handler = () => setMatches(media.matches);
    handler();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handler);
      return () => media.removeEventListener('change', handler);
    }
    // Safari < 14 fallback
    media.addListener(handler);
    return () => media.removeListener(handler);
  }, [query]);

  return matches;
}

export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 720px)');
}
