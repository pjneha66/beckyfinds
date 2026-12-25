import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarRange,
  Compass,
  Crosshair,
  ExternalLink,
  Film,
  GitBranch,
  Globe2,
  Layers,
  List,
  ListOrdered,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tv,
  UserRound,
  Zap,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, EmptyState, SectionHead } from '../components/ui';
import { ChronoRiver } from '../components/charts/ChronoRiver';
import { EraGrid } from '../components/charts/EraGrid';
import { SeasonMatrix } from '../components/charts/SeasonMatrix';
import { EventChain } from '../components/charts/EventChain';
import { EarthMatrixGraph, CanonTreeGraph } from '../components/charts/RelationshipGraph';
import { TimeFracture } from '../components/charts/TimeFracture';
import { HeroJourney } from '../components/charts/HeroJourney';
import { UniversePulse } from '../components/charts/UniversePulse';
import { OrderList } from '../components/OrderList';
import { EntryDrawer } from '../components/EntryDrawer';
import type { OrderEntry } from '../types';
import {
  entryMatchesFilters,
  formatEntryTitle,
  getDefaultOrder,
  getEnabledModes,
  getModeOrder,
  getSeasonOptions,
  type TimelineEntryFilters,
} from '../lib/catalog';

type ChartKey =
  | 'chronoriver'
  | 'list'
  | 'eragrid'
  | 'seasonmatrix'
  | 'eventchain'
  | 'earthmatrix'
  | 'canontree'
  | 'timefracture'
  | 'herojourney'
  | 'pulse'
  | 'earthmatrix-full';

const CHART_TABS: Array<{ key: ChartKey; label: string; icon: typeof Layers }> = [
  { key: 'chronoriver', label: 'ChronoRiver', icon: Layers },
  { key: 'list', label: 'Order List', icon: List },
  { key: 'eragrid', label: 'EraGrid', icon: CalendarRange },
  { key: 'seasonmatrix', label: 'SeasonMatrix', icon: Tv },
  { key: 'eventchain', label: 'EventChain', icon: Crosshair },
  { key: 'earthmatrix', label: 'EarthMatrix', icon: Globe2 },
  { key: 'canontree', label: 'CanonTree', icon: GitBranch },
  { key: 'timefracture', label: 'TimeFracture', icon: Zap },
  { key: 'herojourney', label: 'HeroJourney', icon: UserRound },
  { key: 'pulse', label: 'UniversePulse', icon: Play },
];

const CHART_TITLES: Record<string, { title: string; description: string; dedicated?: string }> = {
  chronoriver: {
    title: 'ChronoRiver',
    description: 'A multi-track timeline for the selected order. Each series is a track; seasons are colour-coded; dashed gold links connect crossover episodes. Select a track to expand its episodes, drag to pan, or use zoom and axis controls.',
  },
  list: {
    title: 'Order List',
    description: 'Accessible, windowed list alternative to the timeline charts. Every entry keeps its source row, flags and range-level watch controls.',
  },
  eragrid: {
    title: 'EraGrid',
    description: 'Entries grouped into franchise-specific era bands. Era labels come from the source order and stay in source order, not calendar order.',
  },
  seasonmatrix: {
    title: 'SeasonMatrix',
    description: 'Canonical episode grid across series and seasons, with air dates, timeline positions, crossover links and individual watch status. Windowed for performance with a full-render option.',
  },
  eventchain: {
    title: 'EventChain',
    description: 'Crossover events in sequence with explicit vs derived episodes, prerequisites and per-event completion.',
  },
  earthmatrix: {
    title: 'EarthMatrix',
    description: 'Interactive universe diagram. Click a universe node to highlight it, then open the full Multiverse Explorer for evidence and productions.',
  },
  canontree: {
    title: 'CanonTree',
    description: 'Branching continuity tree showing main continuity, spin-offs, alternate groupings, legacy branches and unclassified titles.',
  },
  timefracture: {
    title: 'TimeFracture',
    description: 'Only continuity changes documented in the source workbook: bridges, splits, the Crisis nexus and the legacy branch.',
  },
  herojourney: {
    title: 'HeroJourney',
    description: 'Title-level character associations in chronological or release order. The source workbook has no episode-level character index, so nothing is invented.',
  },
  pulse: {
    title: 'UniversePulse',
    description: 'A compact view of your personal progress for this franchise. Open My Progress for the full dashboard, season breakdown and export controls.',
  },
};

