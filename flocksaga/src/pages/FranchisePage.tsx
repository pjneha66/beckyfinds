import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  CalendarRange,
  Compass,
  Crosshair,
  Film,
  GitBranch,
  Globe2,
  Layers,
  ListOrdered,
  Orbit,
  Play,
  Plus,
  Sparkles,
  Tv,
  UserRound,
  Zap,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Poster } from '../components/Poster';
import { Breadcrumbs, CanonTag, CertaintyTag, EmptyState, KindTag, ProgressBar, SectionHead, SourceRefLine } from '../components/ui';
import { UniversePulse } from '../components/charts/UniversePulse';
import {
  computeProgress,
  formatYearRange,
  getCanonLabel,
  getDefaultOrder,
  getEnabledModes,
  getVisibleFranchises,
  getWorksForUniverse,
} from '../lib/catalog';

export function FranchisePage() {
  const { slug } = useParams();
  const { activeIndex, activeCatalog, previewDraft, progress } = useApp();
  const rawFranchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const visible = rawFranchise ? getVisibleFranchises(activeCatalog, previewDraft).some((item) => item.id === rawFranchise.id) : false;
  const franchise = rawFranchise && visible ? rawFranchise : undefined;
  useSeo(franchise ? `${franchise.name} Overview` : 'Franchise not found', franchise?.tagline);

  const [workFilter, setWorkFilter] = useState<'all' | 'series' | 'film' | 'comic'>('all');

  const stats = useMemo(() => {
    if (!franchise) return null;
    const works = activeIndex.worksByFranchise.get(franchise.id) ?? [];
    const orders = activeIndex.ordersByFranchise.get(franchise.id) ?? [];
    const universes = activeIndex.catalog.universes.filter((universe) => universe.franchiseId === franchise.id);
    const events = activeIndex.catalog.events.filter((event) => event.franchiseId === franchise.id);
    const episodes = activeIndex.catalog.episodes.filter((episode) => works.some((work) => work.id === episode.workId));
    const eras = activeIndex.catalog.eras.filter((era) => era.franchiseId === franchise.id).sort((a, b) => a.order - b.order);
    const anomalies = activeIndex.catalog.anomalies.filter((anomaly) => anomaly.franchiseId === franchise.id);
    const openAnomalies = anomalies.filter((anomaly) => anomaly.status === 'open').length;
    return { works, orders, universes, events, episodes, eras, anomalies, openAnomalies };
  }, [franchise, activeIndex]);

  if (!franchise || !stats) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState
            icon={Film}
            title="Franchise not found"
            action={<Link to="/franchises" className="btn btn-primary btn-sm">Back to all franchises</Link>}
          >
            This franchise does not exist in the active catalog, or it has not been published yet. If you are an administrator, open the Admin Dashboard to publish it.
          </EmptyState>
        </div>
      </div>
    );
  }

  if (franchise.status === 'upcoming') {
    return (
      <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: franchise.accent, ['--franchise-accent-2' as string]: franchise.accent2 }}>
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: franchise.name }]} />
        <div className="page-hero">
          <div className="chip-row" style={{ marginBottom: 8 }}>
            <span className="tag tag-warm">Upcoming franchise</span>
            <span className="tag">{franchise.eraLabel}</span>
            <span className="tag">{franchise.universeLabel}</span>
          </div>
          <h1>{franchise.name}</h1>
          <p className="lede">{franchise.description}</p>
          <div className="page-hero-actions">
            <Link to="/franchises" className="btn btn-outline"><ArrowRight size={15} /> All franchises</Link>
            <Link to="/admin?tab=imports" className="btn btn-primary"><Plus size={15} /> Import data in Admin</Link>
          </div>
        </div>
        <div className="glass" style={{ padding: 24, marginTop: 18 }}>
          <div className="kicker">No invented data</div>
          <h2 className="display" style={{ fontSize: 34, marginTop: 5 }}>Timeline import pending</h2>
          <p className="muted" style={{ marginTop: 8, maxWidth: '72ch', lineHeight: 1.6 }}>
            {franchise.name} is explicitly marked as upcoming. Its franchise record, accent theme and era labels exist, but no universes, works, orders or episodes have been imported yet. When an administrator creates its orders, the same ChronoRiver, EraGrid, SeasonMatrix, EventChain and EarthMatrix engines will work without application code changes.
          </p>
          <div className="chip-row" style={{ marginTop: 14 }}>
            <CertaintyTag certainty="unconfirmed" />
            <span className="tag">Zero fabricated entries</span>
          </div>
        </div>
      </div>
    );
  }

  const modes = getEnabledModes(franchise, activeIndex);
  const defaultOrder = getDefaultOrder(franchise, activeIndex, 'beginner');
  const summary = computeProgress(activeIndex, progress, franchise.id);
  const filteredWorks = stats.works.filter((work) => {
    if (workFilter === 'all') return true;
    return work.kind === workFilter;
  });
  const coreSeries = filteredWorks.filter((work) => work.kind === 'series');
  const otherWorks = filteredWorks.filter((work) => work.kind !== 'series');
  const chartLinks = [
    { name: 'ChronoRiver', desc: 'Multi-track interactive timeline', to: `/franchise/${franchise.slug}/explorer?chart=chronoriver`, icon: Layers },
    { name: 'EarthMatrix', desc: 'Universe and continuity graph', to: `/franchise/${franchise.slug}/multiverse`, icon: Globe2 },
    { name: 'EventChain', desc: 'Crossover viewing order', to: `/franchise/${franchise.slug}/crossovers`, icon: Crosshair },
    { name: 'EraGrid', desc: 'Timeline by era band', to: `/franchise/${franchise.slug}/explorer?chart=eragrid`, icon: CalendarRange },
    { name: 'SeasonMatrix', desc: 'Episode-level windowed grid', to: `/franchise/${franchise.slug}/explorer?chart=seasonmatrix`, icon: Tv },
    { name: 'CanonTree', desc: 'Continuity branches', to: `/franchise/${franchise.slug}/multiverse?view=canon`, icon: GitBranch },
    { name: 'TimeFracture', desc: 'Splits, bridges and nexuses', to: `/franchise/${franchise.slug}/multiverse?view=fracture`, icon: Zap },
    { name: 'HeroJourney', desc: 'Character order explorer', to: `/franchise/${franchise.slug}/explorer?chart=herojourney`, icon: UserRound },
    { name: '3D Multiverse', desc: 'Optional Three.js orbit', to: `/franchise/${franchise.slug}/multiverse?view=orbit`, icon: Orbit },
    { name: 'UniversePulse', desc: 'Personal progress dashboard', to: '/progress', icon: Play },
    { name: 'TimelineAtlas', desc: 'Global franchise map', to: '/atlas', icon: Compass },
  ];

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: franchise.accent, ['--franchise-accent-2' as string]: franchise.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: franchise.name }]} />

      <div className="page-hero">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div style={{ minWidth: 0, flex: '1 1 520px' }}>
            <div className="chip-row" style={{ marginBottom: 8 }}>
              <span className="tag tag-accent"><span className="dot dot-live" /> Published franchise</span>
              <span className="tag">{franchise.eraLabel}</span>
              <span className="tag">{franchise.universeLabel}</span>
              <span className="tag">ChronoFlock engine</span>
            </div>
            <h1>{franchise.name}</h1>
            <p className="lede">{franchise.description}</p>
            <div className="page-hero-actions">
              <Link to={`/franchise/${franchise.slug}/explorer`} className="btn btn-primary">
                <Play size={15} /> Interactive Timeline Explorer
              </Link>
              <Link to={`/franchise/${franchise.slug}/watch-orders`} className="btn btn-outline">
                <ListOrdered size={15} /> Watch Orders
              </Link>
              <Link to={`/franchise/${franchise.slug}/multiverse`} className="btn btn-outline">
                <Globe2 size={15} /> Multiverse Explorer
              </Link>
              <Link to={`/franchise/${franchise.slug}/crossovers`} className="btn btn-outline">
                <Crosshair size={15} /> Crossovers
              </Link>
            </div>
          </div>
          <div className="glass-soft" style={{ padding: 16, flex: '0 1 300px', minWidth: 250 }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>Franchise at a glance</div>
            <div className="info-list">
              <div className="info-row"><span className="label">Works</span><span className="value">{stats.works.length}</span></div>
              <div className="info-row"><span className="label">Canonical episodes</span><span className="value">{stats.episodes.length}</span></div>
              <div className="info-row"><span className="label">Viewing orders</span><span className="value">{stats.orders.length}</span></div>
              <div className="info-row"><span className="label">Universes</span><span className="value">{stats.universes.length}</span></div>
              <div className="info-row"><span className="label">Crossover events</span><span className="value">{stats.events.length}</span></div>
              <div className="info-row"><span className="label">Open audit flags</span><span className="value">{stats.openAnomalies}</span></div>
            </div>
          </div>
        </div>
      </div>

      <section className="section">
        <SectionHead kicker="UniversePulse" title="Your progress in this franchise" sub="Progress is stored locally per profile and counts canonical episodes plus standalone works." action={<Link to="/progress" className="btn btn-outline btn-sm">Open full dashboard <ArrowRight size={14} /></Link>} />
        <UniversePulse franchiseId={franchise.id} compact />
        <div className="card-grid-4" style={{ marginTop: 14 }}>
          <div className="glass" style={{ padding: 16 }}>
            <div className="eyebrow">Current path</div>
            <div style={{ fontWeight: 800, marginTop: 5 }}>{defaultOrder?.name ?? 'No order yet'}</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>Preferred level: {summary.percent}% complete</div>
            <ProgressBar value={summary.percent} label="Franchise completion" />
          </div>
          <div className="glass" style={{ padding: 16 }}>
            <div className="eyebrow">Watched</div>
            <div className="display" style={{ fontSize: 34, marginTop: 3 }}>{summary.watchedUnits}<span className="faint" style={{ fontSize: 18 }}> / {summary.totalUnits}</span></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>units across every chart and order</div>
          </div>
          <div className="glass" style={{ padding: 16 }}>
            <div className="eyebrow">Completed titles</div>
            <div className="display" style={{ fontSize: 34, marginTop: 3 }}>{summary.completedTitles}<span className="faint" style={{ fontSize: 18 }}> / {summary.totalTitles}</span></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>works fully watched</div>
          </div>
          <div className="glass" style={{ padding: 16 }}>
            <div className="eyebrow">Quick actions</div>
            <div className="chip-row" style={{ marginTop: 8 }}>
              <Link to="/watchlist" className="btn btn-outline btn-sm"><Bookmark size={14} /> Watchlist</Link>
              <Link to="/custom-timelines" className="btn btn-outline btn-sm"><GitBranch size={14} /> Custom timelines</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHead
          kicker="Viewing modes"
          title="Orders available for this franchise"
          sub="Each franchise enables only the modes that apply. Source sheets are kept separate; derived orders say so."
          action={<Link to={`/franchise/${franchise.slug}/watch-orders`} className="btn btn-outline btn-sm">Compare all orders <ArrowRight size={14} /></Link>}
        />
        <div className="card-grid-3">
          {modes.map((mode) => {
            const order = mode.orderId ? activeIndex.orderById.get(mode.orderId) : undefined;
            if (!order) return null;
            const watchable = order.entries.filter((entry) => entry.entryKind !== 'note').length;
            return (
              <Link key={mode.key} to={`/franchise/${franchise.slug}/explorer?mode=${mode.key}`} className="glass" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                  <span className="icon-badge"><ListOrdered size={17} /></span>
                  <div className="chip-row">
                    <span className="tag tag-accent">{mode.level === 'beginner' ? 'Beginner path' : mode.level === 'complete' ? 'Complete path' : 'Reference'}</span>
                    <CertaintyTag certainty={order.certainty} short />
                  </div>
                </div>
                <h3 className="display" style={{ fontSize: 26 }}>{mode.label}</h3>
                <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>{mode.description}</p>
                <div className="faint" style={{ fontSize: 11.5, marginTop: 'auto', display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
                  <span>{order.entries.length} entries</span>
                  <span>{watchable} watchable</span>
                  {mode.sourceSheet && <span>Sheet: {mode.sourceSheet}</span>}
                </div>
                <span className="btn-link" style={{ fontSize: 12.5 }}>Open in ChronoRiver <ArrowRight size={13} /></span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="section">
        <SectionHead kicker="Signature charts" title="Every view of the timeline" sub="Each chart uses the same normalized catalog. All controls work against live data, not mockups." />
        <div className="feature-icon-row">
          {chartLinks.map((chart) => (
            <Link key={chart.name} to={chart.to} className="feature-tile" style={{ minHeight: 112 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="icon-badge" style={{ width: 32, height: 32, borderRadius: 10 }}><chart.icon size={16} /></span>
                <h3 style={{ fontSize: 22 }}>{chart.name}</h3>
              </div>
              <p>{chart.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <SectionHead
          kicker="Eras &amp; continuity"
          title="Era bands and connected universes"
          sub="Era labels are franchise-specific. Universe relationships distinguish what the source states from editorial groupings."
        />
        <div className="card-grid-2" style={{ alignItems: 'start' }}>
          <div className="glass" style={{ padding: 20 }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Era bands ({stats.eras.length})</div>
            <div className="chip-row">
              {stats.eras.map((era) => (
                <Link key={era.id} to={`/franchise/${franchise.slug}/explorer?chart=eragrid&mode=complete-multiverse&era=${era.id}`} className="chip">
                  <CalendarRange size={12} /> {era.name}
                </Link>
              ))}
            </div>
            <p className="faint" style={{ fontSize: 11.5, marginTop: 12, lineHeight: 1.5 }}>
              Year bands are narrative groups preserved from the source workbook, not calendar years. “Anytime during Year Six and Seven” and “Anytime after Year Eight” are stored exactly as written.
            </p>
          </div>
          <div className="glass" style={{ padding: 20 }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Universes &amp; continuities ({stats.universes.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats.universes.map((universe) => (
                <Link key={universe.id} to={`/franchise/${franchise.slug}/multiverse?universe=${universe.id}`} className="result-row" style={{ padding: '10px 12px' }}>
                  <span className="dot" style={{ color: universe.color, width: 9, height: 9 }} />
                  <div className="result-body">
                    <h3>{universe.name}</h3>
                    <p>{getWorksForUniverse(universe.id, activeIndex).length} productions · {universe.kind} · {universe.certainty === 'unconfirmed' ? 'editorial/unconfirmed' : 'curated'}</p>
                  </div>
                  <CertaintyTag certainty={universe.certainty} short />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHead
          kicker="Content library"
          title="Series, films and comics"
          sub="Every work keeps a stable content ID and links back to its source rows. Episode-level data exists only where the workbook supplies it."
          action={
            <div className="chip-row" role="group" aria-label="Filter works by kind">
              {(['all', 'series', 'film', 'comic'] as const).map((kind) => (
                <button key={kind} type="button" className={`chip ${workFilter === kind ? 'active' : ''}`} onClick={() => setWorkFilter(kind)} aria-pressed={workFilter === kind}>
                  {kind === 'all' ? `All · ${stats.works.length}` : kind === 'series' ? `Series · ${stats.works.filter((w) => w.kind === 'series').length}` : kind === 'film' ? `Films · ${stats.works.filter((w) => w.kind === 'film').length}` : `Comics · ${stats.works.filter((w) => w.kind === 'comic').length}`}
                </button>
              ))}
            </div>
          }
        />
        {filteredWorks.length === 0 ? (
          <div className="glass"><EmptyState icon={Film} title="No works of this kind">Choose another content type.</EmptyState></div>
        ) : (
          <>
            {coreSeries.length > 0 && (
              <>
                <div className="eyebrow" style={{ marginBottom: 10 }}>Series ({coreSeries.length})</div>
                <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))' }}>
                  {coreSeries.map((work) => {
                    const episodes = activeIndex.episodesByWork.get(work.id) ?? [];
                    return (
                      <Link key={work.id} to={`/franchise/${franchise.slug}/series/${work.id}`} className="media-card">
                        <Poster work={work} />
                        <div>
                          <h3>{work.title}</h3>
                          <p>{formatYearRange(work)} · {episodes.length > 0 ? `${episodes.length} episodes` : 'No episode rows in source'}</p>
                          <div className="chip-row" style={{ marginTop: 6 }}>
                            <CanonTag status={work.canonStatus} />
                            {work.episodeData === 'partial' && <span className="tag tag-warm">Data flags</span>}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}
            {otherWorks.length > 0 && (
              <>
                <div className="eyebrow" style={{ margin: '24px 0 10px' }}>Films, comics and other productions ({otherWorks.length})</div>
                <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                  {otherWorks.map((work) => (
                    <Link key={work.id} to={`/franchise/${franchise.slug}/movie/${work.id}`} className="media-card">
                      <Poster work={work} />
                      <div>
                        <h3>{work.title}</h3>
                        <p>{formatYearRange(work)}</p>
                        <div className="chip-row" style={{ marginTop: 6 }}>
                          <KindTag kind={work.kind} />
                          <CanonTag status={work.canonStatus} />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>

      <section className="section">
        <div className="card-grid-2" style={{ alignItems: 'start' }}>
          <div className="glass" style={{ padding: 20 }}>
            <div className="kicker">Crossover chain</div>
            <h2 className="display" style={{ fontSize: 30, marginTop: 4, marginBottom: 8 }}>{stats.events.length} documented events</h2>
            <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Spoiler-free descriptions. Episodes marked “derived” come from workbook range splits and are labelled individually.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {stats.events.map((event) => (
                <Link key={event.id} to={`/franchise/${franchise.slug}/crossovers?event=${event.id}`} className="result-row" style={{ padding: '9px 12px' }}>
                  <span className="icon-badge" style={{ width: 30, height: 30, borderRadius: 9 }}><Crosshair size={14} /></span>
                  <div className="result-body">
                    <h3>{event.order}. {event.name}</h3>
                    <p>{event.eraLabel} · {event.items.length} items</p>
                  </div>
                  <ArrowRight size={14} style={{ color: 'var(--faint)' }} />
                </Link>
              ))}
            </div>
            <Link to={`/franchise/${franchise.slug}/crossovers`} className="btn btn-outline btn-sm" style={{ marginTop: 12 }}>Open Crossover Explorer <ArrowRight size={14} /></Link>
          </div>
          <div className="glass" style={{ padding: 20 }}>
            <div className="kicker">Data accuracy &amp; provenance</div>
            <h2 className="display" style={{ fontSize: 30, marginTop: 4, marginBottom: 8 }}>What you are looking at</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, color: 'var(--muted)', lineHeight: 1.55 }}>
              <div><CertaintyTag certainty="editorial" /> Curated order and multiverse placements from the credited workbook; not labelled “officially confirmed”.</div>
              <div><CertaintyTag certainty="release" /> Episode rows and airdates from the Episodic Release Order sheet. Missing metadata stays missing.</div>
              <div><CertaintyTag certainty="derived" /> Crossover items inferred from the points where the workbook splits a range; flagged on every event and entry.</div>
              <div><CertaintyTag certainty="unconfirmed" /> Editorial continuity groupings not stated in the workbook: DCEU films, adjacent DC series and legacy DC placements.</div>
            </div>
            <div style={{ borderTop: '1px solid var(--border)', marginTop: 14, paddingTop: 12 }}>
              <div className="eyebrow" style={{ marginBottom: 7 }}>Source &amp; audit</div>
              <SourceRefLine refs={[{ sourceId: franchise.sourceIds[0], sheet: stats.orders[0]?.sourceSheet }]} index={activeIndex} />
              <div className="chip-row" style={{ marginTop: 10 }}>
                <Link to="/sources" className="btn btn-outline btn-sm">Sources &amp; Credits</Link>
                <Link to="/admin?tab=audit" className="btn btn-ghost btn-sm">Open audit queue ({stats.openAnomalies})</Link>
                <Link to="/admin?tab=preview" className="btn btn-ghost btn-sm">Preview unpublished changes</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
