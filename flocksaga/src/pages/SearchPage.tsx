import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, CalendarRange, Clapperboard, Crosshair, Film, ListOrdered, Search, UserRound } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { EmptyState } from '../components/ui';
import { searchCatalog } from '../lib/catalog';

const TYPE_META: Record<string, { label: string; icon: typeof Film }> = {
  franchise: { label: 'Franchises', icon: Building2 },
  work: { label: 'Titles', icon: Film },
  episode: { label: 'Episodes', icon: Clapperboard },
  character: { label: 'Characters', icon: UserRound },
  event: { label: 'Crossovers', icon: Crosshair },
  era: { label: 'Eras', icon: CalendarRange },
  order: { label: 'Orders', icon: ListOrdered },
};

const SUGGESTIONS = ['Arrow', 'The Flash', 'Crisis', 'Pilot', 'S01E08', 'Superman', 'Elseworlds', 'Year Eight'];

export function SearchPage() {
  useSeo('Global Search', 'Search every published FlockSaga franchise, title, episode, character, crossover event, era and watch order.');
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeCatalog, previewDraft } = useApp();
  const initialQ = searchParams.get('q') ?? '';
  const [input, setInput] = useState(initialQ);
  const query = searchParams.get('q') ?? '';
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const allResults = useMemo(() => searchCatalog(activeCatalog, query, { includeUnpublished: previewDraft, limit: 240 }), [activeCatalog, query, previewDraft]);
  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const result of allResults) map[result.type] = (map[result.type] ?? 0) + 1;
    return map;
  }, [allResults]);
  const results = typeFilter === 'all' ? allResults : allResults.filter((result) => result.type === typeFilter);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (input.trim()) setSearchParams({ q: input.trim() });
    else setSearchParams({});
    setTypeFilter('all');
  };

  const runSuggestion = (value: string) => {
    setInput(value);
    setSearchParams({ q: value });
    setTypeFilter('all');
  };

  return (
    <div className="page page-narrow">
      <div className="page-hero">
        <span className="kicker">Global Search</span>
        <h1>Search every timeline</h1>
        <p className="lede">One index across franchises, works, canonical episodes, characters, crossover events, eras and viewing orders. Search supports multi-word queries such as “Arrow S03E08” or “Crisis Earth-X”.</p>
        <form onSubmit={submit} className="hero-search" style={{ marginTop: 18, maxWidth: 720 }} role="search">
          <Search size={18} style={{ color: 'var(--accent)', flex: 'none' }} aria-hidden="true" />
          <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Search across every published franchise…" aria-label="Search across every published franchise" />
          <button type="submit" className="btn btn-primary">Search</button>
        </form>
        <div className="chip-row" style={{ marginTop: 12 }}>
          <span className="faint" style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Try</span>
          {SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} type="button" className="chip" onClick={() => runSuggestion(suggestion)}>{suggestion}</button>
          ))}
        </div>
      </div>

      {!query.trim() ? (
        <div className="glass" style={{ marginTop: 16 }}>
          <EmptyState icon={Search} title="What are you looking for?">
            Enter a title, episode code, character, crossover or era band above. Everything searches live against the active catalog; drafts are included only while Admin preview is on.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="explorer-toolbar" style={{ marginTop: 14 }}>
            <div className="toolbar-group" role="group" aria-label="Filter search results by type">
              <button type="button" className={`chip ${typeFilter === 'all' ? 'active' : ''}`} onClick={() => setTypeFilter('all')} aria-pressed={typeFilter === 'all'}>
                All · {allResults.length}
              </button>
              {Object.entries(TYPE_META).map(([key, meta]) => (
                <button key={key} type="button" className={`chip ${typeFilter === key ? 'active' : ''}`} onClick={() => setTypeFilter(key)} aria-pressed={typeFilter === key} disabled={(counts[key] ?? 0) === 0}>
                  <meta.icon size={12} /> {meta.label} · {counts[key] ?? 0}
                </button>
              ))}
            </div>
            <div className="toolbar-spacer" />
            <span className="faint" style={{ fontSize: 12 }}>
              {results.length} result{results.length === 1 ? '' : 's'} for “{query}”
            </span>
          </div>

          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {results.length === 0 ? (
              <div className="glass">
                <EmptyState icon={Search} title="No matches found" action={<button type="button" className="btn btn-outline btn-sm" onClick={() => { setInput(''); setSearchParams({}); }}>Clear search</button>}>
                  Nothing in the active catalog matches “{query}”. Check spelling, try a shorter phrase, or search an episode code like S01E08. Upcoming franchises have no timeline data yet.
                </EmptyState>
              </div>
            ) : (
              results.map((result) => {
                const meta = TYPE_META[result.type];
                const Icon = meta.icon;
                return (
                  <Link key={`${result.type}-${result.id}`} to={result.route} className="result-row">
                    <span className="icon-badge" style={{ width: 38, height: 38, borderRadius: 11 }}><Icon size={17} /></span>
                    <div className="result-body">
                      <h3 className="clamp-1">{result.title}</h3>
                      <p className="clamp-1">{result.subtitle}</p>
                    </div>
                    <span className="tag">{meta.label.replace(/s$/, '')}</span>
                    <ArrowRight size={15} style={{ color: 'var(--faint)', flex: 'none' }} />
                  </Link>
                );
              })
            )}
          </div>
          {results.length >= 240 && (
            <p className="faint" style={{ fontSize: 12, marginTop: 12 }}>
              Showing the first 240 matches. Narrow the query or choose a result type to see more specific results.
            </p>
          )}
        </>
      )}
    </div>
  );
}
