import { useMemo } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import type { Franchise, OrderEntry } from '../../types';
import { useApp } from '../../state/AppStore';
import {
  formatEntryTitle,
  getEntryCompletedCount,
  getEntryCoverage,
  isEntryComplete,
  resolveEntryEpisodes,
} from '../../lib/catalog';
import { ProgressBar } from '../ui';

export function EraGrid({
  franchise,
  entries,
  onSelectEntry,
  selectedEntryId,
}: {
  franchise: Franchise;
  entries: OrderEntry[];
  onSelectEntry: (entry: OrderEntry) => void;
  selectedEntryId?: string;
}) {
  const { activeIndex, progress, user } = useApp();
  const hiding = user.preferences.hideSpoilers;

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; order: number; entries: OrderEntry[] }>();
    for (const entry of entries) {
      const era = entry.eraId ? activeIndex.eraById.get(entry.eraId) : undefined;
      const key = era ? era.id : `year:${entry.yearLabel}`;
      const name = era?.name ?? entry.yearLabel ?? 'Era not stated';
      const order = era?.order ?? 900 + entry.position;
      if (!map.has(key)) map.set(key, { key, name, order, entries: [] });
      map.get(key)!.entries.push(entry);
    }
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [entries, activeIndex]);

  if (groups.length === 0) {
    return (
      <div className="chart-empty">
        <p>No entries match the current filters, so there are no era bands to show.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="era-grid">
        {groups.map((group) => {
          const watchable = group.entries.filter((entry) => entry.entryKind !== 'note');
          const complete = watchable.filter((entry) => isEntryComplete(entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex)).length;
          const percent = watchable.length ? Math.round((complete / watchable.length) * 100) : 0;
          return (
            <section key={group.key} className="era-column" aria-label={`${group.name} era`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                <div>
                  <span className="era-count">Era band</span>
                  <h3>{group.name}</h3>
                </div>
                <span className="tag tag-accent">{percent}%</span>
              </div>
              <div className="muted" style={{ fontSize: 11.5 }}>
                {watchable.length} entries · {complete} complete
              </div>
              <ProgressBar value={percent} label={`${group.name} completion`} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 3 }}>
                {group.entries.map((entry) => {
                  const isNote = entry.entryKind === 'note';
                  const done = isEntryComplete(entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                  const coverage = getEntryCoverage(entry, activeIndex);
                  const completed = getEntryCompletedCount(entry, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                  const title = formatEntryTitle(entry, activeIndex, { hideSpoilers: hiding, watchedEpisodes: progress.watchedEpisodes });
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className={`era-entry ${done ? 'complete' : ''}`}
                      style={selectedEntryId === entry.id ? { borderColor: 'var(--accent)', background: 'var(--accent-soft)' } : undefined}
                      onClick={() => onSelectEntry(entry)}
                      aria-label={`Open ${title}${done ? ' (watched)' : ''}`}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        {done && !isNote ? <Check size={12} style={{ color: 'var(--success)', flex: 'none' }} aria-hidden="true" /> : null}
                        <span className="clamp-2">{title}</span>
                        {!isNote && <ChevronRight size={12} style={{ marginLeft: 'auto', color: 'var(--faint)', flex: 'none' }} aria-hidden="true" />}
                      </span>
                      {!isNote && coverage > 1 && (
                        <span className="faint" style={{ display: 'block', fontSize: 10.5, marginTop: 3, fontWeight: 700 }}>
                          {entry.entryKind === 'note' ? '' : completed}/{coverage} covered episodes watched
                        </span>
                      )}
                      {isNote && (
                        <span className="tag" style={{ display: 'inline-block', marginTop: 4 }}>Editorial note</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <p className="faint" style={{ fontSize: 11.5, marginTop: 12 }}>
        EraGrid groups the currently filtered entries from <strong>{franchise.name}</strong>. Narrative year bands are shown in workbook order, not as calendar years. Select an entry to open its source details.
      </p>
    </div>
  );
}
