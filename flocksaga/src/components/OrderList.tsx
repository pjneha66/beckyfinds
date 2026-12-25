import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, Check, ChevronRight, Minus } from 'lucide-react';
import type { OrderEntry, WatchOrder } from '../types';
import { useApp } from '../state/AppStore';
import {
  formatEntryTitle,
  getEntryCompletedCount,
  getEntryCoverage,
  isEntryComplete,
  isEntryWatchable,
  resolveEntryEpisodes,
} from '../lib/catalog';
import { CertaintyTag } from './ui';
import { useIsMobile } from '../lib/useMediaQuery';

const DESKTOP_ROW_HEIGHT = 72;
const MOBILE_ROW_HEIGHT = 88;
const OVERSCAN = 6;

export function OrderList({
  order,
  entries,
  currentEntryId,
  selectedEntryId,
  onSelect,
  emptyMessage = 'No entries match the current filters.',
  maxHeight = 640,
  virtualize = true,
}: {
  order: WatchOrder;
  entries?: OrderEntry[];
  currentEntryId?: string;
  selectedEntryId?: string;
  onSelect: (entry: OrderEntry) => void;
  emptyMessage?: string;
  maxHeight?: number;
  virtualize?: boolean;
}) {
  const { activeIndex, progress, user, markEpisodes, setWorkWatched, toggleWatchlist, isInWatchlist, notify } = useApp();
  const list = entries ?? order.entries;
  const isMobile = useIsMobile();
  const rowHeight = isMobile ? MOBILE_ROW_HEIGHT : DESKTOP_ROW_HEIGHT;
  const effectiveMaxHeight = isMobile ? Math.min(maxHeight, 580) : maxHeight;
  const [renderAll, setRenderAll] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(maxHeight);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hiding = user.preferences.hideSpoilers;
  const shouldVirtualize = virtualize && !renderAll && list.length > 60;

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !shouldVirtualize) return;
    const update = () => setViewportHeight(node.clientHeight || effectiveMaxHeight);
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(node);
      return () => observer.disconnect();
    }
    return undefined;
  }, [shouldVirtualize, effectiveMaxHeight]);

  useEffect(() => {
    setScrollTop(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [order.id, entries]);

  const startIndex = shouldVirtualize ? Math.max(0, Math.floor(scrollTop / rowHeight) - OVERSCAN) : 0;
  const endIndex = shouldVirtualize
    ? Math.min(list.length, Math.ceil((scrollTop + viewportHeight) / rowHeight) + OVERSCAN)
    : list.length;
  const visible = useMemo(() => list.slice(startIndex, endIndex), [list, startIndex, endIndex]);

  if (list.length === 0) {
    return (
      <div className="chart-empty">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  const handleToggle = (entry: OrderEntry) => {
    const episodes = resolveEntryEpisodes(entry, activeIndex);
    const complete = isEntryComplete(entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
    if (episodes.length > 0) {
      markEpisodes(episodes.map((episode) => episode.id), !complete);
    } else if (entry.workId) {
      setWorkWatched(entry.workId, !complete);
    }
  };

  const renderRow = (entry: OrderEntry) => {
    const work = entry.workId ? activeIndex.workById.get(entry.workId) : undefined;
    const watchable = isEntryWatchable(entry, activeIndex);
    const complete = isEntryComplete(entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
    const coverage = getEntryCoverage(entry, activeIndex);
    const completed = getEntryCompletedCount(entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
    const partial = watchable && !complete && completed > 0;
    const title = formatEntryTitle(entry, activeIndex, { hideSpoilers: hiding, watchedEpisodes: progress.watchedEpisodes });
    const inWatchlist = work ? isInWatchlist('work', work.id) : false;
    const isEpisodic = order.modeKey === 'episodic' || order.modeKey === 'release';
    const sourceHint =
      entry.entryKind === 'note'
        ? 'Editorial note row — preserved from the workbook, not watchable.'
        : isEpisodic && entry.airDateRaw
          ? `${entry.airDateRaw}${entry.yearInherited ? ' · year inherited' : ''}`
          : `${entry.yearLabel}${entry.yearInherited ? ' (inherited)' : ''} · row ${entry.sourceRow}${coverage > 1 ? ` · ${coverage} episodes` : ''}`;
    return (
      <div
        className={`entry-row ${selectedEntryId === entry.id ? 'current' : ''} ${complete ? 'complete' : ''} ${entry.entryKind === 'note' ? 'is-note' : ''}`}
        style={shouldVirtualize ? { height: rowHeight - 6, margin: '3px 4px', overflow: 'hidden' } : undefined}
        role="listitem"
      >
        {watchable ? (
          <button
            type="button"
            className={`entry-check ${complete ? 'checked' : partial ? 'partial' : ''}`}
            onClick={() => handleToggle(entry)}
            aria-label={complete ? `Mark "${title}" unwatched` : `Mark "${title}" watched${coverage > 1 ? ` (${coverage} episodes)` : ''}`}
            aria-pressed={complete}
            title={complete ? 'Mark unwatched' : partial ? `Mark remaining watched (${completed}/${coverage})` : 'Mark watched'}
          >
            {complete ? <Check size={15} /> : partial ? <Minus size={15} /> : null}
          </button>
        ) : (
          <>
            <span className="entry-pos entry-pos-desktop" style={{ opacity: 0.45 }} aria-hidden="true">
              —
            </span>
            <span className="entry-note-dot" aria-hidden="true">—</span>
          </>
        )}
        <span className="entry-pos entry-pos-desktop">{entry.position}</span>
        <button type="button" className="entry-main" onClick={() => onSelect(entry)} aria-label={`Open details for ${title}`}>
          <span className="entry-mobile-pos">
            <span className="mono">#{entry.position}</span>
            <span>{entry.entryKind === 'note' ? 'Editorial note' : entry.yearLabel}</span>
          </span>
          <span className="entry-title clamp-2">{title}</span>
          <span className="entry-sub">
            <span className="clamp-1" style={{ maxWidth: '100%' }}>{sourceHint}</span>
            {entry.entryKind === 'note' ? (
              <span className="tag">Note</span>
            ) : (
              <CertaintyTag certainty={entry.certainty} short />
            )}
            {entry.flags.includes('TYPE_INFERRED_AS_SERIES') && <span className="tag tag-warm">Type inferred</span>}
            {entry.flags.includes('DERIVED_FROM_WORKBOOK_SPLIT') && <span className="tag tag-purple">Derived</span>}
            {entry.flags.includes('MALFORMED_EPISODE_CODE') && <span className="tag tag-warm">Code flagged</span>}
            {entry.flags.includes('MISSING_AIR_DATE') && <span className="tag tag-warm">Missing metadata</span>}
            {entry.flags.includes('DUPLICATE_EPISODE_CANDIDATE') && <span className="tag">Duplicate row</span>}
            {partial && <span className="tag tag-accent">{completed}/{coverage} watched</span>}
          </span>
        </button>
        <div className="entry-actions">
          {work && (
            <button
              type="button"
              className="btn btn-icon btn-sm btn-ghost entry-watchlist-btn"
              aria-label={inWatchlist ? `Remove ${work.title} from watchlist` : `Add ${work.title} to watchlist`}
              title={inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
              onClick={() => {
                toggleWatchlist('work', work.id);
                notify(inWatchlist ? `Removed ${work.title} from watchlist` : `Added ${work.title} to watchlist`, inWatchlist ? 'info' : 'success');
              }}
            >
              {inWatchlist ? <BookmarkCheck size={15} style={{ color: 'var(--accent)' }} /> : <Bookmark size={15} />}
            </button>
          )}
          <button type="button" className="btn btn-icon btn-sm btn-ghost" aria-label={`Open details for ${title}`} onClick={() => onSelect(entry)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div>
      {shouldVirtualize ? (
        <div
          ref={scrollRef}
          className="inset"
          style={{ height: effectiveMaxHeight, overflowY: 'auto', overflowX: 'hidden' }}
          onScroll={(event) => setScrollTop((event.target as HTMLDivElement).scrollTop)}
          role="list"
          aria-label={`${order.name} entries`}
        >
          <div style={{ height: list.length * rowHeight, position: 'relative' }}>
            {visible.map((entry, index) => (
              <div key={entry.id} style={{ position: 'absolute', top: (startIndex + index) * rowHeight, left: 0, right: 0 }}>
                {renderRow(entry)}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="entry-list" role="list" aria-label={`${order.name} entries`}>
          {list.map((entry) => (
            <div key={entry.id}>{renderRow(entry)}</div>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginTop: 10 }}>
        <span className="faint" style={{ fontSize: 11.5 }}>
          Showing {shouldVirtualize ? `${visible.length} of ${list.length} rows rendered · windowed for performance` : `${list.length} entries`}
        </span>
        {virtualize && list.length > 60 && (
          <button type="button" className="btn-link" style={{ fontSize: 11.5 }} onClick={() => setRenderAll((prev) => !prev)} aria-pressed={renderAll}>
            {renderAll ? 'Use windowed view' : 'Render full list (accessible alternative)'}
          </button>
        )}
      </div>
    </div>
  );
}
