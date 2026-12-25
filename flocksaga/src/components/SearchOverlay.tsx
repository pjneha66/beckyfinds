import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarRange,
  Clapperboard,
  Crosshair,
  Film,
  Layers,
  ListOrdered,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { searchCatalog } from '../lib/catalog';

const TYPE_ICONS = {
  franchise: Building2,
  work: Film,
  episode: Clapperboard,
  character: UserRound,
  event: Crosshair,
  era: CalendarRange,
  order: ListOrdered,
} as const;

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { activeCatalog, activeIndex, previewDraft } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndexValue, setActiveIndexValue] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndexValue(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return searchCatalog(activeCatalog, query, { includeUnpublished: previewDraft, limit: 24 });
  }, [activeCatalog, query, previewDraft]);

  const quickLinks = useMemo(() => {
    const published = activeIndex.catalog.franchises.filter((f) => f.status === 'published');
    const first = published[0];
    const links: Array<{ label: string; sub: string; to: string; icon: typeof Search }> = [];
    if (first) {
      links.push(
        { label: `${first.name} Interactive Timeline`, sub: 'ChronoRiver, EraGrid, SeasonMatrix and more', to: `/franchise/${first.slug}/explorer`, icon: Sparkles },
        { label: `${first.name} Watch Orders`, sub: 'Curated, multiverse, episodic and crossover orders', to: `/franchise/${first.slug}/watch-orders`, icon: ListOrdered },
        { label: `${first.name} Multiverse Explorer`, sub: 'EarthMatrix and continuity branches', to: `/franchise/${first.slug}/multiverse`, icon: Layers },
        { label: `${first.name} Crossover Explorer`, sub: 'EventChain in viewing order', to: `/franchise/${first.slug}/crossovers`, icon: Crosshair },
      );
    }
    links.push(
      { label: 'Timeline Atlas', sub: 'Every franchise and connected universe', to: '/atlas', icon: Building2 },
      { label: 'All Franchises', sub: 'Published and upcoming franchises', to: '/franchises', icon: Film },
      { label: 'Sources & Credits', sub: 'Data provenance and artwork credits', to: '/sources', icon: Layers },
    );
    return links;
  }, [activeIndex]);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndexValue((prev) => Math.min(prev + 1, Math.max(0, results.length - 1)));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndexValue((prev) => Math.max(0, prev - 1));
      } else if (event.key === 'Enter') {
        const item = results[activeIndexValue] ?? results[0];
        if (item) {
          event.preventDefault();
          navigate(item.route);
          onClose();
        } else if (query.trim()) {
          navigate(`/search?q=${encodeURIComponent(query.trim())}`);
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, results, activeIndexValue, navigate, onClose, query]);

  if (!open) return null;

  const go = (to: string) => {
    navigate(to);
    onClose();
  };

  return (
    <div className="search-overlay" role="presentation" onClick={onClose}>
      <div className="search-modal" role="dialog" aria-modal="true" aria-label="Search FlockSaga" onClick={(event) => event.stopPropagation()}>
        <div className="search-modal-input">
          <Search size={19} style={{ color: 'var(--accent)', flex: 'none' }} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndexValue(0);
            }}
            placeholder="Search franchises, series, episodes, characters, crossovers…"
            aria-label="Search FlockSaga"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="btn btn-icon btn-sm btn-ghost" onClick={onClose} aria-label="Close search">
            <X size={16} />
          </button>
        </div>
        <div className="search-modal-results">
          {!query.trim() && (
            <>
              <div className="eyebrow" style={{ padding: '8px 10px 4px' }}>Jump to</div>
              {quickLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <button key={link.to} type="button" className="search-result-btn" onClick={() => go(link.to)}>
                    <span className="search-result-icon">
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{link.label}</strong>
                      <span>{link.sub}</span>
                    </span>
                    <ArrowRight size={14} style={{ marginLeft: 'auto', color: 'var(--faint)' }} aria-hidden="true" />
                  </button>
                );
              })}
            </>
          )}
          {query.trim() && results.length === 0 && (
            <div className="empty-state" style={{ padding: '28px 16px' }}>
              <div className="empty-icon">
                <Search size={20} />
              </div>
              <h3>No matches</h3>
              <div>Try a series title, episode code (e.g. S01E08), crossover name or era.</div>
            </div>
          )}
          {query.trim() && results.map((result, index) => {
            const Icon = TYPE_ICONS[result.type];
            return (
              <button
                key={`${result.type}-${result.id}`}
                type="button"
                className={`search-result-btn ${index === activeIndexValue ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndexValue(index)}
                onClick={() => go(result.route)}
              >
                <span className="search-result-icon">
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span style={{ minWidth: 0 }}>
                  <strong className="clamp-1">{result.title}</strong>
                  <span className="clamp-1">{result.subtitle}</span>
                </span>
                {result.badge && <span className="tag" style={{ marginLeft: 'auto', flex: 'none' }}>{result.badge}</span>}
              </button>
            );
          })}
        </div>
        <div className="search-modal-foot">
          <span><kbd>↑</kbd> <kbd>↓</kbd> to navigate</span>
          <span><kbd>Enter</kbd> to open</span>
          <span><kbd>Esc</kbd> to close</span>
          <button
            type="button"
            className="btn-link"
            style={{ marginLeft: 'auto', fontSize: 11.5 }}
            onClick={() => go(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : '/search')}
          >
            Open full search <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
