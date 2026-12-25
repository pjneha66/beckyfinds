import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, Check, ChevronDown, ChevronUp, Clock3, Film, List, Minus, Plus, Route, Rows3, ZoomIn, ZoomOut } from 'lucide-react';
import { scaleTime, timeFormat } from 'd3';
import type { ScaleTime } from 'd3';
import { color as d3Color, hsl as d3Hsl } from 'd3';
import type { Episode, OrderEntry, WatchOrder, Work } from '../../types';
import { useApp } from '../../state/AppStore';
import { useIsMobile } from '../../lib/useMediaQuery';
import {
  formatEntryShort,
  formatEntryTitle,
  formatEpisodeCode,
  getEntryCompletedCount,
  getEntryCoverage,
  getWorkUniverseId,
  isEntryComplete,
  resolveEntryEpisodes,
} from '../../lib/catalog';

type AxisMode = 'chronology' | 'release';

interface RiverTrack {
  key: string;
  title: string;
  color: string;
  kindLabel: string;
  workId?: string;
  seriesWorkId?: string;
  entries: OrderEntry[];
  height: number;
  top: number;
}

interface RiverBlock {
  entry: OrderEntry;
  trackKey: string;
  x: number;
  width: number;
  color: string;
  label: string;
  episodeCount: number;
  episodes: Episode[];
}

interface RiverLink {
  id: string;
  d: string;
  eventName: string;
}

const AXIS_TICK_LIMIT = 8;

function tintForSeason(base: string, seasonNumber?: number): string {
  if (!seasonNumber) return base;
  const c = d3Color(base);
  if (!c) return base;
  const h = d3Hsl(c);
  h.h = (h.h + (((seasonNumber - 1) * 19) % 90) - 24 + 360) % 360;
  return h.formatHex();
}

function shortBlockLabel(entry: OrderEntry, work: Work | undefined): string {
  if (entry.entryKind === 'note') return 'Note';
  if (entry.seasonNumber !== undefined && entry.episodeStart !== undefined) {
    const end = entry.episodeEnd ?? entry.episodeStart;
    return end !== entry.episodeStart
      ? `S${entry.seasonNumber} E${entry.episodeStart}–${end}`
      : `S${entry.seasonNumber}E${entry.episodeStart}`;
  }
  if (entry.seasonNumber !== undefined) {
    const end = entry.seasonEndNumber;
    return end && end !== entry.seasonNumber ? `S${entry.seasonNumber}–${end}` : `S${entry.seasonNumber}`;
  }
  if (entry.entryKind === 'comic-issue-range' && entry.issueStart !== undefined) {
    return `Issues #${entry.issueStart}${entry.issueEnd && entry.issueEnd !== entry.issueStart ? `–#${entry.issueEnd}` : ''}`;
  }
  return work?.title ?? entry.workTitleRaw ?? 'Entry';
}

