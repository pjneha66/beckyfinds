import { Link } from 'react-router-dom';
import { CalendarClock, Check, Crosshair } from 'lucide-react';
import type { Episode } from '../types';
import { useApp } from '../state/AppStore';
import {
  formatAirDate,
  formatEpisodeCode,
  getEpisodePositionSummary,
  getEventsForEpisode,
} from '../lib/catalog';

/**
 * Mobile-first episode card used by SeasonMatrix and SeasonPage on phone viewports.
 * Desktop keeps the denser table/grid views.
 */
export function MobileEpisodeCard({
  episode,
  franchiseSlug,
  workTitle,
  watched,
  onToggle,
}: {
  episode: Episode;
  franchiseSlug: string;
  workTitle: string;
  watched: boolean;
  onToggle: () => void;
}) {
  const { activeIndex, user } = useApp();
  const code = formatEpisodeCode(episode.seasonNumber, episode.episodeNumber);
  const hidden = user.preferences.hideSpoilers && !watched && Boolean(episode.title);
  const position = getEpisodePositionSummary(episode.id, activeIndex);
  const events = getEventsForEpisode(episode.id, activeIndex);
  const hasFlags = episode.flags.length > 0;
  const episodeRoute = `/franchise/${franchiseSlug}/series/${episode.workId}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`;

  return (
    <article className={`episode-card-mobile ${watched ? 'watched' : ''}`} aria-label={`${workTitle} ${code}`}>
      <div className="ecm-top">
        <div className="ecm-code">
          <span className="mono">{code}</span>
          {workTitle && <span className="faint clamp-1">· {workTitle}</span>}
        </div>
        <button
          type="button"
          className={`btn btn-sm ${watched ? 'btn-primary' : 'btn-outline'}`}
          onClick={onToggle}
          aria-pressed={watched}
          aria-label={`${watched ? 'Mark unwatched' : 'Mark watched'}: ${workTitle} ${code}`}
        >
          {watched && <Check size={14} aria-hidden="true" />}
          {watched ? 'Watched' : 'Mark watched'}
        </button>
      </div>

      <Link to={episodeRoute} className="ecm-title">
        {episode.title ? (
          <span className={hidden ? 'spoiler-hidden' : ''}>{episode.title}</span>
        ) : (
          <span className="faint">Episode title not in source</span>
        )}
      </Link>

      <div className="ecm-meta">
        <span className={`ecm-air ${episode.airDate ? '' : 'missing'}`}>
          <CalendarClock size={13} aria-hidden="true" />
          {episode.airDate ? formatAirDate(episode.airDate) : 'Air date not in source'}
        </span>
        <span className="tag tag-accent" title={position.detail}>
          {position.text}
        </span>
      </div>

      {(events.length > 0 || hasFlags) && (
        <div className="ecm-foot">
          {events.map(({ event, itemIndex }) => (
            <Link key={event.id} to={`/franchise/${franchiseSlug}/crossovers?event=${event.id}`} className="tag tag-warm">
              <Crosshair size={10} aria-hidden="true" /> {event.name}
              {event.items[itemIndex]?.certainty === 'derived' ? ' · derived' : ''}
            </Link>
          ))}
          {episode.flags.includes('DUPLICATE_EPISODE_CANDIDATE') && <span className="tag tag-warm">Duplicate candidate</span>}
          {episode.flags.includes('MALFORMED_EPISODE_CODE') && <span className="tag tag-warm">Code flagged: “{episode.rawCode}”</span>}
          {episode.alternateTitles.length > 0 && <span className="tag">Alt title: {episode.alternateTitles[0]}</span>}
        </div>
      )}
    </article>
  );
}
