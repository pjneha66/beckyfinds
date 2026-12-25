import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkCheck, Check, CheckCircle2, Circle, ExternalLink, EyeOff, Info, Layers, Minus, Play, X } from 'lucide-react';
import type { OrderEntry } from '../types';
import { useApp } from '../state/AppStore';
import {
  formatAirDate,
  formatEntryTitle,
  formatEpisodeCode,
  getCertaintyLabel,
  getEntryCompletedCount,
  getWorkUniverseId,
  isEntryComplete,
  isEntryWatchable,
  resolveEntryEpisodes,
} from '../lib/catalog';
import { CanonTag, CertaintyTag, KindTag, ProgressBar, SourceRefLine } from './ui';

export function EntryDrawer({ entry, onClose }: { entry: OrderEntry | null; onClose: () => void }) {
  const {
    activeIndex,
    activeCatalog,
    progress,
    user,
    toggleEpisode,
    markEpisodes,
    setWorkWatched,
    toggleWatchlist,
    isInWatchlist,
    notify,
  } = useApp();

  useEffect(() => {
    if (!entry) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [entry, onClose]);

  if (!entry) return null;
  const index = activeIndex;
  const work = entry.workId ? index.workById.get(entry.workId) : undefined;
  const franchise = work ? index.franchiseById.get(work.franchiseId) : activeCatalog.franchises.find((f) => f.status === 'published');
  const episodes = resolveEntryEpisodes(entry, index);
  const watchable = isEntryWatchable(entry, index);
  const complete = isEntryComplete(entry, progress.watchedEpisodes, progress.watchedWorks, index);
  const completedCount = getEntryCompletedCount(entry, progress.watchedEpisodes, progress.watchedWorks, index);
  const totalCount = episodes.length > 0 ? episodes.length : entry.workId ? 1 : 0;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const hideSpoilers = user.preferences.hideSpoilers;
  const firstUnwatched = episodes.find((episode) => !progress.watchedEpisodes[episode.id]);
  const universeId = entry.universeId ?? (work ? getWorkUniverseId(work, entry.seasonNumber, index) : undefined);
  const universe = universeId ? index.universeById.get(universeId) : undefined;
  const inWatchlist = work ? isInWatchlist('work', work.id) : false;
  const title = formatEntryTitle(entry, index, { hideSpoilers, watchedEpisodes: progress.watchedEpisodes });
  const canonicalTitle = work?.title ?? entry.workTitleRaw;
  const rawVariant = work && entry.workTitleRaw && entry.workTitleRaw !== work.title ? entry.workTitleRaw : undefined;
  const isRange = episodes.length > 1 || entry.entryKind === 'episode-range' || entry.entryKind === 'season-range' || entry.entryKind === 'season';
  const seriesRoute = work && franchise ? `/franchise/${franchise.slug}/series/${work.id}` : undefined;
  const workRoute =
    work && franchise
      ? work.kind === 'series'
        ? `/franchise/${franchise.slug}/series/${work.id}`
        : `/franchise/${franchise.slug}/movie/${work.id}`
      : undefined;

  const handleRangeToggle = () => {
    if (episodes.length > 0) markEpisodes(episodes.map((episode) => episode.id), !complete);
    else if (entry.workId) setWorkWatched(entry.workId, !complete);
  };

  const handleContinue = () => {
    if (!firstUnwatched || !work || !franchise) return;
    onClose();
  };

  return (
    <div className="drawer-backdrop" role="presentation" onClick={onClose}>
      <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label="Timeline entry details" onClick={(event) => event.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ minWidth: 0 }}>
            <div className="chip-row" style={{ marginBottom: 8 }}>
              <span className="tag tag-accent">{entry.eraId ? index.eraById.get(entry.eraId)?.name ?? entry.yearLabel : entry.yearLabel}</span>
              {work && <KindTag kind={work.kind} />}
              <CertaintyTag certainty={entry.certainty} />
              {entry.yearInherited && <span className="tag" title={`Year inherited from row ${entry.yearSourceRow}`}>Year inherited</span>}
            </div>
            <h2>{title}</h2>
            {rawVariant && (
              <p className="muted" style={{ fontSize: 12, marginTop: 5 }}>
                Source title: “{rawVariant}”
              </p>
            )}
          </div>
          <button type="button" className="btn btn-icon btn-sm btn-ghost" onClick={onClose} aria-label="Close entry details" style={{ flex: 'none' }}>
            <X size={17} />
          </button>
        </div>

        <div className="drawer-body">
          {entry.note && (
            <div className="inset" style={{ padding: '11px 13px', fontSize: 13, lineHeight: 1.55, color: 'var(--text-soft)' }}>
              <strong style={{ color: 'var(--text)' }}>Workbook note:</strong> {entry.note}
            </div>
          )}

          {watchable && (
            <div className="inset" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                <div>
                  <div className="eyebrow">{isRange ? 'Range progress' : 'Watch status'}</div>
                  <strong style={{ fontSize: 14 }}>
                    {episodes.length > 0 ? `${completedCount} of ${episodes.length} episodes watched` : complete ? 'Marked watched' : 'Not watched yet'}
                  </strong>
                </div>
                <div className="display" style={{ fontSize: 28, color: complete ? 'var(--success)' : 'var(--accent)' }}>{percent}%</div>
              </div>
              <ProgressBar value={percent} label="Entry completion" />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                <button type="button" className={`btn btn-sm ${complete ? 'btn-outline' : 'btn-primary'}`} onClick={handleRangeToggle}>
                  {complete ? <Minus size={14} /> : <Check size={14} />}
                  {complete ? (isRange ? 'Mark range unwatched' : 'Mark unwatched') : isRange ? 'Mark range watched' : 'Mark watched'}
                </button>
                {firstUnwatched && work && franchise && (
                  <Link
                    to={`/franchise/${franchise.slug}/series/${work.id}/season/${firstUnwatched.seasonNumber}/episode/${firstUnwatched.episodeNumber}`}
                    className="btn btn-outline btn-sm"
                    onClick={handleContinue}
                  >
                    <Play size={14} /> Continue at {formatEpisodeCode(firstUnwatched.seasonNumber, firstUnwatched.episodeNumber)}
                  </Link>
                )}
                {workRoute && (
                  <Link to={workRoute} className="btn btn-outline btn-sm" onClick={onClose}>
                    <ExternalLink size={14} /> {work?.kind === 'series' ? 'Open series' : 'Open title'}
                  </Link>
                )}
              </div>
            </div>
          )}

          {episodes.length > 0 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div className="eyebrow">Episodes covered by this entry</div>
                {hideSpoilers && (
                  <span className="tag tag-warm">
                    <EyeOff size={11} /> Spoiler guard on
                  </span>
                )}
              </div>
              <div className="inset" style={{ maxHeight: 290, overflowY: 'auto', padding: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {episodes.map((episode) => {
                  const watched = Boolean(progress.watchedEpisodes[episode.id]);
                  const titleHidden = hideSpoilers && !watched && Boolean(episode.title);
                  return (
                    <div
                      key={episode.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '7px 8px',
                        borderRadius: 9,
                        background: watched ? 'color-mix(in srgb, var(--success) 8%, transparent)' : 'transparent',
                      }}
                    >
                      <button
                        type="button"
                        className={`entry-check ${watched ? 'checked' : ''}`}
                        style={{ width: 26, height: 26, borderRadius: 8 }}
                        onClick={() => toggleEpisode(episode.id)}
                        aria-label={watched ? `Mark ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} unwatched` : `Mark ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} watched`}
                        aria-pressed={watched}
                      >
                        {watched && <Check size={14} />}
                      </button>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 800, lineHeight: 1.3 }}>
                          <span className="mono" style={{ color: 'var(--faint)', marginRight: 6 }}>
                            {formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}
                          </span>
                          {titleHidden ? <span className="spoiler-hidden">{episode.title}</span> : episode.title ?? <span className="faint">Title not in source</span>}
                        </div>
                        <div className="faint" style={{ fontSize: 11 }}>
                          {formatAirDate(episode.airDate)}
                          {episode.flags.includes('DUPLICATE_EPISODE_CANDIDATE') && ' · duplicate candidate rows in source'}
                          {episode.flags.includes('MALFORMED_EPISODE_CODE') && ` · raw code "${episode.rawCode}"`}
                        </div>
                      </div>
                      {work && franchise && (
                        <Link
                          to={`/franchise/${franchise.slug}/series/${work.id}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`}
                          className="btn btn-icon btn-xs btn-ghost"
                          aria-label={`Open ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} details`}
                          onClick={onClose}
                        >
                          <ExternalLink size={13} />
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>Source & classification</div>
            <div className="inset" style={{ padding: '4px 13px' }}>
              <div className="info-row">
                <span className="label">Source</span>
                <span className="value">
                  <SourceRefLine refs={[{ sourceId: 'src-team-flocks-arrowverse', sheet: entry.sourceSheet, row: entry.sourceRow }]} index={index} />
                </span>
              </div>
              <div className="info-row">
                <span className="label">Source row</span>
                <span className="value mono">Row {entry.sourceRow}</span>
              </div>
              <div className="info-row">
                <span className="label">Year / era</span>
                <span className="value">
                  {entry.yearLabel}
                  {entry.yearInherited && <span className="faint"> (inherited from row {entry.yearSourceRow})</span>}
                </span>
              </div>
              <div className="info-row">
                <span className="label">Production</span>
                <span className="value">{canonicalTitle}</span>
              </div>
              {work && (
                <div className="info-row">
                  <span className="label">Canon status</span>
                  <span className="value"><CanonTag status={work.canonStatus} /></span>
                </div>
              )}
              {universe && (
                <div className="info-row">
                  <span className="label">Universe</span>
                  <span className="value" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                    <span className="dot" style={{ color: universe.color }} /> {universe.name}
                  </span>
                </div>
              )}
              <div className="info-row">
                <span className="label">Certainty</span>
                <span className="value">{getCertaintyLabel(entry.certainty)}</span>
              </div>
              {entry.episodeLabelRaw && (
                <div className="info-row">
                  <span className="label">Raw episode label</span>
                  <span className="value mono">{entry.episodeLabelRaw}</span>
                </div>
              )}
              <div className="info-row">
                <span className="label">Entry flags</span>
                <span className="value">
                  {entry.flags.length === 0 ? <span className="faint">None</span> : entry.flags.map((flag) => <span key={flag} className="tag" style={{ marginLeft: 4 }}>{flag.replaceAll('_', ' ').toLowerCase()}</span>)}
                </span>
              </div>
            </div>
          </div>

          {entry.flags.includes('TYPE_INFERRED_AS_SERIES') && (
            <div className="inset" style={{ padding: '11px 13px', display: 'flex', gap: 9, fontSize: 12.5, color: 'var(--muted)' }}>
              <Info size={16} style={{ color: 'var(--warning)', flex: 'none', marginTop: 1 }} />
              <span>
                The workbook leaves <strong>Series/Film</strong> blank on this row. It is indexed as a series because the title and episode range identify a season. The blank is flagged for administrator review; the original raw value is preserved.
              </span>
            </div>
          )}
          {entry.flags.includes('DERIVED_FROM_WORKBOOK_SPLIT') && (
            <div className="inset" style={{ padding: '11px 13px', display: 'flex', gap: 9, fontSize: 12.5, color: 'var(--muted)' }}>
              <Layers size={16} style={{ color: 'var(--purple)', flex: 'none', marginTop: 1 }} />
              <span>This episode is derived from the point where the workbook splits an episode range. Confirm it against the source before treating it as an explicit note.</span>
            </div>
          )}
          {work?.notes && (
            <div className="inset" style={{ padding: '11px 13px', display: 'flex', gap: 9, fontSize: 12.5, color: 'var(--muted)' }}>
              <Info size={16} style={{ color: 'var(--accent)', flex: 'none', marginTop: 1 }} />
              <span>{work.notes}</span>
            </div>
          )}
        </div>

        <div className="drawer-foot">
          {work && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${inWatchlist ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  toggleWatchlist('work', work.id);
                  notify(inWatchlist ? `Removed ${work.title} from watchlist` : `Added ${work.title} to watchlist`, inWatchlist ? 'info' : 'success');
                }}
              >
                {inWatchlist ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                {inWatchlist ? 'In watchlist' : 'Add to watchlist'}
              </button>
              {seriesRoute && work.kind !== 'series' && (
                <Link to={workRoute ?? '#'} className="btn btn-outline btn-sm" onClick={onClose}>
                  <ExternalLink size={14} /> Open title
                </Link>
              )}
            </>
          )}
          {watchable && !complete && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={handleRangeToggle}>
              <CheckCircle2 size={14} /> Mark complete
            </button>
          )}
          {!watchable && (
            <span className="muted" style={{ fontSize: 12.5 }}>
              <Circle size={12} style={{ display: 'inline', marginRight: 5 }} /> Editorial note row — not a watchable entry.
            </span>
          )}
        </div>
      </aside>
    </div>
  );
}
