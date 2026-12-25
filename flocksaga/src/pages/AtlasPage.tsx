import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Compass, Globe2, Layers, Plus } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { SectionHead } from '../components/ui';
import { TimelineAtlasGraph } from '../components/charts/RelationshipGraph';
import { getCertaintyLabel, getVisibleFranchises } from '../lib/catalog';

export function AtlasPage() {
  useSeo('TimelineAtlas', 'TimelineAtlas: global navigation chart of every franchise and connected universe in FlockSaga ChronoFlock.');
  const { activeCatalog, activeIndex, previewDraft } = useApp();
  const franchises = getVisibleFranchises(activeCatalog, previewDraft);
  const published = franchises.filter((franchise) => franchise.status === 'published');
  const upcoming = franchises.filter((franchise) => franchise.status === 'upcoming');

  return (
    <div className="page">
      <div className="page-hero">
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent"><Compass size={11} /> TimelineAtlas</span>
          <span className="tag">{published.length} published</span>
          <span className="tag">{upcoming.length} upcoming</span>
        </div>
        <h1>Every franchise. One atlas.</h1>
        <p className="lede">
          TimelineAtlas is the global navigation chart for ChronoFlock. Published franchises connect to their universes and timelines; upcoming franchises are shown as explicit placeholders with no fabricated data. Click any published franchise or universe node to jump in.
        </p>
        <div className="page-hero-actions">
          <Link to="/franchises" className="btn btn-outline btn-sm">Browse all franchises <ArrowRight size={14} /></Link>
          <Link to="/admin?tab=franchises" className="btn btn-primary btn-sm"><Plus size={14} /> Add a franchise in Admin</Link>
        </div>
      </div>

      <div className="chart-shell" style={{ marginTop: 16 }}>
        <div className="chart-header">
          <div>
            <h2>Global atlas graph</h2>
            <p>Drag to pan, use the controls to zoom, and click any published node. Upcoming franchise nodes are dashed and inactive until data is imported and published.</p>
          </div>
          <span className="tag">Accessible text atlas below</span>
        </div>
        <div className="chart-body">
          <TimelineAtlasGraph />
        </div>
      </div>

      <section className="section">
        <SectionHead kicker="Accessible text alternative" title="Published franchises & connected universes" sub="The same information as the graph, readable by screen readers and available without motion." />
        <div className="card-grid-2" style={{ alignItems: 'start' }}>
          {published.map((franchise) => {
            const universes = activeCatalog.universes.filter((universe) => universe.franchiseId === franchise.id);
            const orders = activeIndex.ordersByFranchise.get(franchise.id) ?? [];
            return (
              <div key={franchise.id} className="glass" style={{ padding: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 10 }}>
                  <div>
                    <div className="chip-row" style={{ marginBottom: 6 }}>
                      <span className="tag tag-accent">Published</span>
                      <span className="tag">{orders.length} orders</span>
                    </div>
                    <h3 className="display" style={{ fontSize: 30 }}>{franchise.name}</h3>
                  </div>
                  <Link to={`/franchise/${franchise.slug}`} className="btn btn-outline btn-sm">Open <ArrowRight size={13} /></Link>
                </div>
                <p className="muted" style={{ fontSize: 13, lineHeight: 1.55, marginBottom: 10 }}>{franchise.tagline}</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {universes.map((universe) => (
                    <Link key={universe.id} to={`/franchise/${franchise.slug}/multiverse?universe=${universe.id}`} className="result-row" style={{ padding: '8px 10px' }}>
                      <span className="dot" style={{ color: universe.color, width: 9, height: 9 }} />
                      <div className="result-body">
                        <h3>{universe.name}</h3>
                        <p>{universe.kind} · {getCertaintyLabel(universe.certainty)}</p>
                      </div>
                      <Globe2 size={14} style={{ color: 'var(--faint)' }} />
                    </Link>
                  ))}
                </div>
                <div className="chip-row" style={{ marginTop: 12 }}>
                  <Link to={`/franchise/${franchise.slug}/explorer`} className="btn btn-primary btn-sm"><Layers size={14} /> Timeline Explorer</Link>
                  <Link to={`/franchise/${franchise.slug}/watch-orders`} className="btn btn-outline btn-sm">Watch Orders</Link>
                  <Link to={`/franchise/${franchise.slug}/multiverse`} className="btn btn-outline btn-sm">Multiverse</Link>
                </div>
              </div>
            );
          })}
          <div className="glass" style={{ padding: 20 }}>
            <div className="chip-row" style={{ marginBottom: 8 }}>
              <span className="tag tag-warm">Upcoming</span>
              <span className="tag">{upcoming.length} franchise records</span>
            </div>
            <h3 className="display" style={{ fontSize: 30, marginBottom: 6 }}>Upcoming franchises</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55, marginBottom: 10 }}>
              These records exist so the atlas can show what is coming next. They have no universes, orders or timeline entries until an administrator imports and publishes data.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 420, overflowY: 'auto', paddingRight: 3 }}>
              {upcoming.map((franchise) => (
                <Link key={franchise.id} to={`/franchise/${franchise.slug}`} className="result-row" style={{ padding: '8px 10px' }}>
                  <span className="icon-badge" style={{ width: 30, height: 30, borderRadius: 9, background: `${franchise.accent}1c`, color: franchise.accent }}><Building2 size={14} /></span>
                  <div className="result-body">
                    <h3>{franchise.name}</h3>
                    <p>{franchise.tagline}</p>
                  </div>
                  <span className="tag">Upcoming</span>
                </Link>
              ))}
              {upcoming.length === 0 && <p className="muted" style={{ fontSize: 12.5 }}>No upcoming franchises are recorded.</p>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
