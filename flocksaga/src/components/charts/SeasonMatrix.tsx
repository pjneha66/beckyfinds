import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Check, ChevronRight, EyeOff, Film, ListFilter, Search } from 'lucide-react';
import type { Episode, Franchise } from '../../types';
import { useApp } from '../../state/AppStore';
import {
  formatAirDate,
  formatEpisodeCode,
  getEpisodePositionSummary,
  getEventsForEpisode,
  pad2,
} from '../../lib/catalog';
import { useIsMobile } from '../../lib/useMediaQuery';
import { EmptyState } from '../ui';
import { MobileEpisodeCard } from '../MobileEpisodeCard';

const DESKTOP_ROW_HEIGHT = 46;
const MOBILE_ROW_HEIGHT = 178;
const HEADER_HEIGHT = 40;
const OVERSCAN = 8;
const GRID_COLUMNS = 'minmax(130px, 1.1fr) 46px 60px minmax(190px, 2fr) 118px minmax(150px, 1.2fr) 130px minmax(140px, 1fr)';

interface MatrixRow {
  episode: Episode;
  seriesTitle: string;
  seriesId: string;
}

export function SeasonMatrix({ franchise }: { franchise: Franchise }) {
  const { activeIndex, progress, user, toggleEpisode } = useApp();
  const isMobile = useIsMobile();
  const [seriesFilter, setSeriesFilter] = useState<string>('all');
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [hideWatched, setHideWatched] = useState(false);
  const [renderAll, setRenderAll] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hiding = user.preferences.hideSpoilers;
  const rowHeight = isMobile ? MOBILE_ROW_HEIGHT : DESKTOP_ROW_HEIGHT;

  const seriesWorks = useMemo(() => {
    return (activeIndex.worksByFranchise.get(franchise.id) ?? [])
      .filter((work) => work.kind === 'series' && (activeIndex.episodesByWork.get(work.id)?.length ?? 0) > 0)
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [activeIndex, franchise.id]);

  const seasonOptions = useMemo(() => {
    const numbers = new Set<number>();
    for (const work of seriesWorks) {
      if (seriesFilter !== 'all' && work.id !== seriesFilter) continue;
      for (const season of activeIndex.seasonsByWork.get(work.id) ?? []) numbers.add(season.number);
    }
    return Array.from(numbers).sort((a, b) => a - b);
  }, [seriesWorks, seriesFilter, activeIndex]);

  useEffect(() => {
    if (seasonFilter !== 'all' && !seasonOptions.includes(Number(seasonFilter))) setSeasonFilter('all');
  }, [seasonOptions, seasonFilter]);

  const rows: MatrixRow[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all: MatrixRow[] = [];
    for (const work of seriesWorks) {
      if (seriesFilter !== 'all' && work.id !== seriesFilter) continue;
      const episodes = activeIndex.episodesByWork.get(work.id) ?? [];
      for (const episode of episodes) {
        if (seasonFilter !== 'all' && episode.seasonNumber !== Number(seasonFilter)) continue;
        if (hideWatched && progress.watchedEpisodes[episode.id]) continue;
        if (q) {
          const haystack = `${work.title} ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} ${episode.rawCode} ${episode.title ?? ''} ${episode.airDate ?? ''}`.toLowerCase();
          if (!haystack.includes(q)) continue;
        }
        all.push({ episode, seriesTitle: work.title, seriesId: work.id });
      }
    }
    return all;
  }, [seriesWorks, seriesFilter, seasonFilter, query, hideWatched, activeIndex, progress.watchedEpisodes]);

  useEffect(() => {
    setScrollTop(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [seriesFilter, seasonFilter, query, hideWatched, isMobile]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const update = () => setViewportHeight(node.clientHeight || 600);
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(node);
      return () => observer.disconnect();
    }
    return undefined;
  }, [isMobile]);

  const virtualize = !renderAll && rows.length > 80;
  const startIndex = virtualize ? Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN) : 0;
  const endIndex = virtualize ? Math.min(rows.length, Math.ceil((scrollTop + viewportHeight) / rowHeight) + OVERSCAN) : rows.length;
  const visible = rows.slice(startIndex, endIndex);

  const watchedInRows = rows.filter((row) => Boolean(progress.watchedEpisodes[row.episode.id])).length;
  const gateway = franchise.slug;
  const nextUnwatched = rows.find((row) => !progress.watchedEpisodes[row.episode.id]);

  const renderFullToggle = rows.length > 80 && (
    <div className="matrix-render-toggle">
      <span className="faint" style={{ fontSize: 11.5 }}>
        {virtualize
          ? isMobile
            ? `Windowed rendering: ${visible.length} of ${rows.length} episode cards in the DOM.`
            : `Windowed rendering: ${visible.length} of ${rows.length} rows in the DOM.`
          : `Full list rendering: ${rows.length} ${isMobile ? 'episode cards' : 'rows'} in the DOM.`}
      </span>
      <button type="button" className="btn-link" style={{ fontSize: 11.5 }} onClick={() => setRenderAll((prev) => !prev)} aria-pressed={renderAll}>
        {renderAll ? 'Use windowed view' : 'Render full list (accessible alternative)'}
      </button>
    </div>
  );

  return (
    <div>
      <div className="matrix-toolbar">
        <div className="matrix-filters">
          <div className="mf-field mf-series">
            <label className="field-label" htmlFor="matrix-series">Series</label>
            <select id="matrix-series" aria-label="Series filter" className="field" value={seriesFilter} onChange={(event) => setSeriesFilter(event.target.value)}>
              <option value="all">All {seriesWorks.length} series</option>
              {seriesWorks.map((work) => (
                <option key={work.id} value={work.id}>{work.title}</option>
              ))}
            </select>
          </div>
          <div className="mf-field mf-season">
            <label className="field-label" htmlFor="matrix-season">Season</label>
            <select id="matrix-season" aria-label="Season filter" className="field" value={seasonFilter} onChange={(event) => setSeasonFilter(event.target.value)}>
              <option value="all">All seasons</option>
              {seasonOptions.map((season) => (
                <option key={season} value={String(season)}>Season {season}</option>
              ))}
            </select>
          </div>
          <div className="mf-field mf-search">
            <label className="field-label" htmlFor="matrix-search">Search episodes</label>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--faint)' }} aria-hidden="true" />
              <input id="matrix-search" className="field" style={{ paddingLeft: 32 }} placeholder="Filter episodes or titles…" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Filter episodes by title or code" />
            </div>
          </div>
        </div>
        <div className="matrix-actions">
          <button type="button" className={`chip ${hideWatched ? 'active' : ''}`} aria-pressed={hideWatched} onClick={() => setHideWatched((prev) => !prev)}>
            <ListFilter size={13} /> Hide watched
          </button>
          {nextUnwatched && (
            <Link
              className="btn btn-primary btn-sm"
              to={`/franchise/${gateway}/series/${nextUnwatched.seriesId}/season/${nextUnwatched.episode.seasonNumber}/episode/${nextUnwatched.episode.episodeNumber}`}
            >
              <ChevronRight size={14} /> Next unwatched
            </Link>
          )}
        </div>
      </div>

      <div className="matrix-summary muted">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Film size={14} /> {rows.length} episode{rows.length === 1 ? '' : 's'} in view
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Check size={14} style={{ color: 'var(--success)' }} /> {watchedInRows} watched
        </span>
        {hiding && (
          <span className="tag tag-warm">
            <EyeOff size={11} /> Unwatched titles are blurred
          </span>
        )}
        <span className="faint matrix-summary-note">Canonical episodes only: duplicate spreadsheet rows point to one episode record.</span>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Film}
          title="No episodes in this slice"
          action={
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setSeriesFilter('all');
                setSeasonFilter('all');
                setQuery('');
                setHideWatched(false);
              }}
            >
              Clear episode filters
            </button>
          }
        >
          No canonical episodes match these filters. Try another series, season or search term.
        </EmptyState>
      ) : isMobile ? (
        <>
          <div
            className="season-mobile-scroll inset"
            ref={scrollRef}
            style={{ height: 'min(70dvh, 620px)' }}
            onScroll={(event) => setScrollTop((event.target as HTMLDivElement).scrollTop)}
            role="list"
            aria-label={`${franchise.name} episode cards`}
          >
            {virtualize ? (
              <div style={{ height: rows.length * rowHeight, position: 'relative' }}>
                {visible.map((row, index) => (
                  <div key={row.episode.id} style={{ position: 'absolute', top: (startIndex + index) * rowHeight, left: 0, right: 0, height: rowHeight, padding: '4px 6px' }}>
                    <MobileEpisodeCard
                      episode={row.episode}
                      franchiseSlug={gateway}
                      workTitle={row.seriesTitle}
                      watched={Boolean(progress.watchedEpisodes[row.episode.id])}
                      onToggle={() => toggleEpisode(row.episode.id)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="season-mobile-list">
                {rows.map((row) => (
                  <MobileEpisodeCard
                    key={row.episode.id}
                    episode={row.episode}
                    franchiseSlug={gateway}
                    workTitle={row.seriesTitle}
                    watched={Boolean(progress.watchedEpisodes[row.episode.id])}
                    onToggle={() => toggleEpisode(row.episode.id)}
                  />
                ))}
              </div>
            )}
          </div>
          {renderFullToggle}
        </>
      ) : (
        <>
          <div
            className="matrix-scroll"
            ref={scrollRef}
            style={{ height: 'min(68vh, 660px)' }}
            onScroll={(event) => setScrollTop((event.target as HTMLDivElement).scrollTop)}
            role="table"
            aria-label={`${franchise.name} episode matrix`}
            aria-rowcount={rows.length + 1}
          >
            <div style={{ minWidth: 1040 }}>
              <div
                role="row"
                style={{
                  display: 'grid',
                  gridTemplateColumns: GRID_COLUMNS,
                  position: 'sticky',
                  top: 0,
                  zIndex: 4,
                  height: HEADER_HEIGHT,
                  alignItems: 'center',
                  background: 'var(--surface-solid)',
                  borderBottom: '1px solid var(--border-strong)',
                  padding: '0 12px',
                  color: 'var(--faint)',
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                }}
              >
                <span role="columnheader">Series</span>
                <span role="columnheader">S</span>
                <span role="columnheader">Ep</span>
                <span role="columnheader">Episode title</span>
                <span role="columnheader">Air date</span>
                <span role="columnheader">Timeline position</span>
                <span role="columnheader">Watch status</span>
                <span role="columnheader">Crossover connections</span>
              </div>
              <div style={{ position: 'relative', height: rows.length * rowHeight }} role="rowgroup">
                {visible.map((row, index) => {
                  const rowIndex = startIndex + index;
                  const { episode } = row;
                  const watched = Boolean(progress.watchedEpisodes[episode.id]);
                  const code = formatEpisodeCode(episode.seasonNumber, episode.episodeNumber);
                  const hidden = hiding && !watched && Boolean(episode.title);
                  const pos = getEpisodePositionSummary(episode.id, activeIndex);
                  const events = getEventsForEpisode(episode.id, activeIndex);
                  const duplicate = episode.flags.includes('DUPLICATE_EPISODE_CANDIDATE');
                  const malformed = episode.flags.includes('MALFORMED_EPISODE_CODE');
                  return (
                    <div
                      key={episode.id}
                      role="row"
                      aria-rowindex={rowIndex + 2}
                      style={{
                        position: 'absolute',
                        top: rowIndex * rowHeight,
                        left: 0,
                        right: 0,
                        height: rowHeight,
                        display: 'grid',
                        gridTemplateColumns: GRID_COLUMNS,
                        alignItems: 'center',
                        padding: '0 12px',
                        borderBottom: '1px solid var(--border)',
                        background: watched ? 'color-mix(in srgb, var(--success) 5%, transparent)' : undefined,
                        fontSize: 12.5,
                      }}
                    >
                      <span role="cell" style={{ minWidth: 0 }}>
                        <Link to={`/franchise/${gateway}/series/${row.seriesId}`} className="clamp-1" style={{ fontWeight: 700, color: 'var(--text-soft)' }}>
                          {row.seriesTitle}
                        </Link>
                      </span>
                      <span role="cell" className="mono faint">{pad2(episode.seasonNumber)}</span>
                      <span role="cell" className="mono" style={{ fontWeight: 700 }}>{pad2(episode.episodeNumber)}</span>
                      <span role="cell" style={{ minWidth: 0 }}>
                        <Link
                          to={`/franchise/${gateway}/series/${row.seriesId}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`}
                          className={`clamp-1 ${hidden ? 'spoiler-hidden' : ''}`}
                          style={{ fontWeight: 700 }}
                          title={hidden ? 'Hidden by spoiler guard' : episode.title ?? 'Episode title not in source'}
                        >
                          {episode.title ?? <span className="faint" style={{ fontWeight: 600 }}>Title not in source</span>}
                        </Link>
                        {(duplicate || malformed) && (
                          <span className="tag tag-warm" style={{ marginLeft: 6 }}>
                            {malformed ? 'Code flagged' : 'Duplicate candidate'}
                          </span>
                        )}
                      </span>
                      <span role="cell" className="tabular" style={{ color: episode.airDate ? 'var(--muted)' : 'var(--warning)', fontSize: 12 }}>
                        {episode.airDate ? formatAirDate(episode.airDate) : 'Not in source'}
                      </span>
                      <span role="cell" style={{ minWidth: 0 }} title={pos.detail}>
                        <span className="tag tag-accent" style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block' }}>
                          <CalendarClock size={10} aria-hidden="true" /> {pos.text}
                        </span>
                      </span>
                      <span role="cell">
                        <button
                          type="button"
                          className={`btn btn-xs ${watched ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => toggleEpisode(episode.id)}
                          aria-pressed={watched}
                          aria-label={`${watched ? 'Mark' : 'Mark'} ${row.seriesTitle} ${code} ${watched ? 'unwatched' : 'watched'}`}
                          style={{ minHeight: 28, borderRadius: 8 }}
                        >
                          {watched ? <Check size={12} /> : null}
                          {watched ? 'Watched' : 'Mark watched'}
                        </button>
                      </span>
                      <span role="cell" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, minWidth: 0 }}>
                        {events.length === 0 ? (
                          <span className="faint">—</span>
                        ) : (
                          events.map(({ event }) => (
                            <Link
                              key={event.id}
                              to={`/franchise/${gateway}/crossovers?event=${event.id}`}
                              className="tag tag-warm"
                              title={`Crossover: ${event.name}`}
                              style={{ maxWidth: 128, overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block' }}
                            >
                              {event.name}
                            </Link>
                          ))
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          {renderFullToggle}
        </>
      )}
    </div>
  );
}