export function ChronoRiver({
  order,
  entries,
  onSelectEntry,
  selectedEntryId,
}: {
  order: WatchOrder;
  entries: OrderEntry[];
  onSelectEntry: (entry: OrderEntry) => void;
  selectedEntryId?: string;
}) {
  const { activeIndex, progress, user, toggleEpisode } = useApp();
  const [axis, setAxis] = useState<AxisMode>('chronology');
  const [zoom, setZoom] = useState(1);
  const [selectedTrackKey, setSelectedTrackKey] = useState<string | null>(null);
  const [expandedTrackKey, setExpandedTrackKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ down: false, startX: 0, startScroll: 0, moved: false });
  const suppressClickRef = useRef(false);
  const reduceMotion = user.preferences.reducedMotion === true;
  const isMobile = useIsMobile();

  const hiding = user.preferences.hideSpoilers;

  // Native non-passive wheel listener for Ctrl/⌘ + scroll zoom (trackpad pinch).
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const handler = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoom((prev) => Math.min(2.5, Math.max(0.5, Number((prev + (event.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)))));
    };
    node.addEventListener('wheel', handler, { passive: false });
    return () => node.removeEventListener('wheel', handler);
  }, []);

  const layout = useMemo(() => {
    const trackMap = new Map<string, { key: string; title: string; color: string; kindLabel: string; workId?: string; seriesWorkId?: string; entries: OrderEntry[]; firstPosition: number }>();
    for (const entry of entries) {
      const work = entry.workId ? activeIndex.workById.get(entry.workId) : undefined;
      let key = '__notes__';
      let title = 'Editorial notes';
      let color = '#8d99ae';
      let kindLabel = 'Note rows';
      let workId: string | undefined;
      let seriesWorkId: string | undefined;
      if (work) {
        workId = work.id;
        if (work.kind === 'series') {
          key = work.id;
          title = work.title;
          color = work.accent ?? '#28d58a';
          kindLabel = 'Series';
          seriesWorkId = work.id;
        } else if (work.kind === 'film') {
          key = '__films__';
          title = 'Films';
          color = '#ffb454';
          kindLabel = 'Film entries';
        } else {
          key = '__comics__';
          title = 'Comics & tie-ins';
          color = '#c77dff';
          kindLabel = 'Comic entries';
        }
      }
      if (!trackMap.has(key)) {
        trackMap.set(key, { key, title, color, kindLabel, workId, seriesWorkId, entries: [], firstPosition: entry.position });
      }
      const track = trackMap.get(key)!;
      track.entries.push(entry);
      if (entry.position < track.firstPosition) track.firstPosition = entry.position;
    }
    const baseTracks = Array.from(trackMap.values()).sort((a, b) => a.firstPosition - b.firstPosition);
    const expandedTrack = baseTracks.find((track) => track.key === expandedTrackKey && track.seriesWorkId);
    const expandedEpisodes = expandedTrack?.seriesWorkId ? activeIndex.episodesByWork.get(expandedTrack.seriesWorkId) ?? [] : [];

    const tracks: RiverTrack[] = [];
    let laneTop = 0;
    for (const track of baseTracks) {
      const expanded = Boolean(expandedTrack && track.key === expandedTrack.key);
      const height = expanded ? 92 : 54;
      tracks.push({ key: track.key, title: track.title, color: track.color, kindLabel: track.kindLabel, workId: track.workId, seriesWorkId: track.seriesWorkId, entries: track.entries, height, top: laneTop });
      laneTop += height;
    }

    // Date coverage for release-date positioning and for determining if the axis is usable.
    const entryDates = new Map<string, { start: Date; end: Date } | null>();
    for (const entry of entries) {
      const episodes = resolveEntryEpisodes(entry, activeIndex);
      const valid = episodes.map((episode) => episode.airDate).filter((value): value is string => Boolean(value)).sort();
      if (valid.length === 0) {
        entryDates.set(entry.id, null);
      } else {
        entryDates.set(entry.id, { start: new Date(`${valid[0]}T00:00:00Z`), end: new Date(`${valid[valid.length - 1]}T00:00:00Z`) });
      }
    }
    const datedCount = Array.from(entryDates.values()).filter(Boolean).length;
    const canUseRelease = datedCount > 0;
    const effectiveAxis: AxisMode = axis === 'release' && canUseRelease ? 'release' : 'chronology';

    const LEFT_PAD = 18;
    const chronoStep = (entries.length > 400 ? 5 : entries.length > 120 ? 10 : 18) * zoom;
    const maxPosition = Math.max(1, ...entries.map((entry) => entry.position));
    let canvasWidth = Math.max(900, LEFT_PAD + maxPosition * chronoStep + 130);
    let xScaleRelease: ScaleTime<number, number> | null = null;
    let releaseTicks: Array<{ x: number; label: string }> = [];
    let undatedStart = 0;
    const undatedEntries: OrderEntry[] = [];
    if (effectiveAxis === 'release') {
      const starts = Array.from(entryDates.values()).filter((value): value is { start: Date; end: Date } => Boolean(value));
      const min = new Date(Math.min(...starts.map((value) => value.start.getTime())) - 14 * 86400000);
      let maxTime = Math.max(...starts.map((value) => value.end.getTime()));
      if (maxTime <= min.getTime()) maxTime = min.getTime() + 60 * 86400000;
      const max = new Date(maxTime + 14 * 86400000);
      const datedWidth = Math.max(1300, Math.round(1750 * zoom));
      xScaleRelease = scaleTime<number, number>().domain([min, max]).range([LEFT_PAD + 6, datedWidth - 30]);
      releaseTicks = xScaleRelease.ticks(6).map((tick) => ({ x: xScaleRelease!(tick), label: timeFormat('%b %Y')(tick) }));
      for (const entry of entries) {
        if (!entryDates.get(entry.id)) undatedEntries.push(entry);
      }
      undatedEntries.sort((a, b) => a.position - b.position);
      undatedStart = datedWidth + 18;
      canvasWidth = datedWidth + (undatedEntries.length > 0 ? 48 + undatedEntries.length * 88 : 0);
    } else {
      releaseTicks = [];
    }

    const blocks: RiverBlock[] = [];
    for (const track of tracks) {
      const expanded = Boolean(expandedTrack && track.key === expandedTrack.key);
      const trackDesired = track.entries.map((entry) => {
        const work = entry.workId ? activeIndex.workById.get(entry.workId) : undefined;
        const episodes = resolveEntryEpisodes(entry, activeIndex);
        let x = LEFT_PAD + (entry.position - 1) * (effectiveAxis === 'release' ? 18 : chronoStep);
        let desired = 44 + Math.min(getEntryCoverage(entry, activeIndex), 24) * 6;
        if (effectiveAxis === 'release' && xScaleRelease) {
          const range = entryDates.get(entry.id);
          if (range) {
            x = xScaleRelease(range.start);
            desired = Math.max(32, xScaleRelease(range.end) - x + 16);
            desired = Math.min(desired, 280);
          } else {
            const index = undatedEntries.findIndex((item) => item.id === entry.id);
            x = undatedStart + Math.max(0, index) * 88;
            desired = 78;
          }
        }
        const color = work?.kind === 'series' ? tintForSeason(track.color, entry.seasonNumber) : track.color;
        return { entry, x, desired, color, episodes };
      });
      trackDesired.sort((a, b) => a.x - b.x || a.entry.position - b.entry.position);
      trackDesired.forEach((item, index) => {
        const next = trackDesired[index + 1];
        const maxAvailable = (next ? next.x - item.x - 4 : canvasWidth - item.x - 8);
        const minWidth = next ? Math.max(12, Math.min(24, maxAvailable)) : 28;
        const width = Math.max(Math.min(minWidth, Math.max(10, maxAvailable)), Math.min(item.desired, Math.max(10, maxAvailable)));
        blocks.push({
          entry: item.entry,
          trackKey: track.key,
          x: item.x,
          width,
          color: item.color,
          label: shortBlockLabel(item.entry, item.entry.workId ? activeIndex.workById.get(item.entry.workId) : undefined),
          episodeCount: item.episodes.length,
          episodes: item.episodes,
        });
      });
    }

    // Episode strip width may need extra canvas room.
    if (expandedEpisodes.length > 0) {
      canvasWidth = Math.max(canvasWidth, LEFT_PAD + expandedEpisodes.length * 16 + 60);
    }

    const blockByKey = new Map<string, RiverBlock>();
    const trackByKey = new Map(tracks.map((track) => [track.key, track]));
    for (const block of blocks) {
      for (const episode of block.episodes) {
        const key = `${episode.workId}:s${episode.seasonNumber}:e${episode.episodeNumber}`;
        if (!blockByKey.has(key)) blockByKey.set(key, block);
      }
    }
    const links: RiverLink[] = [];
    for (const event of activeIndex.catalog.events) {
      const matched: RiverBlock[] = [];
      for (const item of event.items) {
        if (item.kind !== 'episode') continue;
        const key = `${item.workId}:s${item.seasonNumber}:e${item.episodeNumber}`;
        const block = blockByKey.get(key);
        if (block && !matched.includes(block)) matched.push(block);
      }
      for (let i = 1; i < matched.length; i += 1) {
        const a = matched[i - 1];
        const b = matched[i];
        const trackA = trackByKey.get(a.trackKey);
        const trackB = trackByKey.get(b.trackKey);
        if (!trackA || !trackB) continue;
        const expandedA = expandedTrack && a.trackKey === expandedTrack.key;
        const expandedB = expandedTrack && b.trackKey === expandedTrack.key;
        const y1 = trackA.top + (expandedA ? 8 + 16 : 9 + 18);
        const y2 = trackB.top + (expandedB ? 8 + 16 : 9 + 18);
        const x1 = a.x + a.width / 2;
        const x2 = b.x + b.width / 2;
        if (a.x === b.x && a.trackKey === b.trackKey) continue;
        const dx = Math.max(26, Math.abs(x2 - x1) * 0.34);
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        links.push({ id: `${event.id}-${i}`, d, eventName: event.name });
      }
    }

    // Ruler ticks
    let ticks: Array<{ x: number; label: string }> = [];
    if (effectiveAxis === 'release') {
      ticks = releaseTicks;
      if (undatedEntries.length > 0) ticks = [...ticks, { x: undatedStart - 10, label: 'No episode airdate' }];
      if (canvasWidth > 1300 && undatedEntries.length > 0) {
        // keep the axis readable
      }
    } else {
      const sorted = [...entries].sort((a, b) => a.position - b.position);
      const step = Math.max(1, Math.ceil(sorted.length / AXIS_TICK_LIMIT));
      const seenX = new Set<number>();
      for (let i = 0; i < sorted.length; i += step) {
        const entry = sorted[i];
        const x = LEFT_PAD + (entry.position - 1) * chronoStep;
        const rounded = Math.round(x);
        if (seenX.has(rounded)) continue;
        seenX.add(rounded);
        const era = entry.eraId ? activeIndex.eraById.get(entry.eraId)?.name : undefined;
        const label = era ?? entry.yearLabel ?? `#${entry.position}`;
        ticks.push({ x, label: label.length > 24 ? `${label.slice(0, 23)}…` : label });
      }
    }

    return {
      tracks,
      blocks,
      links,
      ticks,
      canvasWidth,
      totalHeight: laneTop,
      effectiveAxis,
      canUseRelease,
      datedCount,
      expandedTrackKey: expandedTrack?.key ?? null,
      expandedEpisodes,
      undatedCount: undatedEntries.length,
      chronoStep,
    };
  }, [entries, activeIndex, axis, zoom, expandedTrackKey]);

  // Keep the selected track valid when filters change.
  useEffect(() => {
    if (selectedTrackKey && !layout.tracks.some((track) => track.key === selectedTrackKey)) {
      setSelectedTrackKey(null);
    }
    if (expandedTrackKey && !layout.tracks.some((track) => track.key === expandedTrackKey && track.seriesWorkId)) {
      setExpandedTrackKey(null);
    }
  }, [layout.tracks, selectedTrackKey, expandedTrackKey]);

  // Scroll a selected entry into view when opened from elsewhere.
  useEffect(() => {
    if (!selectedEntryId) return;
    const block = layout.blocks.find((item) => item.entry.id === selectedEntryId);
    const scroller = scrollRef.current;
    if (!block || !scroller) return;
    const target = Math.max(0, block.x - scroller.clientWidth / 2 + block.width / 2);
    scroller.scrollTo({ left: target, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [selectedEntryId, layout.blocks, reduceMotion]);

  // Mobile-first timeline: each track is its own horizontally scrollable strip in the chosen
  // axis order, so labels stay legible on a phone instead of fitting a desktop canvas into 390px.
  const mobileLayout = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; title: string; color: string; kindLabel: string; seriesWorkId?: string; entries: OrderEntry[]; firstPosition: number }
    >();
    for (const entry of entries) {
      const work = entry.workId ? activeIndex.workById.get(entry.workId) : undefined;
      let key = '__notes__';
      let title = 'Editorial notes';
      let color = '#8d99ae';
      let kindLabel = 'Note rows';
      let seriesWorkId: string | undefined;
      if (work) {
        if (work.kind === 'series') {
          key = work.id;
          title = work.title;
          color = work.accent ?? '#28d58a';
          kindLabel = 'Series';
          seriesWorkId = work.id;
        } else if (work.kind === 'film') {
          key = '__films__';
          title = 'Films';
          color = '#ffb454';
          kindLabel = 'Film entries';
        } else {
          key = '__comics__';
          title = 'Comics & tie-ins';
          color = '#c77dff';
          kindLabel = 'Comic entries';
        }
      }
      if (!groups.has(key)) groups.set(key, { key, title, color, kindLabel, seriesWorkId, entries: [], firstPosition: entry.position });
      const group = groups.get(key)!;
      group.entries.push(entry);
      if (entry.position < group.firstPosition) group.firstPosition = entry.position;
    }

    const crossoverEpisodeKeys = new Set<string>();
    for (const event of activeIndex.catalog.events) {
      for (const item of event.items) {
        if (item.kind === 'episode' && item.seasonNumber !== undefined && item.episodeNumber !== undefined) {
          crossoverEpisodeKeys.add(`${item.workId}:s${item.seasonNumber}:e${item.episodeNumber}`);
        }
      }
    }

    const dateFor = (entry: OrderEntry): string | null => {
      const dates = resolveEntryEpisodes(entry, activeIndex)
        .map((episode) => episode.airDate)
        .filter((value): value is string => Boolean(value))
        .sort();
      return dates[0] ?? null;
    };

    const tracks = Array.from(groups.values())
      .sort((a, b) => a.firstPosition - b.firstPosition)
      .map((group) => {
        const sorted = [...group.entries].sort((a, b) => {
          if (axis === 'release') {
            const da = dateFor(a);
            const db = dateFor(b);
            if (da && db && da !== db) return da < db ? -1 : 1;
            if (da && !db) return -1;
            if (!da && db) return 1;
          }
          return a.position - b.position;
        });
        const blocks = sorted.map((entry) => {
          const work = entry.workId ? activeIndex.workById.get(entry.workId) : undefined;
          const episodes = resolveEntryEpisodes(entry, activeIndex);
          const isNote = entry.entryKind === 'note';
          let width = 92;
          if (!isNote) {
            if (episodes.length > 1) width = Math.min(224, 74 + episodes.length * 8);
            else if (entry.entryKind === 'single-episode') width = 86;
            else width = Math.max(112, Math.min(196, 30 + (work?.title ?? entry.workTitleRaw).length * 7));
          }
          const color = work?.kind === 'series' ? tintForSeason(group.color, entry.seasonNumber) : group.color;
          const crossover = episodes.some((episode) => crossoverEpisodeKeys.has(`${episode.workId}:s${episode.seasonNumber}:e${episode.episodeNumber}`));
          return {
            entry,
            width,
            color,
            label: shortBlockLabel(entry, work),
            episodes,
            isNote,
            crossover,
            date: dateFor(entry),
          };
        });
        return { key: group.key, title: group.title, color: group.color, kindLabel: group.kindLabel, seriesWorkId: group.seriesWorkId, count: group.entries.length, blocks };
      });

    const hasAnyDate = tracks.some((track) => track.blocks.some((block) => Boolean(block.date)));
    return { tracks, hasAnyDate };
  }, [entries, axis, activeIndex]);

  if (entries.length === 0) {
    return (
      <div className="chart-empty">
        <Route size={28} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
        <p>No timeline entries match the current filters.</p>
      </div>
    );
  }

  const selectedTrack = layout.tracks.find((track) => track.key === selectedTrackKey);
  const canExpand = Boolean(selectedTrack?.seriesWorkId);
  const expandedTrack = layout.tracks.find((track) => track.key === layout.expandedTrackKey);
  const isExpanded = Boolean(expandedTrack && selectedTrack && expandedTrack.key === selectedTrack.key);

  const toggleExpand = () => {
    if (!selectedTrack?.seriesWorkId) return;
    setExpandedTrackKey((prev) => (prev === selectedTrack.key ? null : selectedTrack.key));
  };

  const handleBlockClick = (entry: OrderEntry) => {
    if (suppressClickRef.current) return;
    onSelectEntry(entry);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    dragRef.current = { down: true, startX: event.clientX, startScroll: scroller.scrollLeft, moved: false };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.down) return;
    const scroller = scrollRef.current;
    if (!scroller) return;
    const delta = event.clientX - dragRef.current.startX;
    if (Math.abs(delta) > 5) {
      if (!dragRef.current.moved) setDragging(true);
      dragRef.current.moved = true;
      scroller.scrollLeft = dragRef.current.startScroll - delta;
    }
  };

  const endDrag = () => {
    if (!dragRef.current.down) return;
    const moved = dragRef.current.moved;
    dragRef.current.down = false;
    setDragging(false);
    if (moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
    }
  };

  const releaseAvailable = isMobile ? mobileLayout.hasAnyDate : layout.canUseRelease;
  const effectiveAxisView: AxisMode = axis === 'release' && releaseAvailable ? 'release' : 'chronology';

  return (
    <div>
      <div className="chart-toolbar" style={{ marginBottom: 12 }}>
        <div className="tabbar" role="tablist" aria-label="Timeline axis">
          <button type="button" role="tab" aria-selected={effectiveAxisView === 'chronology'} className={`tab ${effectiveAxisView === 'chronology' ? 'active' : ''}`} onClick={() => setAxis('chronology')}>
            <Rows3 size={14} /> Chronology
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveAxisView === 'release'}
            className={`tab ${effectiveAxisView === 'release' ? 'active' : ''}`}
            onClick={() => setAxis('release')}
            disabled={!releaseAvailable}
            title={releaseAvailable ? 'Order entries by original episode airdate' : 'No episode airdates are available in this view.'}
          >
            <CalendarClock size={14} /> Release dates
          </button>
        </div>

        <div className="toolbar-group hide-mobile" aria-label="Timeline zoom controls">
          <button type="button" className="btn btn-icon btn-sm btn-outline" onClick={() => setZoom((prev) => Math.max(0.5, Number((prev - 0.1).toFixed(2))))} aria-label="Zoom out timeline" disabled={zoom <= 0.5}>
            <ZoomOut size={15} />
          </button>
          <input
            type="range"
            min={0.5}
            max={2.5}
            step={0.1}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            aria-label="Timeline zoom level"
            style={{ width: 104, accentColor: 'var(--accent)' }}
          />
          <button type="button" className="btn btn-icon btn-sm btn-outline" onClick={() => setZoom((prev) => Math.min(2.5, Number((prev + 0.1).toFixed(2))))} aria-label="Zoom in timeline" disabled={zoom >= 2.5}>
            <ZoomIn size={15} />
          </button>
          <span className="faint tabular" style={{ fontSize: 11.5, minWidth: 42 }}>
            {Math.round(zoom * 100)}%
          </span>
          {zoom !== 1 && (
            <button type="button" className="btn-link" style={{ fontSize: 11.5 }} onClick={() => setZoom(1)}>
              Reset
            </button>
          )}
        </div>

        <div className="toolbar-group hide-mobile" style={{ marginLeft: 'auto' }}>
          {selectedTrack ? (
            <>
              <span className="faint" style={{ fontSize: 11.5 }}>
                Track: <strong style={{ color: 'var(--text-soft)' }}>{selectedTrack.title}</strong>
              </span>
              <button
                type="button"
                className={`btn btn-sm ${isExpanded ? 'btn-primary' : 'btn-outline'}`}
                onClick={toggleExpand}
                disabled={!canExpand}
                title={canExpand ? 'Expand this series into individual episode cells' : 'Select a series track to expand its episodes'}
              >
                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                {isExpanded ? 'Collapse episodes' : 'Expand episodes'}
              </button>
            </>
          ) : (
            <span className="faint" style={{ fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <List size={13} /> Select a track label to expand episodes
            </span>
          )}
        </div>
      </div>

      {axis === 'release' && !releaseAvailable && (
        <div className="inset" style={{ padding: '10px 12px', marginBottom: 10, fontSize: 12, color: 'var(--warning)' }}>
          Release-date positioning needs episode airdates. This filtered view has none, so the chronology axis is shown.
        </div>
      )}

      {!isMobile && (
      <div className="river-wrap">
        <div className="river-labels" aria-label="Timeline tracks">
          <div className="river-label-head">Tracks</div>
          {layout.tracks.map((track) => {
            const active = selectedTrackKey === track.key;
            const expanded = layout.expandedTrackKey === track.key;
            return (
              <button
                key={track.key}
                type="button"
                className={`river-label ${active ? 'active' : ''}`}
                style={{ height: track.height, width: '100%', background: active ? undefined : 'transparent', borderLeft: 0, borderRight: 0, borderTop: 0 }}
                onClick={() => setSelectedTrackKey(track.key)}
                aria-pressed={active}
                title={`${track.kindLabel}: ${track.title} — select track`}
              >
                <span className="rl-swatch" style={{ background: track.color }} />
                <span className="rl-text">{track.title}</span>
                {expanded ? <ChevronDown size={13} style={{ color: 'var(--accent)', flex: 'none' }} aria-hidden="true" /> : <span className="rl-count">{track.entries.length}</span>}
              </button>
            );
          })}
        </div>
        <div
          ref={scrollRef}
          className={`river-scroll ${dragging ? 'dragging' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          aria-label="ChronoRiver timeline canvas. Drag horizontally to pan. Use the controls above to zoom, switch to release dates, expand episodes, or open an entry."
        >
          <div className="river-canvas" style={{ width: layout.canvasWidth, height: 40 + layout.totalHeight }}>
            <div className="river-ruler" style={{ width: layout.canvasWidth }} aria-hidden="true">
              {layout.ticks.map((tick, index) => (
                <span key={`${tick.x}-${index}`} className="river-tick" style={{ left: tick.x }}>
                  {tick.label}
                </span>
              ))}
            </div>
            {layout.tracks.map((track) => {
              const expanded = layout.expandedTrackKey === track.key;
              return (
                <div key={track.key} className="river-lane" style={{ height: track.height, width: layout.canvasWidth }}>
                  {layout.blocks
                    .filter((block) => block.trackKey === track.key)
                    .map((block) => {
                      const complete = isEntryComplete(block.entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                      const completedCount = getEntryCompletedCount(block.entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                      const partial = !complete && completedCount > 0;
                      const title = formatEntryTitle(block.entry, activeIndex, { hideSpoilers: hiding, watchedEpisodes: progress.watchedEpisodes });
                      return (
                        <button
                          key={block.entry.id}
                          type="button"
                          className={`river-block ${complete ? 'complete' : ''} ${partial ? 'partial' : ''} ${block.entry.entryKind === 'note' ? 'is-note' : ''} ${selectedEntryId === block.entry.id ? 'selected' : ''}`}
                          style={{
                            left: block.x,
                            width: block.width,
                            top: expanded ? 8 : 9,
                            height: expanded ? 32 : undefined,
                            bottom: expanded ? 'auto' : 9,
                            ['--block-color' as string]: block.color,
                          }}
                          onClick={() => handleBlockClick(block.entry)}
                          aria-label={`${title}. ${block.entry.entryKind === 'note' ? 'Editorial note' : complete ? 'Watched' : partial ? `${completedCount} of ${block.episodeCount || 1} watched` : 'Not watched'}. Open entry details.`}
                          title={`${title}${block.entry.entryKind !== 'note' ? ` · ${complete ? 'Watched' : partial ? `${completedCount}/${block.episodeCount || 1} watched` : 'Not watched'}` : ''}`}
                        >
                          <span className="rb-label">{block.label}</span>
                          {block.entry.entryKind !== 'note' && block.width > 62 && (
                            <span className="rb-pct">{complete ? <Check size={12} aria-hidden="true" /> : block.episodeCount > 1 && completedCount > 0 ? `${completedCount}/${block.episodeCount}` : ''}</span>
                          )}
                        </button>
                      );
                    })}
                  {expanded && layout.expandedEpisodes.length > 0 && (
                    <div
                      className="river-episodes"
                      style={{ left: 18, top: 47 }}
                      role="group"
                      aria-label={`${track.title} episodes. Click an episode cell to toggle watched.`}
                    >
                      {layout.expandedEpisodes.map((episode) => {
                        const watched = Boolean(progress.watchedEpisodes[episode.id]);
                        const epTitle = hiding && !watched && episode.title ? 'Episode title hidden by spoiler guard' : episode.title ?? 'Title not in source';
                        return (
                          <button
                            key={episode.id}
                            type="button"
                            className={`river-ep ${watched ? 'watched' : ''}`}
                            style={{ width: 14, height: 32 }}
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleEpisode(episode.id);
                            }}
                            aria-label={`${track.title} ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}: ${epTitle}. ${watched ? 'Watched' : 'Not watched'}. Toggle watched.`}
                            aria-pressed={watched}
                            title={`${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} · ${epTitle} — click to ${watched ? 'unmark' : 'mark watched'}`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            <svg
              className="river-links"
              width={layout.canvasWidth}
              height={layout.totalHeight}
              style={{ top: 40, left: 0, width: layout.canvasWidth, height: layout.totalHeight }}
              aria-hidden="true"
            >
              {layout.links.map((link) => (
                <path key={link.id} d={link.d} fill="none" stroke="var(--accent-2)" strokeWidth={1.7} strokeOpacity={0.62} strokeDasharray="4 4" />
              ))}
            </svg>
          </div>
        </div>
      </div>
      )}

      {isMobile && (
        <div className="mobile-river" role="list" aria-label={`${order.name} tracks`}>
          {mobileLayout.tracks.map((track) => {
            const expanded = layout.expandedTrackKey === track.key;
            const episodes = expanded && track.seriesWorkId ? activeIndex.episodesByWork.get(track.seriesWorkId) ?? [] : [];
            return (
              <section key={track.key} className={`mobile-track ${expanded ? 'expanded' : ''}`} role="listitem" aria-label={`${track.title}, ${track.count} entries`}>
                <div className="mobile-track-head">
                  <span className="mobile-track-swatch" style={{ background: track.color }} />
                  <div className="mobile-track-title">
                    <h4>{track.title}</h4>
                    <span>{track.count} {track.count === 1 ? 'entry' : 'entries'} · {track.kindLabel}</span>
                  </div>
                  {track.seriesWorkId && (
                    <button
                      type="button"
                      className={`btn btn-sm ${expanded ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setExpandedTrackKey((prev) => (prev === track.key ? null : track.key))}
                      aria-expanded={expanded}
                    >
                      {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {expanded ? 'Hide episodes' : 'Episodes'}
                    </button>
                  )}
                </div>
                <div className="mobile-track-scroll" role="group" aria-label={`${track.title} entries. Swipe horizontally and tap an entry to open details.`}>
                  {track.blocks.map((block) => {
                    const complete = isEntryComplete(block.entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                    const completedCount = getEntryCompletedCount(block.entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                    const partial = !complete && completedCount > 0;
                    const title = formatEntryTitle(block.entry, activeIndex, { hideSpoilers: hiding, watchedEpisodes: progress.watchedEpisodes });
                    return (
                      <button
                        key={block.entry.id}
                        type="button"
                        className={`river-block mobile-river-block ${complete ? 'complete' : ''} ${partial ? 'partial' : ''} ${block.isNote ? 'is-note' : ''} ${block.crossover ? 'crossover' : ''} ${selectedEntryId === block.entry.id ? 'selected' : ''}`}
                        style={{ width: block.width, ['--block-color' as string]: block.color }}
                        onClick={() => onSelectEntry(block.entry)}
                        aria-label={`${title}. ${block.isNote ? 'Editorial note' : complete ? 'Watched' : partial ? `${completedCount} of ${block.episodes.length || 1} watched` : 'Not watched'}${block.crossover ? '. Crossover entry' : ''}. Open entry details.`}
                        title={`${title}${block.entry.entryKind !== 'note' ? ` · ${complete ? 'Watched' : partial ? `${completedCount}/${block.episodes.length || 1} watched` : 'Not watched'}` : ''}${block.crossover ? ' · Crossover' : ''}`}
                      >
                        <span className="rb-label">{block.label}</span>
                        {!block.isNote && (complete ? <Check size={13} aria-hidden="true" /> : partial && block.episodes.length > 1 ? <span className="rb-pct">{completedCount}/{block.episodes.length}</span> : null)}
                      </button>
                    );
                  })}
                </div>
                {expanded && episodes.length > 0 && (
                  <div className="mobile-episode-strip" role="group" aria-label={`${track.title} episodes. Tap an episode to toggle watched.`}>
                    <div className="mobile-episode-strip-head">
                      <span>Episodes · tap to toggle watched</span>
                      <span>{episodes.filter((episode) => progress.watchedEpisodes[episode.id]).length}/{episodes.length}</span>
                    </div>
                    <div className="mobile-episode-scroll">
                      {episodes.map((episode) => {
                        const watched = Boolean(progress.watchedEpisodes[episode.id]);
                        const epTitle = hiding && !watched && episode.title ? 'Episode title hidden by spoiler guard' : episode.title ?? 'Title not in source';
                        return (
                          <button
                            key={episode.id}
                            type="button"
                            className={`mobile-episode-cell ${watched ? 'watched' : ''}`}
                            onClick={() => toggleEpisode(episode.id)}
                            aria-label={`${track.title} ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}: ${epTitle}. ${watched ? 'Watched' : 'Not watched'}. Toggle watched.`}
                            aria-pressed={watched}
                            title={`${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} · ${epTitle} — tap to ${watched ? 'unmark' : 'mark watched'}`}
                          >
                            {episode.seasonNumber}x{String(episode.episodeNumber).padStart(2, '0')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
          <p className="faint mobile-river-note">
            Each track is a swipeable strip in {effectiveAxisView === 'release' ? 'release-date' : 'chronology'} order. Gold edges mark crossover entries. Use Order List for the global numbered sequence.
          </p>
        </div>
      )}

      <div className="river-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'color-mix(in srgb, var(--success) 44%, transparent)', borderColor: 'var(--success)' }} /> Watched / complete
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'color-mix(in srgb, var(--accent) 24%, transparent)', borderColor: 'var(--accent)' }} /> Season colouring
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ borderStyle: 'dashed', borderColor: 'var(--accent)' }} /> Partially watched
        </span>
        <span className="legend-item">
          <span style={{ width: 22, height: 0, borderTop: '2px dashed var(--accent-2)' }} /> Crossover connection
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ borderStyle: 'dotted' }} /> Editorial note
        </span>
        <span className="legend-item" style={{ marginLeft: 'auto' }}>
          {effectiveAxisView === 'release'
            ? `Release axis · ${layout.datedCount} dated entries${layout.undatedCount ? ` · ${layout.undatedCount} undated placed after` : ''}`
            : isMobile ? 'Swipe tracks · tap an entry to open · tap Episodes to expand' : 'Drag to pan · ⌘/Ctrl + scroll to zoom · pinch on trackpads'}
        </span>
      </div>

      <details className="inset" style={{ marginTop: 14, padding: '10px 13px' }}>
        <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 800, color: 'var(--text-soft)' }}>
          Accessible list of entries in this timeline view ({entries.length})
        </summary>
        <ol style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {[...entries]
            .sort((a, b) => a.position - b.position)
            .map((entry) => (
              <li key={entry.id} style={{ fontSize: 12.5, color: 'var(--muted)', display: 'flex', gap: 8 }}>
                <span className="mono" style={{ color: 'var(--faint)', minWidth: 34, textAlign: 'right' }}>
                  {entry.position}
                </span>
                <button type="button" className="btn-link" style={{ color: 'inherit', fontWeight: 600, textAlign: 'left' }} onClick={() => onSelectEntry(entry)}>
                  {formatEntryTitle(entry, activeIndex, { hideSpoilers: hiding, watchedEpisodes: progress.watchedEpisodes })}
                </button>
              </li>
            ))}
        </ol>
      </details>

      {/* Hidden text for assistive tech summarising the visual */}
      <p className="sr-only">
        ChronoRiver shows {layout.tracks.length} tracks and {entries.length} entries for the {order.name} order.{' '}
        {isMobile
          ? 'Mobile track view: each track is a horizontally swipeable strip and crossover entries carry a gold edge.'
          : layout.links.length > 0
            ? `${layout.links.length} crossover connection lines are drawn between entries.`
            : 'No crossover connections are drawn in this filtered view.'}
      </p>
    </div>
  );
}

// Keep utility imports referenced for future extensions without altering tree-shaking of used icons.
void Clock3;
void Film;
void Minus;
void Plus;