export function ExplorerPage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeIndex, activeCatalog, previewDraft, user, updatePreferences, notify, progress } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const isVisible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usableFranchise = franchise && isVisible ? franchise : undefined;
  useSeo(usableFranchise ? `${usableFranchise.name} Interactive Timeline Explorer` : 'Timeline Explorer not found', usableFranchise ? `Explore ${usableFranchise.name} orders, eras, episodes and crossovers in ChronoRiver.` : undefined);

  const level = user.preferences.viewingLevel;
  const allModes = usableFranchise ? getEnabledModes(usableFranchise, activeIndex) : [];
  const requestedMode = searchParams.get('mode');
  const validRequested = requestedMode ? allModes.find((mode) => mode.key === requestedMode) : undefined;
  const visibleModes = level === 'beginner' ? allModes.filter((mode) => mode.level !== 'complete') : allModes;
  const modeOptions = validRequested && !visibleModes.some((mode) => mode.key === validRequested.key) ? [...visibleModes, validRequested] : visibleModes.length ? visibleModes : allModes;
  const defaultMode = (level === 'beginner' ? visibleModes[0] ?? allModes[0] : validRequested ?? allModes.find((mode) => mode.key === 'complete-multiverse') ?? allModes[0])?.key;
  const activeModeKey = validRequested?.key ?? defaultMode;
  const activeMode = allModes.find((mode) => mode.key === activeModeKey);
  const order = usableFranchise && activeModeKey ? getModeOrder(usableFranchise, activeModeKey, activeIndex) : undefined;

  const configuredCharts = usableFranchise?.chartConfig?.visibleCharts;
  const allowedCharts = CHART_TABS.filter((tab) => !configuredCharts || configuredCharts.includes(tab.key));
  const fallbackChart = usableFranchise?.chartConfig?.defaultChart && CHART_TABS.some((tab) => tab.key === usableFranchise.chartConfig?.defaultChart) && (!configuredCharts || configuredCharts.includes(usableFranchise.chartConfig?.defaultChart ?? '')) ? usableFranchise.chartConfig.defaultChart : 'chronoriver';
  const chartParam = searchParams.get('chart') ?? fallbackChart;
  const normalizedChart: ChartKey = (allowedCharts.some((tab) => tab.key === chartParam) ? chartParam : fallbackChart) as ChartKey;
  const [chart, setChart] = useState<ChartKey>(normalizedChart);
  useEffect(() => {
    setChart(normalizedChart);
  }, [normalizedChart]);

  const [selectedEntry, setSelectedEntry] = useState<OrderEntry | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedUniverseId, setSelectedUniverseId] = useState<string>(activeIndex.catalog.universes.find((u) => u.franchiseId === usableFranchise?.id)?.id ?? '');
  const [filters, setFilters] = useState<TimelineEntryFilters>({
    query: '',
    type: 'all',
    universeId: 'all',
    eraId: 'all',
    canonStatus: 'all',
    seasonNumber: 'all',
  });

  const seasonOptions = useMemo(() => (order ? getSeasonOptions(order.entries, activeIndex) : []), [order, activeIndex]);
  const eras = useMemo(
    () => (usableFranchise ? activeIndex.catalog.eras.filter((era) => era.franchiseId === usableFranchise.id).sort((a, b) => a.order - b.order) : []),
    [usableFranchise, activeIndex],
  );
  const universes = useMemo(
    () => (usableFranchise ? activeIndex.catalog.universes.filter((universe) => universe.franchiseId === usableFranchise.id) : []),
    [usableFranchise, activeIndex],
  );

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value === null || value === '') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const handleModeChange = (modeKey: string) => updateParam('mode', modeKey);
  const handleChartChange = (next: ChartKey) => {
    setChart(next);
    updateParam('chart', next === 'chronoriver' ? null : next);
  };
  const handleLevelChange = (nextLevel: 'beginner' | 'complete') => {
    updatePreferences({ viewingLevel: nextLevel });
    const nextModes = nextLevel === 'beginner' ? allModes.filter((mode) => mode.level !== 'complete') : allModes;
    const fallbackKey = nextLevel === 'beginner' ? nextModes[0]?.key : allModes.find((mode) => mode.key === 'complete-multiverse')?.key ?? allModes[0]?.key;
    if (activeModeKey && nextModes.some((mode) => mode.key === activeModeKey)) return;
    if (fallbackKey) updateParam('mode', fallbackKey);
    notify(nextLevel === 'beginner' ? 'Beginner path selected — curated orders only' : 'Complete path selected — all orders available', 'info');
  };

  const isEntryChart = chart === 'chronoriver' || chart === 'list' || chart === 'eragrid';
  const filteredEntries = useMemo(() => {
    if (!order) return [];
    if (!isEntryChart) return order.entries;
    return order.entries.filter((entry) => entryMatchesFilters(entry, filters, activeIndex));
  }, [order, isEntryChart, filters, activeIndex]);

  if (!usableFranchise) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={Layers} title="Explorer unavailable" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This franchise is not published yet, or no timeline data is available. Preview unpublished drafts from the Admin Dashboard.
          </EmptyState>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={ListOrdered} title="No timeline orders yet" action={<Link to="/admin?tab=franchises" className="btn btn-primary btn-sm">Open Admin Dashboard</Link>}>
            {usableFranchise.name} has no enabled viewing order yet. Create or publish one in Admin.
          </EmptyState>
        </div>
      </div>
    );
  }

  const activeFilterCount = [
    filters.query,
    filters.type !== 'all' && filters.type ? 'type' : '',
    filters.universeId !== 'all' ? 'universe' : '',
    filters.eraId !== 'all' ? 'era' : '',
    filters.canonStatus !== 'all' ? 'canon' : '',
    filters.seasonNumber !== 'all' && filters.seasonNumber !== undefined ? 'season' : '',
  ].filter(Boolean).length;
  const filteredWatched = filteredEntries.filter((entry) => entry.entryKind !== 'note' && entry.workId && (entry.episodeId ? progress.watchedEpisodes[entry.episodeId] : false)).length;
  void filteredWatched;

  const chartInfo = CHART_TITLES[chart] ?? CHART_TITLES.chronoriver;
  const dedicatedLinks: Record<string, string> = {
    earthmatrix: `/franchise/${usableFranchise.slug}/multiverse`,
    canontree: `/franchise/${usableFranchise.slug}/multiverse?view=canon`,
    timefracture: `/franchise/${usableFranchise.slug}/multiverse?view=fracture`,
    eventchain: `/franchise/${usableFranchise.slug}/crossovers`,
    pulse: '/progress',
  };
  const coreSeries = (activeIndex.worksByFranchise.get(usableFranchise.id) ?? []).filter((work) => work.kind === 'series');
  void coreSeries;

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usableFranchise.accent, ['--franchise-accent-2' as string]: usableFranchise.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: usableFranchise.name, to: `/franchise/${usableFranchise.slug}` }, { label: 'Timeline Explorer' }]} />

      <div className="page-hero" style={{ padding: '24px 26px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div style={{ minWidth: 0, flex: '1 1 440px' }}>
            <div className="chip-row" style={{ marginBottom: 6 }}>
              <span className="tag tag-accent"><Sparkles size={11} /> Interactive Timeline Explorer</span>
              <span className="tag">{usableFranchise.name}</span>
            </div>
            <h1 style={{ fontSize: 'clamp(36px, 4.6vw, 60px)' }}>{activeMode?.label ?? order.name}</h1>
            <p className="lede" style={{ marginTop: 8 }}>{activeMode?.description ?? order.description}</p>
          </div>
          <div className="chip-row hero-actions-row">
            <Link to={`/franchise/${usableFranchise.slug}/watch-orders`} className="btn btn-outline btn-sm"><ListOrdered size={14} /> Watch Orders</Link>
            <Link to={`/franchise/${usableFranchise.slug}/multiverse`} className="btn btn-outline btn-sm"><Globe2 size={14} /> Multiverse</Link>
            <Link to={`/franchise/${usableFranchise.slug}/crossovers`} className="btn btn-outline btn-sm"><Crosshair size={14} /> Crossovers</Link>
          </div>
        </div>
      </div>

      <div className="explorer-toolbar" style={{ marginTop: 14 }}>
        <div className="toolbar-group explorer-order-group">
          <span className="toolbar-label">Order</span>
          <select className="field" value={activeModeKey ?? order.modeKey} onChange={(event) => handleModeChange(event.target.value)} aria-label="Viewing order">
            {modeOptions.map((mode) => (
              <option key={mode.key} value={mode.key}>
                {mode.label} ({mode.level === 'beginner' ? 'beginner' : mode.level === 'complete' ? 'complete' : 'reference'})
              </option>
            ))}
          </select>
        </div>
        <div className="toolbar-group explorer-path-group" role="group" aria-label="Beginner or complete viewing path">
          <span className="toolbar-label">Path</span>
          <div className="path-switch">
            <button type="button" className={`chip ${level === 'beginner' ? 'active' : ''}`} onClick={() => handleLevelChange('beginner')} aria-pressed={level === 'beginner'}>
              Beginner
            </button>
            <button type="button" className={`chip ${level === 'complete' ? 'active' : ''}`} onClick={() => handleLevelChange('complete')} aria-pressed={level === 'complete'}>
              Complete
            </button>
          </div>
        </div>
        <div className="toolbar-group explorer-meta hide-mobile">
          <span className="tag tag-accent">{order.entries.length} entries</span>
          <span className="tag">{order.orderKind}</span>
          {order.sourceSheet && <span className="tag">Sheet: {order.sourceSheet}</span>}
        </div>
      </div>

      <div style={{ marginTop: 12, overflowX: 'auto' }}>
        <div className="tabbar" role="tablist" aria-label="Timeline charts">
          {allowedCharts.map((tab) => (
            <button key={tab.key} type="button" role="tab" aria-selected={chart === tab.key} className={`tab ${chart === tab.key ? 'active' : ''}`} onClick={() => handleChartChange(tab.key)}>
              <tab.icon size={14} /> {tab.label}
            </button>
          ))}
        </div>
      </div>

      {chartParam === 'earthmatrix-full' && (
        <div className="inset" style={{ padding: '9px 12px', marginTop: 10, fontSize: 12.5, color: 'var(--muted)' }}>
          EarthMatrix works best as a full-page explorer. <Link to={`/franchise/${usableFranchise.slug}/multiverse`} className="btn-link">Open Multiverse Explorer <ArrowRight size={12} /></Link>
        </div>
      )}

      {isEntryChart && (
        <div className="glass explorer-filters">
          <div className="explorer-filters-row">
            <div className="explorer-search-field">
              <label className="field-label" htmlFor="explorer-search">Find in this order</label>
              <div style={{ position: 'relative' }}>
                <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--faint)' }} aria-hidden="true" />
                <input id="explorer-search" aria-label="Find in this order" className="field" style={{ paddingLeft: 32 }} placeholder="Title, episode, note or code…" value={filters.query ?? ''} onChange={(event) => setFilters((prev) => ({ ...prev, query: event.target.value }))} />
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm mobile-only explorer-filter-toggle"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              aria-controls="explorer-filter-selects"
            >
              <SlidersHorizontal size={15} /> Filters
              {activeFilterCount > 0 && <span className="filter-count">{activeFilterCount}</span>}
            </button>
            <div id="explorer-filter-selects" className={`explorer-filter-selects ${filtersOpen ? 'open' : ''}`}>
              <div className="filter-field" style={{ minWidth: 116 }}>
                <label className="field-label" htmlFor="filter-type">Type</label>
                <select id="filter-type" className="field" value={filters.type ?? 'all'} onChange={(event) => setFilters((prev) => ({ ...prev, type: event.target.value as TimelineEntryFilters['type'] }))}>
                  <option value="all">All types</option>
                  <option value="series">Series</option>
                  <option value="film">Film</option>
                  <option value="comic">Comic</option>
                </select>
              </div>
              <div className="filter-field" style={{ minWidth: 150 }}>
                <label className="field-label" htmlFor="filter-universe">Universe</label>
                <select id="filter-universe" className="field" value={filters.universeId ?? 'all'} onChange={(event) => setFilters((prev) => ({ ...prev, universeId: event.target.value }))}>
                  <option value="all">All universes</option>
                  {universes.map((universe) => (
                    <option key={universe.id} value={universe.id}>{universe.shortName || universe.name}</option>
                  ))}
                </select>
              </div>
              <div className="filter-field" style={{ minWidth: 156 }}>
                <label className="field-label" htmlFor="filter-era">Year / era</label>
                <select id="filter-era" className="field" value={filters.eraId ?? 'all'} onChange={(event) => setFilters((prev) => ({ ...prev, eraId: event.target.value }))}>
                  <option value="all">All eras</option>
                  {eras.map((era) => (
                    <option key={era.id} value={era.id}>{era.name}</option>
                  ))}
                </select>
              </div>
              <div className="filter-field" style={{ minWidth: 140 }}>
                <label className="field-label" htmlFor="filter-canon">Canon status</label>
                <select id="filter-canon" className="field" value={filters.canonStatus ?? 'all'} onChange={(event) => setFilters((prev) => ({ ...prev, canonStatus: event.target.value }))}>
                  <option value="all">Any canon status</option>
                  <option value="main">Main continuity</option>
                  <option value="alternate">Alternate continuity</option>
                  <option value="adjacent">Adjacent / unconfirmed</option>
                  <option value="disputed">Disputed continuity</option>
                  <option value="unconfirmed">Unconfirmed</option>
                </select>
              </div>
              <div className="filter-field" style={{ minWidth: 140 }}>
                <label className="field-label" htmlFor="filter-season">Season</label>
                <select id="filter-season" className="field" value={filters.seasonNumber === undefined || filters.seasonNumber === 'all' ? 'all' : String(filters.seasonNumber)} onChange={(event) => setFilters((prev) => ({ ...prev, seasonNumber: event.target.value === 'all' ? 'all' : Number(event.target.value) }))}>
                  <option value="all">All seasons</option>
                  {seasonOptions.map((option) => (
                    <option key={`${option.workId}-${option.seasonNumber}`} value={option.seasonNumber}>{option.workTitle} S{option.seasonNumber}</option>
                  ))}
                </select>
              </div>
              {activeFilterCount > 0 && (
                <button type="button" className="btn btn-ghost btn-sm explorer-filter-reset" onClick={() => setFilters({ query: '', type: 'all', universeId: 'all', eraId: 'all', canonStatus: 'all', seasonNumber: 'all' })}>
                  <RotateCcw size={14} /> Reset ({activeFilterCount})
                </button>
              )}
            </div>
          </div>
          <div className="faint explorer-filter-summary">
            Showing {filteredEntries.length} of {order.entries.length} entries · filters drive ChronoRiver, EraGrid and Order List together.
          </div>
        </div>
      )}

      <div className="chart-shell" style={{ marginTop: 14 }}>
        <div className="chart-header">
          <div>
            <h2>{chartInfo.title}</h2>
            <p>{chartInfo.description}</p>
          </div>
          <div className="chip-row">
            {dedicatedLinks[chart] && (
              <Link to={dedicatedLinks[chart]} className="btn btn-outline btn-sm">
                <ExternalLink size={14} /> Open dedicated page
              </Link>
            )}
            {isEntryChart && (
              <Link to={`/franchise/${usableFranchise.slug}/watch-orders?order=${order.id}`} className="btn btn-ghost btn-sm">
                <ListOrdered size={14} /> Watch order page
              </Link>
            )}
          </div>
        </div>
        <div className="chart-body">
          {chart === 'chronoriver' && (
            <ChronoRiver order={order} entries={filteredEntries} onSelectEntry={setSelectedEntry} selectedEntryId={selectedEntry?.id} />
          )}
          {chart === 'list' && (
            <OrderList order={order} entries={filteredEntries} selectedEntryId={selectedEntry?.id} onSelect={setSelectedEntry} maxHeight={660} />
          )}
          {chart === 'eragrid' && (
            <EraGrid franchise={usableFranchise} entries={filteredEntries} onSelectEntry={setSelectedEntry} selectedEntryId={selectedEntry?.id} />
          )}
          {chart === 'seasonmatrix' && <SeasonMatrix franchise={usableFranchise} />}
          {chart === 'eventchain' && <EventChain franchise={usableFranchise} />}
          {chart === 'earthmatrix' && (
            <div>
              <EarthMatrixGraph franchise={usableFranchise} selectedUniverseId={selectedUniverseId} onSelectUniverse={setSelectedUniverseId} />
              <div className="chip-row" style={{ marginTop: 12 }}>
                {universes.map((universe) => (
                  <button key={universe.id} type="button" className={`chip ${selectedUniverseId === universe.id ? 'active' : ''}`} onClick={() => setSelectedUniverseId(universe.id)}>
                    <span className="dot" style={{ color: universe.color }} /> {universe.shortName || universe.name}
                  </button>
                ))}
                <Link to={`/franchise/${usableFranchise.slug}/multiverse?universe=${selectedUniverseId}`} className="btn btn-primary btn-sm">
                  Open full Multiverse Explorer <ArrowRight size={14} />
                </Link>
              </div>
              <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>
                EarthMatrix relationships are listed as text in the Multiverse Explorer for screen readers and reduced-motion users.
              </p>
            </div>
          )}
          {chart === 'canontree' && (
            <div>
              <CanonTreeGraph franchise={usableFranchise} />
              <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>
                Text alternative: {usableFranchise.name} has {activeIndex.catalog.continuities.filter((c) => c.franchiseId === usableFranchise.id).length} continuity nodes in its CanonTree. See the Multiverse Explorer for descriptions and evidence.
              </p>
            </div>
          )}
          {chart === 'timefracture' && <TimeFracture franchise={usableFranchise} />}
          {chart === 'herojourney' && <HeroJourney franchise={usableFranchise} />}
          {chart === 'pulse' && <UniversePulse franchiseId={usableFranchise.id} compact />}
        </div>
      </div>

      <div className="glass-soft" style={{ padding: 14, marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="muted" style={{ fontSize: 12.5, maxWidth: '80ch' }}>
          <strong style={{ color: 'var(--text-soft)' }}>{order.name}</strong> — {order.description}
        </div>
        <Link to="/atlas" className="btn btn-outline btn-sm"><Compass size={14} /> Open TimelineAtlas</Link>
      </div>

      <EntryDrawer entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
