import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleHelp, Clock3, ExternalLink, Film, UserRound } from 'lucide-react';
import type { Franchise, Work } from '../../types';
import { useApp } from '../../state/AppStore';
import { getCertaintyLabel, getDefaultOrder, getUserProgressForWork } from '../../lib/catalog';
import { EmptyState, SectionHead } from '../ui';
import { Poster } from '../Poster';

type JourneyOrder = 'chronological' | 'release';

export function HeroJourney({
  franchise,
  characterId,
  lockCharacter = false,
  compact = false,
}: {
  franchise: Franchise;
  characterId?: string;
  lockCharacter?: boolean;
  compact?: boolean;
}) {
  const { activeIndex, progress, toggleWorkWatched } = useApp();
  const characters = activeIndex.catalog.characters.filter((character) => character.franchiseId === franchise.id);
  const [selectedId, setSelectedId] = useState<string>(characterId ?? characters[0]?.id ?? '');
  const [orderMode, setOrderMode] = useState<JourneyOrder>('chronological');
  const activeId = lockCharacter && characterId ? characterId : selectedId;
  const character = characters.find((item) => item.id === activeId) ?? null;

  const items = useMemo(() => {
    if (!character) return [];
    const works = character.workIds
      .map((id) => activeIndex.workById.get(id))
      .filter((work): work is Work => Boolean(work));
    const defaultOrder = getDefaultOrder(franchise, activeIndex, 'beginner');
    const positions = new Map<string, number>();
    if (defaultOrder) {
      for (const entry of defaultOrder.entries) {
        if (!entry.workId) continue;
        const existing = positions.get(entry.workId);
        if (existing === undefined || entry.position < existing) positions.set(entry.workId, entry.position);
      }
    }
    return [...works].sort((a, b) => {
      if (orderMode === 'release') {
        const ya = a.yearStart ?? 9999;
        const yb = b.yearStart ?? 9999;
        if (ya !== yb) return ya - yb;
        return a.title.localeCompare(b.title);
      }
      const pa = positions.get(a.id) ?? 9999;
      const pb = positions.get(b.id) ?? 9999;
      if (pa !== pb) return pa - pb;
      return (a.yearStart ?? 9999) - (b.yearStart ?? 9999);
    });
  }, [character, activeIndex, franchise, orderMode]);

  if (!character) {
    return (
      <EmptyState icon={UserRound} title="No verified character index yet">
        The Arrowverse workbook does not contain an episode-level character appearance dataset. Administrators can add characters and verified appearances; HeroJourney will display them here in chronological or release order.
      </EmptyState>
    );
  }

  return (
    <div>
      {!compact && (
        <div className="chart-toolbar" style={{ marginBottom: 12, justifyContent: 'space-between' }}>
          {!lockCharacter && (
            <div className="toolbar-group">
              <span className="toolbar-label">Character</span>
              <div className="chip-row">
                {characters.map((item) => (
                  <button key={item.id} type="button" className={`chip ${item.id === activeId ? 'active' : ''}`} onClick={() => setSelectedId(item.id)} aria-pressed={item.id === activeId}>
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="toolbar-group" style={{ marginLeft: lockCharacter ? 0 : 'auto' }}>
            <Clock3 size={14} style={{ color: 'var(--faint)' }} aria-hidden="true" />
            <div className="tabbar">
              <button type="button" className={`tab ${orderMode === 'chronological' ? 'active' : ''}`} onClick={() => setOrderMode('chronological')} aria-pressed={orderMode === 'chronological'}>
                Chronological
              </button>
              <button type="button" className={`tab ${orderMode === 'release' ? 'active' : ''}`} onClick={() => setOrderMode('release')} aria-pressed={orderMode === 'release'}>
                Release
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="inset" style={{ padding: '11px 13px', marginBottom: 14, fontSize: 12.5, color: 'var(--muted)', display: 'flex', gap: 8 }}>
        <CircleHelp size={15} style={{ flex: 'none', marginTop: 2, color: 'var(--warning)' }} />
        <span>
          <strong style={{ color: 'var(--text-soft)' }}>{character.name}</strong> ({character.alias}) — {character.description}
          Showing <strong>{items.length}</strong> title-level association{items.length === 1 ? '' : 's'} sorted by {orderMode === 'chronological' ? 'each title’s earliest position in the curated watch order' : 'the year stated in the workbook title'}. Episodes are not individually indexed as character appearances.
        </span>
      </div>

      {items.length === 0 ? (
        <div className="chart-empty">No titles are linked to this character yet.</div>
      ) : (
        <div className="journey-strip" role="list" aria-label={`${character.name} title appearances in ${orderMode} order`}>
          {items.map((work, index) => {
            const wp = getUserProgressForWork(work.id, progress, activeIndex);
            const route = work.kind === 'series' ? `/franchise/${franchise.slug}/series/${work.id}` : `/franchise/${franchise.slug}/movie/${work.id}`;
            return (
              <div key={work.id} className="journey-card" role="listitem">
                <div className="journey-step">
                  <span style={{ color: 'var(--accent)' }}>{String(index + 1).padStart(2, '0')}</span>
                  <span className="clamp-1">{work.yearStart ?? 'Year not in source'}</span>
                </div>
                <Link to={route} aria-label={`Open ${work.title}`}>
                  <Poster work={work} showBadge={false} />
                </Link>
                <div style={{ minHeight: 38 }}>
                  <Link to={route} style={{ fontSize: 13, fontWeight: 800, lineHeight: 1.3, display: 'block' }} className="clamp-2">
                    {work.title}
                  </Link>
                  <span className="faint" style={{ fontSize: 11, display: 'block', marginTop: 2 }}>
                    {work.kind === 'series' ? 'Series' : work.kind === 'film' ? 'Film' : 'Comic'} · {getCertaintyLabel(work.certainty)}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`btn btn-xs ${wp.complete ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1 }}
                    onClick={() => toggleWorkWatched(work.id)}
                    aria-pressed={wp.complete}
                  >
                    {wp.complete ? <Check size={12} /> : <Film size={12} />}
                    {wp.complete ? 'Watched' : work.kind === 'series' && wp.total > 1 ? `${wp.watched}/${wp.total}` : 'Mark watched'}
                  </button>
                  <Link to={route} className="btn btn-icon btn-xs btn-ghost" aria-label={`Open ${work.title} details`}>
                    <ExternalLink size={13} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!compact && (
        <details className="inset" style={{ padding: '10px 13px', marginTop: 8 }}>
          <summary style={{ cursor: 'pointer', fontSize: 12.5, fontWeight: 800, color: 'var(--text-soft)' }}>Evidence for this character association</summary>
          <ul style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--muted)' }}>
            {character.evidence.map((line) => (
              <li key={line}>• {line}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export function HeroJourneyIntro() {
  return (
    <SectionHead
      kicker="HeroJourney"
      title="Follow a hero across the timeline"
      sub="Selected character appearances in chronological or release order. Title-level associations are flagged and evidence-backed."
    />
  );
}
