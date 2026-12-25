import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, GitBranch, Globe2, Layers, Link2, Orbit, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CertaintyTag, EmptyState, SourceRefLine } from '../components/ui';
import { EarthMatrixGraph, CanonTreeGraph } from '../components/charts/RelationshipGraph';
import { MultiverseOrbit } from '../components/charts/MultiverseOrbit';
import { TimeFracture } from '../components/charts/TimeFracture';
import type { Franchise, Universe } from '../types';
import { useIsMobile } from '../lib/useMediaQuery';
import { getCertaintyLabel, getWorksForUniverse } from '../lib/catalog';

type MultiverseView = 'earthmatrix' | 'orbit' | 'canon' | 'fracture';

function UniversePanel({ franchise, universe }: { franchise: Franchise; universe: Universe }) {
  const { activeIndex } = useApp();
  const works = getWorksForUniverse(universe.id, activeIndex);
  const relationships = activeIndex.catalog.relationships.filter(
    (relationship) => relationship.franchiseId === franchise.id && (relationship.fromUniverseId === universe.id || relationship.toUniverseId === universe.id),
  );
  const continuities = activeIndex.catalog.continuities.filter((continuity) => continuity.franchiseId === franchise.id && continuity.universeId === universe.id);
  return (
    <div className="glass" style={{ padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div>
          <div className="chip-row" style={{ marginBottom: 7 }}>
            <span className="tag" style={{ color: universe.color, borderColor: `${universe.color}55`, background: `${universe.color}14` }}>
              {universe.kind === 'primary' ? 'Primary universe' : universe.kind === 'alternate' ? 'Alternate continuity' : universe.kind === 'adjacent' ? 'Adjacent DC' : universe.kind === 'legacy' ? 'Legacy branch' : 'Continuity unspecified'}
            </span>
            <CertaintyTag certainty={universe.certainty} short />
          </div>
          <h2 className="display" style={{ fontSize: 38, lineHeight: 0.95 }}>{universe.name}</h2>
        </div>
        <span className="dot" style={{ color: universe.color, width: 12, height: 12, marginTop: 8, boxShadow: `0 0 0 6px ${universe.color}22` }} />
      </div>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.6, marginTop: 10 }}>{universe.description}</p>

      <div className="inset" style={{ padding: '4px 12px', marginTop: 14 }}>
        <div className="info-row"><span className="label">Productions</span><span className="value">{works.length}</span></div>
        <div className="info-row"><span className="label">Continuity nodes</span><span className="value">{continuities.length}</span></div>
        <div className="info-row"><span className="label">Relationships</span><span className="value">{relationships.length}</span></div>
        <div className="info-row"><span className="label">Classification</span><span className="value">{getCertaintyLabel(universe.certainty)}</span></div>
      </div>

      <div style={{ marginTop: 14 }}>
        <div className="eyebrow" style={{ marginBottom: 6 }}>Evidence from source</div>
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.5 }}>
          {universe.evidence.map((line) => (
            <li key={line} style={{ display: 'flex', gap: 8 }}>
              <span style={{ color: 'var(--accent)', flex: 'none' }}>▸</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <div style={{ marginTop: 8 }}>
          <SourceRefLine refs={universe.sourceRefs} index={activeIndex} />
        </div>
      </div>

      {relationships.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="eyebrow" style={{ marginBottom: 6 }}>Relationships</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {relationships.map((relationship) => {
              const from = activeIndex.universeById.get(relationship.fromUniverseId);
              const to = activeIndex.universeById.get(relationship.toUniverseId);
              return (
                <div key={relationship.id} className="inset" style={{ padding: '9px 11px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                    <span className="tag tag-accent">{relationship.type}</span>
                    <strong style={{ fontSize: 12.5 }}>{relationship.label}</strong>
                    <CertaintyTag certainty={relationship.certainty} short />
                  </div>
                  <div className="faint" style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>
                    {from?.shortName ?? from?.name ?? '—'} → {to?.shortName ?? to?.name ?? '—'}
                  </div>
                  <p className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>{relationship.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <div className="eyebrow" style={{ marginBottom: 6 }}>Productions in this universe</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 310, overflowY: 'auto', paddingRight: 3 }}>
          {works.map(({ work, reason }) => (
            <Link
              key={work.id}
              to={work.kind === 'series' ? `/franchise/${franchise.slug}/series/${work.id}` : `/franchise/${franchise.slug}/movie/${work.id}`}
              className="result-row"
              style={{ padding: '8px 10px' }}
            >
              <div className="result-body">
                <h3>{work.title}</h3>
                <p>{work.kind === 'comic' ? 'Comic' : work.kind === 'film' ? 'Film' : 'Series'} · {reason}</p>
              </div>
              <ArrowRight size={14} style={{ color: 'var(--faint)' }} />
            </Link>
          ))}
          {works.length === 0 && <p className="muted" style={{ fontSize: 12.5 }}>No productions are indexed in this universe yet.</p>}
        </div>
      </div>
    </div>
  );
}

export function MultiversePage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeIndex, activeCatalog, previewDraft, user } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible ? franchise : undefined;
  useSeo(usable ? `${usable.name} Multiverse Explorer` : 'Multiverse Explorer', usable ? `EarthMatrix, 3D orbit, CanonTree and TimeFracture for ${usable.name}.` : undefined);

  const universes = useMemo(() => (usable ? activeIndex.catalog.universes.filter((universe) => universe.franchiseId === usable.id) : []), [usable, activeIndex]);
  const relationships = useMemo(() => (usable ? activeIndex.catalog.relationships.filter((relationship) => relationship.franchiseId === usable.id) : []), [usable, activeIndex]);
  const continuities = useMemo(() => (usable ? activeIndex.catalog.continuities.filter((continuity) => continuity.franchiseId === usable.id) : []), [usable, activeIndex]);

  const viewParam = searchParams.get('view');
  const view: MultiverseView = viewParam === 'orbit' || viewParam === 'canon' || viewParam === 'fracture' ? viewParam : 'earthmatrix';
  const isMobile = useIsMobile();
  const [mobileGraph, setMobileGraph] = useState(false);
  const universeParam = searchParams.get('universe');
  const selectedUniverse = universes.find((universe) => universe.id === universeParam) ?? universes.find((universe) => universe.kind === 'primary') ?? universes[0];

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  if (!usable) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={Globe2} title="Multiverse Explorer unavailable" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This franchise is not published yet, or it has no multiverse data in the active catalog.
          </EmptyState>
        </div>
      </div>
    );
  }

  const views: Array<{ key: MultiverseView; label: string; icon: typeof Globe2 }> = [
    { key: 'earthmatrix', label: 'EarthMatrix', icon: Globe2 },
    { key: 'orbit', label: '3D Multiverse Orbit', icon: Orbit },
    { key: 'canon', label: 'CanonTree', icon: GitBranch },
    { key: 'fracture', label: 'TimeFracture', icon: Zap },
  ];

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: usable.name, to: `/franchise/${usable.slug}` }, { label: 'Multiverse Explorer' }]} />

      <div className="page-hero" style={{ padding: '24px 26px' }}>
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent"><Sparkles size={11} /> Multiverse Explorer</span>
          <span className="tag">{universes.length} universes</span>
          <span className="tag">{relationships.length} relationships</span>
        </div>
        <h1 style={{ fontSize: 'clamp(38px, 5vw, 66px)' }}>{usable.name} multiverse</h1>
        <p className="lede">
          Map Earths, continuities and unconfirmed placements. Every node and edge names its evidence; dashed links are editorial groupings the workbook does not state as direct continuity.
        </p>
        <div className="page-hero-actions">
          <div className="tabbar" role="tablist" aria-label="Multiverse views">
            {views.map((item) => (
              <button key={item.key} type="button" role="tab" aria-selected={view === item.key} className={`tab ${view === item.key ? 'active' : ''}`} onClick={() => updateParam('view', item.key === 'earthmatrix' ? null : item.key)}>
                <item.icon size={14} /> {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === 'earthmatrix' && selectedUniverse && (
        <>
          <div className="pulse-grid" style={{ marginTop: 16 }}>
            <div className="chart-shell">
              <div className="chart-header">
                <div>
                  <h2>EarthMatrix</h2>
                  <p>Click a universe node to inspect its evidence, relationships and productions. Drag the canvas to pan and use the controls to zoom.</p>
                </div>
                <span className="tag">Dashed edge = unconfirmed / editorial</span>
              </div>
              <div className="chart-body">
                {isMobile && !mobileGraph ? (
                  <div className="mobile-universe-grid" role="list" aria-label="Universe cards. Select a universe to inspect its evidence and productions.">
                    {universes.map((universe) => {
                      const count = getWorksForUniverse(universe.id, activeIndex).length;
                      const relCount = relationships.filter((relationship) => relationship.fromUniverseId === universe.id || relationship.toUniverseId === universe.id).length;
                      const active = selectedUniverse.id === universe.id;
                      return (
                        <button
                          key={universe.id}
                          type="button"
                          role="listitem"
                          className={`mobile-universe-card ${active ? 'active' : ''}`}
                          style={{ ['--node-color' as string]: universe.color }}
                          onClick={() => updateParam('universe', universe.id)}
                          aria-pressed={active}
                        >
                          <span className="mu-top">
                            <span className="mu-kind">{universe.kind === 'primary' ? 'Primary' : universe.kind === 'alternate' ? 'Alternate' : universe.kind === 'adjacent' ? 'Adjacent' : universe.kind === 'legacy' ? 'Legacy' : 'Unspecified'}</span>
                            <span className="un-dot" />
                          </span>
                          <strong>{universe.shortName || universe.name}</strong>
                          <span className="mu-meta">{count} production{count === 1 ? '' : 's'} · {relCount} link{relCount === 1 ? '' : 's'}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <EarthMatrixGraph franchise={usable} selectedUniverseId={selectedUniverse.id} onSelectUniverse={(universeId) => updateParam('universe', universeId)} />
                )}
                <div className="chip-row" style={{ marginTop: 12 }}>
                  <button type="button" className="btn btn-outline btn-sm mobile-only" onClick={() => setMobileGraph((prev) => !prev)} aria-pressed={mobileGraph}>
                    {mobileGraph ? 'Use card matrix' : 'Show interactive graph'}
                  </button>
                  <div className="chip-row hide-mobile">
                    {universes.map((universe) => (
                      <button key={universe.id} type="button" className={`chip ${selectedUniverse.id === universe.id ? 'active' : ''}`} onClick={() => updateParam('universe', universe.id)} aria-pressed={selectedUniverse.id === universe.id}>
                        <span className="dot" style={{ color: universe.color }} /> {universe.shortName || universe.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <UniversePanel franchise={usable} universe={selectedUniverse} />
          </div>
          <details className="glass" style={{ padding: '14px 18px', marginTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13 }}>Accessible text alternative: universes &amp; relationships</summary>
            <div style={{ marginTop: 12, display: 'grid', gap: 12 }}>
              <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--muted)' }}>
                {universes.map((universe) => (
                  <li key={universe.id}>
                    <strong style={{ color: 'var(--text-soft)' }}>{universe.name}</strong> ({universe.kind}, {getCertaintyLabel(universe.certainty)}) — {universe.description}
                  </li>
                ))}
              </ul>
              <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--muted)' }}>
                {relationships.map((relationship) => (
                  <li key={relationship.id}>
                    <strong style={{ color: 'var(--text-soft)' }}>{relationship.label}</strong> ({relationship.type}, {getCertaintyLabel(relationship.certainty)}): {activeIndex.universeById.get(relationship.fromUniverseId)?.name} → {activeIndex.universeById.get(relationship.toUniverseId)?.name}. {relationship.description}
                  </li>
                ))}
              </ul>
            </div>
          </details>
        </>
      )}

      {view === 'orbit' && selectedUniverse && (
        <>
          <div className="pulse-grid" style={{ marginTop: 16 }}>
            <div className="glass" style={{ padding: 20 }}>
              <div className="kicker"><Orbit size={12} style={{ display: 'inline', marginRight: 5 }} />Three.js · optional 3D exploration</div>
              <h2 className="display" style={{ fontSize: 30, marginTop: 4, marginBottom: 12 }}>Multiverse orbit</h2>
              <MultiverseOrbit
                universes={universes}
                relationships={relationships}
                selectedUniverseId={selectedUniverse.id}
                onSelectUniverse={(universeId) => updateParam('universe', universeId)}
                reducedMotion={user.preferences.reducedMotion === true}
              />
              <p className="faint" style={{ fontSize: 12, marginTop: 10, lineHeight: 1.5 }}>
                The 3D orbit is purely an exploratory layer over the same source-attributed universe data. If WebGL is unavailable, EarthMatrix and the universe list remain fully usable. It loads on demand so other pages stay light.
              </p>
            </div>
            <UniversePanel franchise={usable} universe={selectedUniverse} />
          </div>
        </>
      )}

      {view === 'canon' && (
        <div className="chart-shell" style={{ marginTop: 16 }}>
          <div className="chart-header">
            <div>
              <h2>CanonTree</h2>
              <p>Main continuity, spin-offs, alternate branches and unclassified titles. Branch labels use the relationship language stored in the catalog; dashed lines are unconfirmed.</p>
            </div>
            <span className="tag">{continuities.length} continuity nodes</span>
          </div>
          <div className="chart-body">
            <CanonTreeGraph franchise={usable} />
            <div className="eyebrow" style={{ margin: '18px 0 8px' }}>Accessible text alternative</div>
            <div className="era-grid">
              {continuities.map((continuity) => {
                const universe = continuity.universeId ? activeIndex.universeById.get(continuity.universeId) : undefined;
                return (
                  <div key={continuity.id} className="era-column" style={{ minHeight: 0 }}>
                    <div className="chip-row">
                      <span className="tag tag-accent">{continuity.branchType}</span>
                      <CertaintyTag certainty={continuity.certainty} short />
                      {universe && <span className="tag" style={{ color: universe.color, borderColor: `${universe.color}55` }}>{universe.shortName}</span>}
                    </div>
                    <h3 style={{ fontSize: 24 }}>{continuity.name}</h3>
                    <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>{continuity.description}</p>
                    <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                      <SourceRefLine refs={continuity.sourceRefs} index={activeIndex} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {view === 'fracture' && (
        <div className="chart-shell" style={{ marginTop: 16 }}>
          <div className="chart-header">
            <div>
              <h2>TimeFracture</h2>
              <p>Splits, bridges, crossover nexuses and alternate branches documented in the source workbook. No unverified timeline changes are shown.</p>
            </div>
            <span className="tag">{activeIndex.catalog.fractures.filter((fracture) => fracture.franchiseId === usable.id).length} documented</span>
          </div>
          <div className="chart-body">
            <TimeFracture franchise={usable} />
          </div>
        </div>
      )}

      <div className="glass-soft" style={{ padding: 14, marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="muted" style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldAlert size={15} style={{ color: 'var(--warning)' }} />
          “Unconfirmed” means the workbook places a title in the multiverse sequence without stating a continuity link. The label is editorial, not a correction.
        </div>
        <div className="chip-row">
          <Link to={`/franchise/${usable.slug}/crossovers`} className="btn btn-outline btn-sm"><Zap size={14} /> Crossovers</Link>
          <Link to={`/franchise/${usable.slug}/explorer`} className="btn btn-outline btn-sm"><Layers size={14} /> Timeline Explorer</Link>
          <Link to="/atlas" className="btn btn-ghost btn-sm"><Link2 size={14} /> TimelineAtlas</Link>
        </div>
      </div>
    </div>
  );
}
