import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleHelp, Crosshair, ExternalLink, ShieldCheck } from 'lucide-react';
import type { CrossoverEvent, Franchise } from '../../types';
import { useApp } from '../../state/AppStore';
import {
  eventProgress,
  formatEpisodeCode,
  getCertaintyLabel,
  isEventItemComplete,
  pad2,
} from '../../lib/catalog';
import { CertaintyTag, ProgressBar, SourceRefLine } from '../ui';

export function EventChain({
  franchise,
  events,
  focusEventId,
  selectedEventId,
  onSelectEvent,
}: {
  franchise: Franchise;
  events?: CrossoverEvent[];
  focusEventId?: string;
  selectedEventId?: string;
  onSelectEvent?: (eventId: string) => void;
}) {
  const { activeIndex, progress, toggleEpisode, setWorkWatched, toggleEvent, user } = useApp();
  const list = useMemo(() => {
    const source = events ?? activeIndex.catalog.events.filter((event) => event.franchiseId === franchise.id);
    return [...source].sort((a, b) => a.order - b.order);
  }, [events, activeIndex, franchise.id]);
  const hiding = user.preferences.hideSpoilers;
  const reduceMotion = user.preferences.reducedMotion === true;

  useEffect(() => {
    if (!focusEventId) return;
    const node = document.getElementById(`event-${focusEventId}`);
    if (node) {
      window.setTimeout(() => node.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }), 80);
    }
  }, [focusEventId, reduceMotion]);

  if (list.length === 0) {
    return (
      <div className="chart-empty">
        <Crosshair size={28} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
        <p>No crossover events are connected for this franchise yet. Administrators can connect crossover events from the Admin Dashboard.</p>
      </div>
    );
  }

  return (
    <div className="event-chain" role="list" aria-label={`${franchise.name} crossover events`}>
      {list.map((event) => {
        const pg = eventProgress(event, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
        const selected = selectedEventId === event.id || focusEventId === event.id;
        const requiredEpisodeIds: string[] = [];
        const requiredWorkIds: string[] = [];
        const optionalEpisodeIds: string[] = [];
        const optionalWorkIds: string[] = [];
        for (const item of event.items) {
          if (item.kind === 'episode') {
            const id = `${item.workId}-s${pad2(item.seasonNumber ?? 0)}e${pad2(item.episodeNumber ?? 0)}`;
            (item.optional ? optionalEpisodeIds : requiredEpisodeIds).push(id);
          } else {
            (item.optional ? optionalWorkIds : requiredWorkIds).push(item.workId);
          }
        }
        const handleEventToggle = () => {
          const watched = !pg.complete;
          if (requiredEpisodeIds.length > 0) {
            toggleEvent(
              watched ? requiredEpisodeIds : requiredEpisodeIds,
              [],
              watched,
            );
          }
          for (const workId of requiredWorkIds) {
            const work = activeIndex.workById.get(workId);
            const episodes = activeIndex.episodesByWork.get(workId) ?? [];
            if (work && episodes.length > 0) {
              // Work-level required items normally have no episodes; fall back to toggling work if needed.
              setWorkWatched(workId, watched);
            } else {
              setWorkWatched(workId, watched);
            }
          }
        };
        return (
          <article key={event.id} id={`event-${event.id}`} className="event-card" role="listitem" aria-labelledby={`event-title-${event.id}`}>
            <div className={`event-node ${pg.complete ? 'complete' : ''}`} aria-hidden="true">
              {pg.complete ? <Check size={24} /> : event.order}
            </div>
            <div
              className="event-body"
              style={
                selected
                  ? { borderColor: 'color-mix(in srgb, var(--accent) 55%, transparent)', boxShadow: '0 0 0 2px color-mix(in srgb, var(--accent) 22%, transparent)' }
                  : undefined
              }
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div className="chip-row" style={{ marginBottom: 7 }}>
                    <span className="tag tag-warm">Crossover {event.order} of {list.length}</span>
                    {event.eraLabel && <span className="tag tag-accent">{event.eraLabel}</span>}
                    <CertaintyTag certainty={event.certainty} short />
                  </div>
                  <h3 id={`event-title-${event.id}`}>{event.name}</h3>
                </div>
                {onSelectEvent && (
                  <button type="button" className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-outline'}`} onClick={() => onSelectEvent(event.id)}>
                    {selected ? 'Selected' : 'Focus event'}
                  </button>
                )}
              </div>

              <p className="event-desc">{event.spoilerFreeDescription}</p>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: '1 1 180px', minWidth: 140 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 800, marginBottom: 5 }}>
                    <span style={{ color: pg.complete ? 'var(--success)' : 'var(--text-soft)' }}>
                      {pg.complete ? 'Event complete' : `${pg.requiredWatched} of ${pg.requiredTotal} required items watched`}
                    </span>
                    <span className="tabular faint">{pg.percent}%</span>
                  </div>
                  <ProgressBar value={pg.percent} label={`${event.name} completion`} />
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${pg.complete ? 'btn-outline' : 'btn-primary'}`}
                  onClick={handleEventToggle}
                >
                  {pg.complete ? <CircleHelp size={14} /> : <ShieldCheck size={14} />}
                  {pg.complete ? 'Mark event unwatched' : 'Mark event watched'}
                </button>
              </div>

              <div>
                <div className="eyebrow" style={{ marginBottom: 6 }}>Viewing order for this event</div>
                <div className="event-items">
                  {event.items.map((item, index) => {
                    const done = isEventItemComplete(item, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                    const work = activeIndex.workById.get(item.workId);
                    let route: string | null = null;
                    let displayLabel = item.label;
                    if (item.kind === 'episode') {
                      const id = `${item.workId}-s${pad2(item.seasonNumber ?? 0)}e${pad2(item.episodeNumber ?? 0)}`;
                      const episode = activeIndex.episodeById.get(id);
                      if (episode) {
                        route = `/franchise/${franchise.slug}/series/${item.workId}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`;
                        const epTitle = hiding && !done && episode.title ? 'Episode title hidden by spoiler guard' : episode.title;
                        if (epTitle) displayLabel = `${item.label} · ${epTitle}`;
                      }
                    } else if (work) {
                      route = work.kind === 'series' ? `/franchise/${franchise.slug}/series/${work.id}` : `/franchise/${franchise.slug}/movie/${work.id}`;
                    }
                    const toggleItem = () => {
                      if (item.kind === 'episode') {
                        const id = `${item.workId}-s${pad2(item.seasonNumber ?? 0)}e${pad2(item.episodeNumber ?? 0)}`;
                        if (activeIndex.episodeById.has(id)) toggleEpisode(id);
                      } else {
                        setWorkWatched(item.workId, !done);
                      }
                    };
                    return (
                      <div key={`${event.id}-${index}`} className="event-item">
                        <button
                          type="button"
                          className={`entry-check ${done ? 'checked' : ''}`}
                          style={{ width: 26, height: 26, borderRadius: 8 }}
                          onClick={toggleItem}
                          aria-pressed={done}
                          aria-label={`${done ? 'Mark unwatched' : 'Mark watched'}: ${item.label}${item.optional ? ' (optional tie-in)' : ''}`}
                        >
                          {done && <Check size={14} />}
                        </button>
                        <span className="event-label">
                          {route ? (
                            <Link to={route} className="clamp-1" style={{ display: 'block' }}>
                              {displayLabel}
                            </Link>
                          ) : (
                            <span className="clamp-1" style={{ display: 'block' }}>{displayLabel}</span>
                          )}
                          <span style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 3 }}>
                            <span className={`tag ${item.certainty === 'explicit' ? 'tag-accent' : 'tag-purple'}`}>
                              {item.certainty === 'explicit' ? 'Explicit in workbook' : 'Derived from split'}
                            </span>
                            {item.optional && <span className="tag">Optional tie-in</span>}
                            {item.kind === 'episode' && item.seasonNumber !== undefined && item.episodeNumber !== undefined && (
                              <span className="tag mono">{formatEpisodeCode(item.seasonNumber, item.episodeNumber)}</span>
                            )}
                          </span>
                        </span>
                        {route && (
                          <Link to={route} className="btn btn-icon btn-xs btn-ghost" aria-label={`Open ${item.label}`}>
                            <ExternalLink size={13} />
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="event-evidence">
                <strong style={{ color: 'var(--text-soft)' }}>Prerequisites:</strong> {event.prerequisites.join(' ')}
              </div>
              {event.note && (
                <div className="event-evidence">
                  <strong style={{ color: 'var(--text-soft)' }}>Source note:</strong> {event.note}
                </div>
              )}
              <details>
                <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 800, color: 'var(--faint)' }}>
                  Evidence &amp; classification ({getCertaintyLabel(event.certainty)})
                </summary>
                <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <SourceRefLine refs={event.evidence} index={activeIndex} />
                </div>
              </details>
            </div>
          </article>
        );
      })}
    </div>
  );
}
