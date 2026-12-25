import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  Search,
  ShieldCheck,
  Sparkles,
  Tv,
  UserRound,
  Zap,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Poster } from '../components/Poster';
import { CertaintyTag, ProgressBar, SectionHead } from '../components/ui';
import {
  formatEntryShort,
  getDefaultOrder,
  getNextUp,
  getVisibleFranchises,
  isEntryComplete,
  isEntryWatchable,
  resolveEntryEpisodes,
} from '../lib/catalog';

const CHART_TILES = [
  { key: 'chronoriver', name: 'ChronoRiver', desc: 'Multi-track timeline with zoom, pan, crossover links and episode expansion.', icon: Layers, color: '#28d58a' },
  { key: 'earthmatrix', name: 'EarthMatrix', desc: 'Interactive universe map with continuity edges and disputed links.', icon: Globe2, color: '#6ea8ff' },
  { key: 'eventchain', name: 'EventChain', desc: 'Crossover viewing order with prerequisites and event completion.', icon: Crosshair, color: '#ffb454' },
  { key: 'eragrid', name: 'EraGrid', desc: 'Content organised by each franchise’s own eras and year bands.', icon: CalendarRange, color: '#b388ff' },
  { key: 'seasonmatrix', name: 'SeasonMatrix', desc: 'Windowed episode grid with airdates, positions and watch status.', icon: Tv, color: '#31d7d0' },
  { key: 'canontree', name: 'CanonTree', desc: 'Main continuity, alternate branches, spin-offs and unconfirmed links.', icon: GitBranch, color: '#ff8fc8' },
  { key: 'timefracture', name: 'TimeFracture', desc: 'Bridges, splits and crossover nexuses documented in the source.', icon: Zap, color: '#ff6b6b' },
  { key: 'herojourney', name: 'HeroJourney', desc: 'Selected character appearances in chronological or release order.', icon: UserRound, color: '#5aa7ff' },
  { key: 'universe-3d', name: '3D Multiverse Orbit', desc: 'Optional Three.js exploration of universes and continuity bridges.', icon: Orbit, color: '#e0aaff' },
  { key: 'pulse', name: 'UniversePulse', desc: 'Personal progress dashboard across eras, seasons and universes.', icon: Play, color: '#28d58a' },
  { key: 'atlas', name: 'TimelineAtlas', desc: 'Global navigation chart of franchises and connected universes.', icon: Compass, color: '#ffb454' },
  { key: 'watchlist', name: 'Watchlist & Custom Timelines', desc: 'Save titles, build your own order and share it with a link.', icon: Bookmark, color: '#b388ff' },
];

