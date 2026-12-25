import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarClock, Check, Crosshair, ExternalLink, Info, Minus, Play, Tv } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CertaintyTag, CopyButton, EmptyState, ProgressBar, SourceRefLine } from '../components/ui';
import { buildShareUrl } from '../lib/share';
import { useIsMobile } from '../lib/useMediaQuery';
import { MobileEpisodeCard } from '../components/MobileEpisodeCard';
import {
  formatAirDate,
  formatEpisodeCode,
  getEventsForEpisode,
  getWorkUniverseId,
} from '../lib/catalog';

export function SeasonPage() {
  const { slug, id, season: seasonParam } = useParams();
  const { activeIndex, previewDraft, progress, toggleEpisode, toggleSeasonWatched, notify, user } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const work = id ? activeIndex.workById.get(id) : undefined;
  const seasonNumber = Number(seasonParam);
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible && work && work.franchiseId === franchise.id && Number.isFinite(seasonNumber) ? franchise : undefined;
  useSeo(work ? `${work.title} Season ${seasonParam}` : 'Season not found', work ? `${work.title} Season ${seasonParam} episode list, airdates, timeline positions and watch status.` : undefined);

  if (!usable || !work) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={Tv} title="Season not found" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This series or season does not exist in the active catalog.
          </EmptyState>
        </div>
      </div>
    );
  }

  const episodes = (activeIndex.episodesByWork.get(work.id) ?? []).filter((episode) => episode.seasonNumber === seasonNumber);
  const seasonEntity = activeIndex.seasonById.get(`${work.id}-s${String(seasonNumber).padStart(2, '0')}`);
  const hiding = user.preferences.hideSpoilers;
  const isMobile = useIsMobile();
  const watched = episodes.filter((episode) => Boolean(progress.watchedEpisodes[episode.id])).length;
  const percent = episodes.length ? Math.round((watched / episodes.length) * 100) : 0;
  const complete = episodes.length > 0 && watched === episodes.length;
  const seasonUniverseId = seasonEntity?.universeId ?? getWorkUniverseId(work, seasonNumber, activeIndex);
  const universe = seasonUniverseId ? activeIndex.universeById.get(seasonUniverseId) : undefined;
  const anomalies = activeIndex.catalog.anomalies.filter((anomaly) => anomaly.workId === work.id && episodes.some((episode) => episode.sourceRows.includes(anomaly.sourceRow ?? -1)));
  const nextUnwatched = episodes.find((episode) => !progress.watchedEpisodes[episode.id]);
  const shareUrl = buildShareUrl(`/franchise/${usable.slug}/series/${work.id}/season/${seasonNumber}`);
  const tvdbLikeRoute = (episodeNumber: number) => `/franchise/${usable.slug}/series/${work.id}/season/${seasonNumber}/episode/${episodeNumber}`;

  const positionFor = (episodeId: string) => {
    const positions = activeIndex.universePositionsByEpisode.get(episodeId) ?? [];
    const preferredKeys = ['recommended', 'complete-multiverse', 'episodic', 'release', 'crossover'];
    const chosen = preferredKeys.map((key) => positions.find((position) => position.modeKey === key)).find(Boolean) ?? positions[0];
    if (!chosen) return { text: 'Not placed in an order', detail: 'No order sheet includes this episode.' };
    const labelMap: Record<string, string> = { recommended: 'Watch order', 'complete-multiverse': 'Multiverse order', episodic: 'Episodic', release: 'Release', crossover: 'Crossover' };
    return { text: `${labelMap[chosen.modeKey] ?? 'Order'} #${chosen.position}`, detail: positions.map((p) => `${p.orderName} #${p.position}`).join(' · ') };
  };

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Franchises', to: '/franchises' },
          { label: usable.name, to: `/franchise/${usable.slug}` },
          { label: work.title, to: `/franchise/${usable.slug}/series/${work.id}` },
          { label: `Season ${seasonNumber}` },
        ]}
      />

      <div className="page-hero" style={{ padding: '24px 26px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ minWidth: 0, flex: '1 1 460px' }}>
            <div className="chip-row" style={{ marginBottom: 8 }}>
              <span className="tag tag-accent">Season details</span>
              <span className="tag">{episodes.length} canonical episodes</span>
              {universe && (
                <span className="tag" style={{ color: universe.color, borderColor: `${universe.color}55` }}>
                  <span className="dot" style={{ color: universe.color }} /> {universe.shortName}
                </span>
              )}
              {seasonEntity?.flags.map((flag) => <span key={flag} className="tag tag-warm">{flag.replaceAll('_', ' ').toLowerCase()}</span>)}
            </div>
            <h1 style={{ fontSize: 'clamp(36px, 4.8vw, 64px)' }}>
              {work.title} <span style={{ color: 'var(--accent)' }}>S{String(seasonNumber).padStart(2, '0')}</span>
            </h1>
            <p className="lede">
              {work.notes ?? `Season ${seasonNumber} of ${work.title}. Episode rows, airdates, timeline positions and crossover links come from the active catalog.`}
            </p>
            <div className="page-hero-actions">
              <button
                type="button"
                className={`btn ${complete ? 'btn-outline' : 'btn-primary'}`}
                onClick={() => {
                  toggleSeasonWatched(work.id, seasonNumber);
                  notify(complete ? `Season ${seasonNumber} marked unwatched` : `Season ${seasonNumber} marked watched`, complete ? 'info' : 'success');
                }}
              >
                {complete ? <Minus size={15} /> : <Check size={15} />}
                {complete ? 'Mark season unwatched' : 'Mark season watched'}
              </button>
              {nextUnwatched && (
                <Link to={tvdbLikeRoute(nextUnwatched.episodeNumber)} className="btn btn-outline">
                  <Play size={15} /> Next unwatched · {formatEpisodeCode(nextUnwatched.seasonNumber, nextUnwatched.episodeNumber)}
                </Link>
              )}
              <Link to={`/franchise/${usable.slug}/series/${work.id}`} className="btn btn-outline"><ArrowLeft size={15} /> Series page</Link>
              <CopyButton text={shareUrl} label="Copy link" className="btn btn-ghost btn-sm" />
            </div>
          </div>
          <div className="glass-soft" style={{ padding: 16, minWidth: 230 }}>
            <div className="eyebrow">Season progress</div>
            <div className="display" style={{ fontSize: 40, color: complete ? 'var(--success)' : 'var(--accent)' }}>{percent}%</div>
            <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>{watched} of {episodes.length} episodes watched</div>
            <ProgressBar value={percent} label={`Season ${seasonNumber} progress`} />
          </div>
        </div>
      </div>

      {episodes.length === 0 ? (
        <div className="glass" style={{ marginTop: 16 }}>
          <EmptyState
            icon={Info}
            title={`No episode rows for Season ${seasonNumber}`}
            action={<Link to={`/franchise/${usable.slug}/series/${work.id}`} className="btn btn-primary btn-sm">Back to {work.title}</Link>}
          >
            The workbook supplies no episode rows for {work.title} Season {seasonNumber}. Rather than inventing episode titles, airdates or counts, ChronoFlock leaves this season empty and flags the gap for administrators.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="glass" style={{ padding: 18, marginTop: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div className="eyebrow">Episode list</div>
                <h2 className="display" style={{ fontSize: 30, marginTop: 2 }}>Season {seasonNumber} episodes</h2>
              </div>
              <span className="faint" style={{ fontSize: 12 }}>Sorted by episode number · canonical records only</span>
            </div>
            {isMobile ? (
              <div className="season-mobile-list" role="list" aria-label={`Season ${seasonNumber} episodes`}>
                {episodes.map((episode) => (
                  <MobileEpisodeCard
                    key={episode.id}
                    episode={episode}
                    franchiseSlug={usable.slug}
                    workTitle={work.title}
                    watched={Boolean(progress.watchedEpisodes[episode.id])}
                    onToggle={() => toggleEpisode(episode.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="matrix-table" style={{ minWidth: 880 }}>
                  <thead>
                    <tr>
                      <th scope="col">Ep</th>
                      <th scope="col">Episode title</th>
                      <th scope="col">Air date</th>
                      <th scope="col">Timeline position</th>
                      <th scope="col">Crossover connections</th>
                      <th scope="col">Watch status</th>
                      <th scope="col"><span className="sr-only">Open details</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {episodes.map((episode) => {
                      const isWatched = Boolean(progress.watchedEpisodes[episode.id]);
                      const hidden = hiding && !isWatched && Boolean(episode.title);
                      const pos = positionFor(episode.id);
                      const events = getEventsForEpisode(episode.id, activeIndex);
                      const duplicate = episode.flags.includes('DUPLICATE_EPISODE_CANDIDATE');
                      const malformed = episode.flags.includes('MALFORMED_EPISODE_CODE');
                      return (
                        <tr key={episode.id} className={`matrix-row ${isWatched ? 'watched' : ''}`}>
                          <td className="matrix-ep">{formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}</td>
                          <td className="matrix-title-cell">
                            <Link to={tvdbLikeRoute(episode.episodeNumber)} className={hidden ? 'spoiler-hidden' : ''} title={hidden ? 'Hidden by spoiler guard' : undefined}>
                              {episode.title ?? <span className="faint">Title not in source</span>}
                            </Link>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                              {duplicate && <span className="tag tag-warm">Duplicate candidate</span>}
                              {malformed && <span className="tag tag-warm">Code flagged: “{episode.rawCode}”</span>}
                              {!episode.airDate && <span className="tag tag-warm">Air date not in source</span>}
                              {episode.alternateTitles.length > 0 && <span className="tag">Alt title: {episode.alternateTitles[0]}</span>}
                            </div>
                          </td>
                          <td className="tabular" style={{ color: episode.airDate ? 'var(--muted)' : 'var(--warning)', whiteSpace: 'nowrap' }}>{episode.airDate ? formatAirDate(episode.airDate) : 'Not in source'}</td>
                          <td title={pos.detail}>
                            <span className="tag tag-accent"><CalendarClock size={10} /> {pos.text}</span>
                          </td>
                          <td>
                            {events.length === 0 ? (
                              <span className="faint">—</span>
                            ) : (
                              <div className="chip-row">
                                {events.map(({ event, itemIndex }) => (
                                  <Link key={event.id} to={`/franchise/${usable.slug}/crossovers?event=${event.id}`} className="tag tag-warm">
                                    <Crosshair size={10} /> {event.name} {event.items[itemIndex]?.certainty === 'derived' ? '· derived' : ''}
                                  </Link>
                                ))}
                              </div>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-xs ${isWatched ? 'btn-primary' : 'btn-outline'}`}
                              style={{ borderRadius: 8 }}
                              onClick={() => toggleEpisode(episode.id)}
                              aria-pressed={isWatched}
                            >
                              {isWatched ? <Check size={12} /> : null}
                              {isWatched ? 'Watched' : 'Mark watched'}
                            </button>
                          </td>
                          <td>
                            <Link to={tvdbLikeRoute(episode.episodeNumber)} className="btn btn-icon btn-xs btn-ghost" aria-label={`Open ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} details`}>
                              <ExternalLink size={13} />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {(seasonEntity?.sourceRefs?.length || anomalies.length > 0 || seasonEntity?.flags.length) && (
            <div className="glass" style={{ padding: 18, marginTop: 14 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Source notes &amp; flags</div>
              {seasonEntity?.sourceRefs && <SourceRefLine refs={seasonEntity.sourceRefs} index={activeIndex} />}
              {seasonEntity?.flags && seasonEntity.flags.length > 0 && (
                <div className="chip-row" style={{ marginTop: 8 }}>
                  {seasonEntity.flags.map((flag) => <span key={flag} className="tag tag-warm">{flag.replaceAll('_', ' ').toLowerCase()}</span>)}
                </div>
              )}
              {anomalies.length > 0 && (
                <ul style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {anomalies.map((anomaly) => (
                    <li key={anomaly.id} style={{ fontSize: 12.5, color: 'var(--muted)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                      <CertaintyTag certainty={anomaly.severity === 'info' ? 'derived' : 'unconfirmed'} short />
                      <span>{anomaly.message} {anomaly.detail}</span>
                      {anomaly.sourceRow && <span className="tag">row {anomaly.sourceRow}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}

      <div className="glass-soft" style={{ padding: 14, marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="muted" style={{ fontSize: 12.5 }}>
          Looking for every episode across series? <Link to={`/franchise/${usable.slug}/explorer?chart=seasonmatrix`} className="btn-link">Open SeasonMatrix</Link>
        </span>
        <Link to={`/franchise/${usable.slug}/series/${work.id}`} className="btn btn-outline btn-sm"><ArrowLeft size={14} /> All seasons</Link>
      </div>
    </div>
  );
}
