import { GitBranch, GitFork, Link2, Orbit, Sparkles } from 'lucide-react';
import type { Fracture, Franchise } from '../../types';
import { useApp } from '../../state/AppStore';
import { CertaintyTag, EmptyState, SourceRefLine } from '../ui';

const FRACTURE_ICONS: Record<Fracture['type'], typeof GitFork> = {
  split: GitFork,
  bridge: Link2,
  'crossover-nexus': Orbit,
  'alternate-branch': GitBranch,
};

const FRACTURE_LABELS: Record<Fracture['type'], string> = {
  split: 'Timeline split',
  bridge: 'Continuity bridge',
  'crossover-nexus': 'Crossover nexus',
  'alternate-branch': 'Alternate branch',
};

export function TimeFracture({ franchise }: { franchise: Franchise }) {
  const { activeIndex } = useApp();
  const fractures = activeIndex.catalog.fractures
    .filter((fracture) => fracture.franchiseId === franchise.id)
    .sort((a, b) => {
      const eraA = activeIndex.catalog.eras.find((era) => era.franchiseId === franchise.id && era.name === a.eraLabel)?.order ?? 99;
      const eraB = activeIndex.catalog.eras.find((era) => era.franchiseId === franchise.id && era.name === b.eraLabel)?.order ?? 99;
      return eraA - eraB;
    });

  if (fractures.length === 0) {
    return (
      <EmptyState icon={Sparkles} title="No verified fractures yet">
        TimeFracture only shows splits, bridges, resets and alternate branches supported by verified source data. No such relationships are indexed for this franchise yet.
      </EmptyState>
    );
  }

  return (
    <div>
      <div className="inset" style={{ padding: '11px 13px', marginBottom: 14, fontSize: 12.5, color: 'var(--muted)', display: 'flex', gap: 9 }}>
        <Sparkles size={16} style={{ color: 'var(--accent)', flex: 'none', marginTop: 1 }} />
        <span>
          TimeFracture visualises only continuity changes documented in the source workbook. The workbook records the Superman &amp; Lois Earth split and the Crisis on Infinite Earths crossover, but does not describe timeline resets or mergers beyond those notes. Nothing has been added from outside the source.
        </span>
      </div>
      <div className="fracture-list" role="list">
        {fractures.map((fracture) => {
          const Icon = FRACTURE_ICONS[fracture.type];
          const from = fracture.fromUniverseId ? activeIndex.universeById.get(fracture.fromUniverseId) : undefined;
          const to = fracture.toUniverseId ? activeIndex.universeById.get(fracture.toUniverseId) : undefined;
          return (
            <article key={fracture.id} className="fracture-card" role="listitem">
              <div className="fracture-icon" aria-hidden="true">
                <Icon size={20} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="chip-row" style={{ marginBottom: 7 }}>
                  <span className="tag tag-accent">{FRACTURE_LABELS[fracture.type]}</span>
                  <span className="tag tag-warm">{fracture.eraLabel}</span>
                  <CertaintyTag certainty={fracture.certainty} short />
                </div>
                <h3>{fracture.title}</h3>
                <p>{fracture.description}</p>
                {(from || to) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 11 }}>
                    {from && (
                      <span className="chip" style={{ borderColor: `${from.color}55` }}>
                        <span className="dot" style={{ color: from.color }} /> {from.shortName || from.name}
                      </span>
                    )}
                    {from && to && <span style={{ color: 'var(--faint)', fontWeight: 800 }}>→</span>}
                    {to && (
                      <span className="chip" style={{ borderColor: `${to.color}55` }}>
                        <span className="dot" style={{ color: to.color }} /> {to.shortName || to.name}
                      </span>
                    )}
                  </div>
                )}
                <div style={{ marginTop: 10 }}>
                  <SourceRefLine refs={fracture.sourceRefs} index={activeIndex} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
