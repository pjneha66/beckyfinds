import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Crosshair,
  ExternalLink,
  Film,
  Info,
  Layers,
  ListOrdered,
  Minus,
  Play,
  Tv,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Poster } from '../components/Poster';
import { Breadcrumbs, CanonTag, CertaintyTag, CopyButton, EmptyState, KindTag, ProgressBar, SourceRefLine } from '../components/ui';
import { buildShareUrl } from '../lib/share';
import {
  formatAirDate,
  formatEntryTitle,
  formatEpisodeCode,
  formatYearRange,
  getDefaultOrder,
  getEventsForEpisode,
  getUserProgressForWork,
  getWorkUniverseId,
} from '../lib/catalog';

export function SeriesPage() {
  const { slug, id } = useParams();
  const { activeIndex, previewDraft, progress, toggleWorkWatched, toggleSeasonWatched, toggleWatchlist, isInWatchlist, notify } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const work = id ? activeIndex.workById.get(id) : undefined;
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible && work && work.franchiseId === franchise.id ? franchise : undefined;
  useSeo(work ? `${work.title} Series` : 'Series not found', work ? `${work.title} seasons, episodes, watch progress and timeline appearances.` : undefined);

  if (!usable || !work) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={Tv} title="Series not found" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This series is not in the active catalog.
          </EmptyState>
        </div>
      </div>
    );
  }

  const episodes = activeIndex.episodesByWork.get(work.id) ?? [];
  const seasons = activeIndex.seasonsByWork.get(work.id) ?? [];
  const wp = getUserProgressForWork(work.id, progress, activeIndex);
  const universe = activeIndex.universeById.get(getWorkUniverseId(work, episodes[0]?.seasonNumber, activeIndex)) ?? activeIndex.universeById.get(work.universeId);
  const continuity = work.continuityId ? activeIndex.continuityById.get(work.continuityId) : undefined;
  const inWatchlist = isInWatchlist('work', work.id);
  const orders = activeIndex.ordersByFranchise.get(usable.id) ?? [];
  const appearances = orders
    .map((order) => ({ order, entries: order.entries.filter((entry) => entry.workId === work.id) }))
    .filter((item) => item.entries.length > 0);
  const defaultOrder = getDefaultOrder(usable, activeIndex, 'beginner');
  const nextUnwatched = episodes.find((episode) => !progress.watchedEpisodes[episode.id]);
  const workEvents = useMemo(() => {
    const ids = new Map<string, { id: string; name: string; order: number }>();
    for (const episode of episodes) {
      for (const match of getEventsForEpisode(episode.id, activeIndex)) {
        if (!ids.has(match.event.id)) ids.set(match.event.id, { id: match.event.id, name: match.event.name, order: match.event.order });
      }
    }
    return Array.from(ids.values()).sort((a, b) => a.order - b.order);
  }, [episodes, activeIndex]);
  const shareUrl = buildShareUrl(`/franchise/${usable.slug}/series/${work.id}`);
  const allWatched = wp.complete;

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: usable.name, to: `/franchise/${usable.slug}` }, { label: work.title }]} />

      <div className="detail-hero" style={{ marginTop: 8 }}>
        <div className="detail-poster">
          <Poster work={work} eager />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            <button
              type="button"
              className={`btn ${allWatched ? 'btn-outline' : 'btn-primary'}`}
              onClick={() => {
                toggleWorkWatched(work.id);
                notify(allWatched ? `${work.title} marked unwatched` : work.title + ' marked watched', allWatched ? 'info' : 'success');
              }}
            >
              {allWatched ? <Minus size={15} /> : <Check size={15} />}
              {allWatched ? 'Mark series unwatched' : episodes.length > 0 ? `Mark all ${episodes.length} episodes watched` : 'Mark series watched'}
            </button>
            {nextUnwatched && (
              <Link to={`/franchise/${usable.slug}/series/${work.id}/season/${nextUnwatched.seasonNumber}/episode/${nextUnwatched.episodeNumber}`} className="btn btn-outline">
                <Play size={15} /> Next unwatched · {formatEpisodeCode(nextUnwatched.seasonNumber, nextUnwatched.episodeNumber)}
              </Link>
            )}
            <button
              type="button"
              className={`btn ${inWatchlist ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                toggleWatchlist('work', work.id);
                notify(inWatchlist ? `Removed ${work.title} from watchlist` : `Added ${work.title} to watchlist`, inWatchlist ? 'info' : 'success');
              }}
            >
              {inWatchlist ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
              {inWatchlist ? 'In watchlist' : 'Add to watchlist'}
            </button>
            <CopyButton text={shareUrl} label="Copy link" className="btn btn-ghost btn-sm" />
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          <div className="chip-row" style={{ marginBottom: 10 }}>
            <KindTag kind="series" />
            <CanonTag status={work.canonStatus} />
            <CertaintyTag certainty={work.certainty} />
            {work.episodeData === 'partial' && <span className="tag tag-warm">Source flags present</span>}
            {work.isLegacy && <span className="tag tag-purple">Legacy production</span>}
          </div>
          <h1 className="display-tight" style={{ fontSize: 'clamp(40px, 5.5vw, 76px)', margin: 0 }}>{work.title}</h1>
          <p className="muted" style={{ fontSize: 15, marginTop: 10, lineHeight: 1.6, maxWidth: '74ch' }}>
            {work.notes ?? `${work.title} is indexed as a series in the ${universe?.name ?? 'unspecified'} universe.`}
          </p>

          <div className="detail-meta-grid">
            <div className="meta-cell">
              <div className="eyebrow">Universe</div>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span className="dot" style={{ color: universe?.color ?? 'var(--muted)' }} /> {universe?.shortName ?? universe?.name ?? 'Unspecified'}</strong>
            </div>
            <div className="meta-cell">
              <div className="eyebrow">Year in source</div>
              <strong>{formatYearRange(work)}</strong>
            </div>
            <div className="meta-cell">
              <div className="eyebrow">Canonical episodes</div>
              <strong>{episodes.length > 0 ? `${episodes.length} across ${seasons.length} season${seasons.length === 1 ? '' : 's'}` : 'Not in source'}</strong>
            </div>
            <div className="meta-cell">
              <div className="eyebrow">Series progress</div>
              <strong style={{ color: allWatched ? 'var(--success)' : 'var(--accent)' }}>{episodes.length > 0 ? `${wp.watched}/${wp.total} watched` : allWatched ? 'Watched' : 'Not watched'}</strong>
            </div>
          </div>

          {episodes.length > 0 && (
            <div className="glass-soft" style={{ padding: 16, marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13 }}>
                <strong>Series completion</strong>
                <span className="tabular" style={{ color: 'var(--accent)', fontWeight: 800 }}>{wp.percent}%</span>
              </div>
              <ProgressBar value={wp.percent} label={`${work.title} series completion`} />
              <div className="faint" style={{ fontSize: 11.5, marginTop: 7 }}>
                Episode counts include only canonical episodes present in the source workbook. Missing rows are flagged, never invented.
              </div>
            </div>
          )}

          <div className="card-grid-2" style={{ marginTop: 16, alignItems: 'start' }}>
            <div className="glass" style={{ padding: 18 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Series metadata</div>
              <div className="info-list">
                <div className="info-row"><span className="label">Work ID</span><span className="value mono">{work.id}</span></div>
                {continuity && <div className="info-row"><span className="label">Continuity branch</span><span className="value">{continuity.name} ({continuity.branchType})</span></div>}
                <div className="info-row"><span className="label">Episode dataset</span><span className="value">{episodes.length === 0 ? 'No episode rows in source' : work.episodeData === 'partial' ? 'Flags/gaps present; see season notes' : 'All indexed seasons populated'}</span></div>
                <div className="info-row"><span className="label">Watch path</span><span className="value">{defaultOrder ? defaultOrder.name : 'No curated order yet'}</span></div>
                <div className="info-row"><span className="label">Next unwatched</span><span className="value">{nextUnwatched ? `${formatEpisodeCode(nextUnwatched.seasonNumber, nextUnwatched.episodeNumber)} · ${nextUnwatched.airDate ? formatAirDate(nextUnwatched.airDate) : 'air date not in source'}` : episodes.length > 0 ? 'All watched' : '—'}</span></div>
              </div>
              {work.flags.length > 0 && (
                <div className="chip-row" style={{ marginTop: 10 }}>
                  {work.flags.map((flag) => <span key={flag} className="tag tag-warm">{flag.replaceAll('_', ' ').toLowerCase()}</span>)}
                </div>
              )}
            </div>
            <div className="glass" style={{ padding: 18 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Provenance</div>
              <SourceRefLine refs={work.sourceRefs.slice(0, 8)} index={activeIndex} />
              {work.titleVariants.length > 0 && (
                <>
                  <div className="eyebrow" style={{ margin: '12px 0 6px' }}>Title variations preserved</div>
                  <div className="chip-row">
                    {work.titleVariants.slice(0, 8).map((variant) => <span key={variant} className="tag">{variant}</span>)}
                  </div>
                </>
              )}
              {workEvents.length > 0 && (
                <>
                  <div className="eyebrow" style={{ margin: '12px 0 6px' }}>Crossover connections</div>
                  <div className="chip-row">
                    {workEvents.map((event) => (
                      <Link key={event.id} to={`/franchise/${usable.slug}/crossovers?event=${event.id}`} className="tag tag-warm">
                        <Crosshair size={10} /> {event.name}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Seasons</div>
            <h2>{episodes.length > 0 ? `${seasons.length} season${seasons.length === 1 ? '' : 's'} with canonical episodes` : 'No episode rows in source'}</h2>
            <p className="sub">
              {episodes.length > 0
                ? 'Mark a whole season watched, or open a season for episode-level details, airdates, timeline positions and crossover links.'
                : 'The workbook references this series at title or season-range level only. Episodes, airdates and episode titles have not been invented to fill the gap.'}
            </p>
          </div>
        </div>
        {episodes.length === 0 ? (
          <div className="glass">
            <EmptyState
              icon={Info}
              title="Episode-level data not in source"
              action={<button type="button" className={`btn btn-sm ${allWatched ? 'btn-outline' : 'btn-primary'}`} onClick={() => toggleWorkWatched(work.id)}>{allWatched ? 'Mark unwatched' : 'Mark series watched'}</button>}
            >
              {work.title} is tracked as a standalone work. Its appearances in the viewing orders are listed below; completion is tracked at series level until an administrator imports episode rows.
            </EmptyState>
          </div>
        ) : (
          <div className="card-grid-3">
            {seasons.map((season) => {
              const seasonEpisodes = episodes.filter((episode) => episode.seasonNumber === season.number);
              const watched = seasonEpisodes.filter((episode) => Boolean(progress.watchedEpisodes[episode.id])).length;
              const percent = seasonEpisodes.length ? Math.round((watched / seasonEpisodes.length) * 100) : 0;
              const complete = seasonEpisodes.length > 0 && watched === seasonEpisodes.length;
              const seasonUniverse = season.universeId ? activeIndex.universeById.get(season.universeId) : universe;
              const firstUnwatched = seasonEpisodes.find((episode) => !progress.watchedEpisodes[episode.id]);
              return (
                <div key={season.id} className="glass" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                    <div>
                      <div className="eyebrow">Season</div>
                      <h3 className="display" style={{ fontSize: 34, lineHeight: 0.9 }}>{season.number}</h3>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5 }}>
                      <span className="tag tag-accent">{percent}%</span>
                      {season.flags.length > 0 && <span className="tag tag-warm">{season.flags.length} source flag{season.flags.length === 1 ? '' : 's'}</span>}
                    </div>
                  </div>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {season.episodeCount} canonical episodes · {watched} watched
                    {seasonUniverse && season.universeId && season.universeId !== work.universeId ? (
                      <span style={{ display: 'block', marginTop: 4 }}>
                        <span className="tag" style={{ color: seasonUniverse.color, borderColor: `${seasonUniverse.color}55` }}>Universe: {seasonUniverse.shortName}</span>
                      </span>
                    ) : null}
                  </div>
                  <ProgressBar value={percent} label={`${work.title} season ${season.number} progress`} />
                  {season.flags.length > 0 && (
                    <div className="chip-row">
                      {season.flags.map((flag) => <span key={flag} className="tag tag-warm">{flag.replaceAll('_', ' ').toLowerCase()}</span>)}
                    </div>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto' }}>
                    <Link to={`/franchise/${usable.slug}/series/${work.id}/season/${season.number}`} className="btn btn-primary btn-sm">
                      Open season <ArrowRight size={14} />
                    </Link>
                    <button type="button" className={`btn btn-sm ${complete ? 'btn-outline' : 'btn-outline'}`} onClick={() => toggleSeasonWatched(work.id, season.number)}>
                      {complete ? <Minus size={14} /> : <Check size={14} />}
                      {complete ? 'Unwatch season' : 'Mark season watched'}
                    </button>
                    {firstUnwatched && (
                      <Link to={`/franchise/${usable.slug}/series/${work.id}/season/${season.number}/episode/${firstUnwatched.episodeNumber}`} className="btn btn-ghost btn-sm">
                        <Play size={13} /> Next
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Timeline appearances</div>
            <h2>Where {work.title} appears in the orders</h2>
            <p className="sub">Entries are kept separate per order, while the series and episode records stay shared.</p>
          </div>
          <Link to={`/franchise/${usable.slug}/watch-orders`} className="btn btn-outline btn-sm"><ListOrdered size={14} /> Watch Orders</Link>
        </div>
        <div className="card-grid-2" style={{ alignItems: 'start' }}>
          {appearances.length === 0 && (
            <div className="glass" style={{ padding: 20 }}>
              <p className="muted">No viewing-order entries reference this series yet. Its episodes are still available in the Episodic dataset and SeasonMatrix.</p>
            </div>
          )}
          {appearances.map(({ order, entries }) => {
            const showAll = entries.length <= 16;
            const visibleEntries = showAll ? entries : entries.slice(0, 8);
            return (
              <div key={order.id} className="glass" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 8 }}>
                  <div>
                    <h3 className="display" style={{ fontSize: 25 }}>{order.name}</h3>
                    <div className="muted" style={{ fontSize: 12 }}>{entries.length} entr{entries.length === 1 ? 'y' : 'ies'} · {order.orderKind} · {order.sourceSheet ?? 'derived'}</div>
                  </div>
                  <Link to={`/franchise/${usable.slug}/explorer?mode=${order.modeKey}`} className="btn btn-outline btn-xs">Open <ArrowRight size={12} /></Link>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {visibleEntries.map((entry) => (
                    <Link key={entry.id} to={`/franchise/${usable.slug}/explorer?mode=${order.modeKey}&chart=list`} className="result-row" style={{ padding: '8px 10px' }}>
                      <span className="mono faint" style={{ minWidth: 38, textAlign: 'right', fontSize: 12 }}>#{entry.position}</span>
                      <div className="result-body">
                        <h3 className="clamp-1">{formatEntryTitle(entry, activeIndex, { hideSpoilers: false })}</h3>
                        <p>{entry.yearLabel} · row {entry.sourceRow}{entry.note ? ` · ${entry.note}` : ''}</p>
                      </div>
                      <CertaintyTag certainty={entry.certainty} short />
                    </Link>
                  ))}
                </div>
                {!showAll && (
                  <div className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>
                    + {entries.length - visibleEntries.length} more entries · <Link className="btn-link" to={`/franchise/${usable.slug}/explorer?mode=${order.modeKey}`}>open in Explorer</Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