export function HomePage() {
  useSeo('Every Universe. Every Timeline. In Order.', 'FlockSaga ChronoFlock: explore release orders, curated watch orders, multiverse maps and crossover chains. Arrowverse is live.');
  const { activeCatalog, activeIndex, progress, user, previewDraft } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const visibleFranchises = getVisibleFranchises(activeCatalog, previewDraft);
  const published = visibleFranchises.filter((franchise) => franchise.status === 'published');
  const upcoming = visibleFranchises.filter((franchise) => franchise.status === 'upcoming');
  const featured = published.find((franchise) => franchise.featured) ?? published[0];

  const featuredStats = useMemo(() => {
    if (!featured) return null;
    const orders = activeIndex.ordersByFranchise.get(featured.id) ?? [];
    const recommended = orders.find((order) => order.modeKey === 'recommended');
    const multiverse = orders.find((order) => order.modeKey === 'complete-multiverse');
    const episodic = orders.find((order) => order.modeKey === 'episodic');
    const episodes = activeIndex.catalog.episodes.filter((episode) => activeIndex.workById.get(episode.workId)?.franchiseId === featured.id);
    const works = activeIndex.worksByFranchise.get(featured.id) ?? [];
    const events = activeIndex.catalog.events.filter((event) => event.franchiseId === featured.id);
    const universes = activeIndex.catalog.universes.filter((universe) => universe.franchiseId === featured.id);
    return {
      orders,
      recommended,
      multiverse,
      episodic,
      episodes,
      works,
      events,
      universes,
      enabledModes: featured.modes.filter((mode) => mode.enabled).length,
    };
  }, [featured, activeIndex]);

  const coverWorks = useMemo(() => {
    if (!featured) return [];
    const ids = featured.coverWorkIds.length > 0 ? featured.coverWorkIds : (activeIndex.worksByFranchise.get(featured.id) ?? []).map((work) => work.id);
    return ids.map((id) => activeIndex.workById.get(id)).filter((work): work is NonNullable<typeof work> => Boolean(work)).slice(0, 6);
  }, [featured, activeIndex]);

  const highlights = useMemo(() => {
    if (!featured) return [];
    return (activeIndex.worksByFranchise.get(featured.id) ?? [])
      .filter((work) => work.kind === 'series' && work.poster)
      .slice(0, 12);
  }, [featured, activeIndex]);

  const continueData = useMemo(() => {
    if (!featured) return null;
    const order = getDefaultOrder(featured, activeIndex, user.preferences.viewingLevel) ?? getDefaultOrder(featured, activeIndex, 'beginner');
    if (!order) return null;
    const nextUp = getNextUp(order, activeIndex, progress);
    const entry = nextUp.entry;
    const work = entry?.workId ? activeIndex.workById.get(entry.workId) : undefined;
    const episodes = entry ? resolveEntryEpisodes(entry, activeIndex) : [];
    const resume = nextUp.resumeEpisode;
    const target = resume && work
      ? `/franchise/${featured.slug}/series/${work.id}/season/${resume.seasonNumber}/episode/${resume.episodeNumber}`
      : work
        ? work.kind === 'series'
          ? `/franchise/${featured.slug}/series/${work.id}`
          : `/franchise/${featured.slug}/movie/${work.id}`
        : `/franchise/${featured.slug}/watch-orders`;
    return { order, nextUp, entry, work, episodes, resume, target };
  }, [featured, activeIndex, progress, user.preferences.viewingLevel]);

  const recentOrders = activeIndex.ordersByFranchise.get(featured?.id ?? '') ?? [];
  const hasProgress = Object.keys(progress.watchedEpisodes).length + Object.keys(progress.watchedWorks).length > 0;

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const featuredCoverage = featuredStats
    ? [
        { label: 'Recommended entries', value: featuredStats.recommended?.entries.length ?? 0 },
        { label: 'Multiverse entries', value: featuredStats.multiverse?.entries.length ?? 0 },
        { label: 'Episode rows', value: featuredStats.episodic?.entries.length ?? 0 },
        { label: 'Canonical episodes', value: featuredStats.episodes.length },
      ]
    : [];

  return (
    <div className="page page-fluid">
      <section className="home-hero">
        <div className="hero-grid">
          <div className="hero-copy reveal">
            <span className="hero-kicker">
              <span className="dot dot-live" style={{ color: 'var(--accent)' }} />
              Movies Flock presents · ChronoFlock engine
            </span>
            <h1 className="hero-title">
              Every universe.
              <span className="line-2">Every timeline. In order.</span>
            </h1>
            <p className="hero-lede">
              <strong>FlockSaga</strong> is a universal entertainment chronology platform. Follow curated watch orders, inspect release history, map multiverses and trace crossover chains — without merging sources that should stay separate.
            </p>
            <form className="hero-search" onSubmit={submitSearch} role="search">
              <Search size={18} style={{ color: 'var(--accent)', flex: 'none' }} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search franchises, series, episodes, crossovers…"
                aria-label="Search every FlockSaga timeline"
              />
              <button type="submit" className="btn btn-primary">
                <span>Search</span>
                <ArrowRight size={15} />
              </button>
            </form>
            <div className="hero-stats">
              <div className="hero-stat">
                <strong>{published.length}</strong>
                <span>Franchise live</span>
              </div>
              <div className="hero-stat">
                <strong>{featuredStats?.episodes.length ?? 0}</strong>
                <span>Episodes indexed</span>
              </div>
              <div className="hero-stat">
                <strong>{featuredStats?.events.length ?? 0}</strong>
                <span>Crossover events</span>
              </div>
              <div className="hero-stat">
                <strong>{featuredStats?.enabledModes ?? 0}</strong>
                <span>Viewing orders</span>
              </div>
            </div>
          </div>

          <div className="hero-stage reveal reveal-delay-1" aria-label={`Featured franchise: ${featured?.name ?? 'none'}`}>
            {featured ? (
              <>
                <div className="hero-poster-wall" aria-hidden="true">
                  {coverWorks.map((work) => (
                    <Poster key={work.id} work={work} showBadge={false} eager />
                  ))}
                </div>
                <div className="hero-stage-caption">
                  <div>
                    <span className="featured-label">
                      <Sparkles size={12} /> Featured franchise
                    </span>
                    <h2>{featured.name}</h2>
                    <p>{featured.tagline} {featuredStats?.orders.length} orders · {featuredStats?.works.length} works · {featuredStats?.universes.length} universes.</p>
                  </div>
                  <Link to={`/franchise/${featured.slug}/explorer`} className="btn btn-primary">
                    <Play size={15} /> Explore timeline
                  </Link>
                </div>
              </>
            ) : (
              <div className="chart-empty" style={{ paddingTop: 200 }}>
                No published franchise yet. Publish one from the Admin Dashboard.
              </div>
            )}
          </div>
        </div>
      </section>

      {featured && continueData && (
        <section className="section" aria-labelledby="continue-heading">
          <SectionHead
            kicker={hasProgress ? 'Continue watching' : 'Start here'}
            title={<span id="continue-heading">{hasProgress ? 'Pick up where you left off' : `Start ${featured.name} in the right order`}</span>}
            sub={
              hasProgress
                ? `Next unwatched entry in ${continueData.order.name}. Partial ranges resume at the first unwatched episode.`
                : `The curated watch order is the beginner-friendly path. Complete Multiverse Order stays separate and adds legacy, comics and multiverse entries.`
            }
            action={
              <Link to={`/franchise/${featured.slug}/watch-orders`} className="btn btn-outline btn-sm">
                All watch orders <ArrowRight size={14} />
              </Link>
            }
          />
          <div className="continue-card">
            {continueData.work ? (
              <Link to={continueData.target} aria-label={`Open ${continueData.work.title}`}>
                <Poster work={continueData.work} showBadge={false} />
              </Link>
            ) : (
              <span className="icon-badge" style={{ width: 64, height: 92, borderRadius: 12 }}>
                <ListOrdered size={24} />
              </span>
            )}
            <div style={{ minWidth: 0 }}>
              <div className="chip-row" style={{ marginBottom: 6 }}>
                <span className="tag tag-accent">{continueData.order.name}</span>
                {continueData.entry && <span className="tag">Entry #{continueData.entry.position}</span>}
                {continueData.entry?.entryKind === 'note' && <span className="tag">Editorial note</span>}
              </div>
              {continueData.entry ? (
                <>
                  <h3 className="clamp-2">
                    {continueData.work
                      ? `${continueData.work.title}${continueData.entry.seasonNumber !== undefined ? ` · Season ${continueData.entry.seasonNumber}` : ''}${continueData.resume ? ` · ${continueData.resume.title ?? `Episode ${continueData.resume.episodeNumber}`}` : continueData.entry.episodeLabelRaw ? ` · ${continueData.entry.episodeLabelRaw}` : ''}`
                      : formatEntryShort(continueData.entry, activeIndex)}
                  </h3>
                  <p className="muted" style={{ fontSize: 13 }}>
                    {continueData.resume
                      ? `Resume at S${String(continueData.resume.seasonNumber).padStart(2, '0')}E${String(continueData.resume.episodeNumber).padStart(2, '0')}${continueData.resume.title ? ` — ${continueData.resume.title}` : ''}.`
                      : continueData.entry.note
                        ? `Workbook note: ${continueData.entry.note}`
                        : 'Mark this entry watched when you finish it. Your progress updates across every chart.'}
                  </p>
                </>
              ) : (
                <>
                  <h3>Timeline complete</h3>
                  <p className="muted" style={{ fontSize: 13 }}>Every entry in {continueData.order.name} is marked watched. Switch to Complete Multiverse Order or start another franchise.</p>
                </>
              )}
              {continueData.entry && (
                <div style={{ marginTop: 9, maxWidth: 520 }}>
                  <ProgressBar
                    value={continueData.nextUp.totalEntries ? Math.round((continueData.nextUp.completedEntries / continueData.nextUp.totalEntries) * 100) : 0}
                    label="Order completion"
                  />
                  <div className="faint" style={{ fontSize: 11.5, marginTop: 5 }}>
                    {continueData.nextUp.completedEntries} of {continueData.nextUp.totalEntries} watchable entries complete
                  </div>
                </div>
              )}
            </div>
            <div className="continue-actions">
              {continueData.entry ? (
                <>
                  <Link to={continueData.target} className="btn btn-primary">
                    <Play size={15} /> {hasProgress ? 'Continue' : 'Start here'}
                  </Link>
                  <Link to={`/franchise/${featured.slug}/explorer?mode=${continueData.order.modeKey}`} className="btn btn-outline">
                    <Layers size={15} /> Open in Explorer
                  </Link>
                </>
              ) : (
                <Link to={`/franchise/${featured.slug}/explorer?mode=complete-multiverse`} className="btn btn-primary">
                  <Layers size={15} /> Open multiverse order
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="franchises-heading">
        <SectionHead
          kicker="Franchise atlas"
          title={<span id="franchises-heading">One engine. Every franchise.</span>}
          sub="Published franchises have full timelines. Upcoming franchises appear only when explicitly marked — their data has not been imported yet."
          action={
            <Link to="/franchises" className="btn btn-outline btn-sm">
              All franchises <ArrowRight size={14} />
            </Link>
          }
        />
        <div className="franchise-grid">
          {published.map((franchise) => {
            const works = activeIndex.worksByFranchise.get(franchise.id) ?? [];
            const episodes = activeIndex.catalog.episodes.filter((episode) => works.some((work) => work.id === episode.workId));
            const orders = activeIndex.ordersByFranchise.get(franchise.id) ?? [];
            return (
              <Link
                key={franchise.id}
                to={`/franchise/${franchise.slug}`}
                className="franchise-card"
                style={{ ['--card-accent' as string]: franchise.accent, ['--card-tint' as string]: franchise.tint }}
              >
                <div className="fc-top">
                  <span className="fc-monogram">{franchise.shortName.slice(0, 4)}</span>
                  <span className="tag tag-accent"><span className="dot dot-live" /> Published</span>
                </div>
                <div>
                  <h3>{franchise.name}</h3>
                  <p>{franchise.tagline}</p>
                </div>
                <div className="fc-foot">
                  <span>{episodes.length} episodes · {works.length} works</span>
                  <span>{orders.length} orders · {franchise.modes.filter((mode) => mode.enabled).length} modes</span>
                </div>
              </Link>
            );
          })}
          {upcoming.slice(0, 3).map((franchise) => (
            <Link
              key={franchise.id}
              to={`/franchise/${franchise.slug}`}
              className="franchise-card"
              style={{ ['--card-accent' as string]: franchise.accent, ['--card-tint' as string]: franchise.tint }}
            >
              <div className="fc-top">
                <span className="fc-monogram">{franchise.shortName.slice(0, 4)}</span>
                <span className="tag tag-warm">Upcoming</span>
              </div>
              <div>
                <h3>{franchise.name}</h3>
                <p>{franchise.tagline}</p>
              </div>
              <div className="fc-foot">
                <span>{franchise.eraLabel}</span>
                <span>Data import pending</span>
              </div>
            </Link>
          ))}
        </div>
        {upcoming.length > 3 && (
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center' }}>
            <Link to="/franchises" className="btn btn-outline btn-sm">
              View all {upcoming.length + published.length} franchises <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </section>

      {featured && featuredStats && (
        <section className="section" aria-labelledby="source-orders-heading">
          <SectionHead
            kicker="Kept separate by design"
            title={<span id="source-orders-heading">One franchise, distinct orders</span>}
            sub="ChronoFlock never merges the complete multiverse order with the curated watch order. Each order keeps its own source sheet, entries and certainty."
          />
          <div className="card-grid-4">
            {featuredCoverage.slice(0, 3).map((item, index) => (
              <div key={item.label} className="glass" style={{ padding: 18 }}>
                <div className="eyebrow" style={{ marginBottom: 6 }}>{index === 0 ? 'Curated watch order' : index === 1 ? 'Complete multiverse order' : 'Episodic release sheet'}</div>
                <div className="display" style={{ fontSize: 42, marginBottom: 3 }}>{item.value}</div>
                <div className="muted" style={{ fontSize: 12.5 }}>
                  {index === 0
                    ? 'Watch Order Only entries, preserving every source row and forward-filled year band.'
                    : index === 1
                      ? 'Includes legacy productions, comics, DCEU films, adjacent DC series and editorial notes.'
                      : 'Original spreadsheet row order preserved, including duplicate-candidate rows and flagged metadata gaps.'}
                </div>
                <div className="chip-row" style={{ marginTop: 12 }}>
                  <CertaintyTag certainty={index === 2 ? 'release' : 'editorial'} short />
                  <span className="tag">Source-attributed</span>
                </div>
              </div>
            ))}
            <div className="glass" style={{ padding: 18 }}>
              <div className="eyebrow" style={{ marginBottom: 6 }}>Data integrity</div>
              <div className="display" style={{ fontSize: 42, marginBottom: 3 }}>{activeIndex.catalog.audit.counts.anomaliesTotal}</div>
              <div className="muted" style={{ fontSize: 12.5 }}>
                flagged items in the audit queue: missing metadata, malformed code, duplicate candidates and editorial inference. Nothing is silently corrected.
              </div>
              <div className="chip-row" style={{ marginTop: 12 }}>
                <Link to="/sources" className="btn btn-outline btn-sm">Sources &amp; audit</Link>
                <Link to="/admin?tab=audit" className="btn btn-ghost btn-sm">Review queue</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="charts-heading">
        <SectionHead
          kicker="Signature charts"
          title={<span id="charts-heading">Explore a timeline from every angle</span>}
          sub="Every chart is interactive, has a list alternative, and links back to source rows. Data-heavy views are windowed or loaded on demand."
        />
        <div className="feature-icon-row">
          {CHART_TILES.map((tile) => {
            const featuredSlug = featured?.slug ?? 'arrowverse';
            const target =
              tile.key === 'watchlist'
                ? '/watchlist'
                : tile.key === 'pulse'
                  ? '/progress'
                  : tile.key === 'atlas'
                    ? '/atlas'
                    : tile.key === 'earthmatrix'
                      ? `/franchise/${featuredSlug}/multiverse`
                      : tile.key === 'universe-3d'
                        ? `/franchise/${featuredSlug}/multiverse?view=orbit`
                        : tile.key === 'eventchain'
                          ? `/franchise/${featuredSlug}/crossovers`
                          : tile.key === 'canontree'
                            ? `/franchise/${featuredSlug}/multiverse?view=canon`
                            : tile.key === 'timefracture'
                              ? `/franchise/${featuredSlug}/multiverse?view=fracture`
                              : tile.key === 'seasonmatrix'
                                ? `/franchise/${featuredSlug}/explorer?chart=seasonmatrix`
                                : `/franchise/${featuredSlug}/explorer?chart=${tile.key}`;
            return (
              <Link key={tile.key} to={target} className="feature-tile" style={{ ['--tile-accent' as string]: tile.color }}>
                <span className="icon-badge" style={{ background: `${tile.color}1c`, color: tile.color }}>
                  <tile.icon size={18} aria-hidden="true" />
                </span>
                <h3>{tile.name}</h3>
                <p>{tile.desc}</p>
                <span className="btn-link" style={{ fontSize: 12, marginTop: 'auto' }}>
                  Open chart <ArrowRight size={13} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {featured && highlights.length > 0 && (
        <section className="section" aria-labelledby="poster-grid-heading">
          <SectionHead
            kicker="Franchise poster grid"
            title={<span id="poster-grid-heading">Inside {featured.name}</span>}
            sub="Series with canonical episode rows. Poster artwork is legally sourced and credited on the Sources page."
            action={
              <Link to="/franchises" className="btn btn-outline btn-sm">
                Browse franchises <ArrowRight size={14} />
              </Link>
            }
          />
          <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {highlights.map((work) => {
              const episodes = activeIndex.episodesByWork.get(work.id) ?? [];
              return (
                <Link key={work.id} to={`/franchise/${featured.slug}/series/${work.id}`} className="media-card">
                  <Poster work={work} showBadge={false} />
                  <div>
                    <h3>{work.title}</h3>
                    <p>{episodes.length} episodes · {work.canonStatus === 'main' ? 'Main continuity' : work.canonStatus === 'disputed' ? 'Disputed continuity' : 'Adjacent continuity'}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="updates-heading">
        <SectionHead
          kicker="Recently updated"
          title={<span id="updates-heading">Timeline updates & source status</span>}
          sub="Published catalog changes and data provenance. Draft changes are visible only in Admin preview until published."
        />
        <div className="card-grid-2">
          {published.map((franchise) => (
            <div key={franchise.id} className="glass" style={{ padding: 20 }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <span className="icon-badge" style={{ background: `${franchise.accent}1c`, color: franchise.accent }}>
                  <Film size={18} />
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="chip-row" style={{ marginBottom: 6 }}>
                    <span className="tag tag-accent">Published</span>
                    <span className="tag">{new Date(franchise.updatedAt).toLocaleDateString()}</span>
                    <CertaintyTag certainty="editorial" short />
                  </div>
                  <h3 className="display" style={{ fontSize: 28 }}>{franchise.name}</h3>
                  <p className="muted" style={{ fontSize: 13, marginTop: 5, lineHeight: 1.55 }}>
                    {activeIndex.ordersByFranchise.get(franchise.id)?.length ?? 0} viewing orders · {activeIndex.worksByFranchise.get(franchise.id)?.length ?? 0} works · {activeIndex.catalog.sources.filter((source) => source.franchiseId === franchise.id).length} franchise sources.
                  </p>
                  <div className="chip-row" style={{ marginTop: 12 }}>
                    <Link to={`/franchise/${franchise.slug}`} className="btn btn-primary btn-sm"><Play size={14} /> Open overview</Link>
                    <Link to={`/franchise/${franchise.slug}/explorer`} className="btn btn-outline btn-sm"><Layers size={14} /> Timeline Explorer</Link>
                    <Link to="/sources" className="btn btn-ghost btn-sm"><ShieldCheck size={14} /> Sources</Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
          <div className="glass" style={{ padding: 20 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <span className="icon-badge" style={{ background: 'color-mix(in srgb, var(--accent-2) 16%, transparent)', color: 'var(--accent-2)' }}>
                <Sparkles size={18} />
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="chip-row" style={{ marginBottom: 6 }}>
                  <span className="tag tag-warm">Admin</span>
                  <span className="tag">{recentOrders.length} orders in the active catalog</span>
                </div>
                <h3 className="display" style={{ fontSize: 28 }}>Publish your own franchise</h3>
                <p className="muted" style={{ fontSize: 13, marginTop: 5, lineHeight: 1.55 }}>
                  Create a franchise, import Excel, CSV, JSON or Google Sheets, map columns, review conflicts, preview unpublished changes and publish without touching application code.
                </p>
                <div className="chip-row" style={{ marginTop: 12 }}>
                  <Link to="/admin" className="btn btn-outline btn-sm"><Sparkles size={14} /> Open Admin Dashboard</Link>
                  <Link to="/admin?tab=imports" className="btn btn-ghost btn-sm">Import data</Link>
                  <Link to="/custom-timelines" className="btn btn-ghost btn-sm"><GitBranch size={14} /> Build a custom timeline</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
