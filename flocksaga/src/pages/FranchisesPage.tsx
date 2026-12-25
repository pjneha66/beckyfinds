import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { CertaintyTag, EmptyState, SectionHead } from '../components/ui';
import { getVisibleFranchises } from '../lib/catalog';

export function FranchisesPage() {
  useSeo('All Franchises', 'Browse published and upcoming franchises in the FlockSaga ChronoFlock atlas.');
  const { activeCatalog, activeIndex, previewDraft } = useApp();
  const [status, setStatus] = useState<'all' | 'published' | 'upcoming'>('all');
  const franchises = getVisibleFranchises(activeCatalog, previewDraft).filter((franchise) => {
    if (status === 'published') return franchise.status === 'published';
    if (status === 'upcoming') return franchise.status === 'upcoming';
    return true;
  });
  const counts = useMemo(() => {
    const all = getVisibleFranchises(activeCatalog, previewDraft);
    return {
      all: all.length,
      published: all.filter((f) => f.status === 'published').length,
      upcoming: all.filter((f) => f.status === 'upcoming').length,
    };
  }, [activeCatalog, previewDraft]);

  return (
    <div className="page">
      <div className="page-hero">
        <span className="kicker">Franchise atlas</span>
        <h1>All franchises</h1>
        <p className="lede">
          One reusable franchise engine powers every timeline. Published franchises have imported, source-attributed data; upcoming franchises appear only when explicitly marked and contain no invented timelines.
        </p>
        <div className="page-hero-actions">
          <div className="chip-row" role="group" aria-label="Filter franchises by status">
            <button type="button" className={`chip ${status === 'all' ? 'active' : ''}`} onClick={() => setStatus('all')} aria-pressed={status === 'all'}>
              All · {counts.all}
            </button>
            <button type="button" className={`chip ${status === 'published' ? 'active' : ''}`} onClick={() => setStatus('published')} aria-pressed={status === 'published'}>
              Published · {counts.published}
            </button>
            <button type="button" className={`chip ${status === 'upcoming' ? 'active' : ''}`} onClick={() => setStatus('upcoming')} aria-pressed={status === 'upcoming'}>
              Upcoming · {counts.upcoming}
            </button>
          </div>
          <Link to="/admin?tab=franchises" className="btn btn-outline btn-sm">
            <Plus size={14} /> Add a franchise in Admin
          </Link>
        </div>
      </div>

      <section className="section">
        <SectionHead
          kicker="Browse"
          title={`${franchises.length} franchise${franchises.length === 1 ? '' : 's'}`}
          sub="Published status controls visibility on the homepage and atlas. Drafts become public only after an administrator publishes them."
        />
        {franchises.length === 0 ? (
          <div className="glass">
            <EmptyState icon={Building2} title="No franchises in this view" action={<Link to="/admin?tab=franchises" className="btn btn-primary btn-sm"><Plus size={14} /> Create a franchise</Link>}>
              Create or publish a franchise from the Admin Dashboard.
            </EmptyState>
          </div>
        ) : (
          <div className="franchise-grid">
            {franchises.map((franchise) => {
              const works = activeIndex.worksByFranchise.get(franchise.id) ?? [];
              const orders = activeIndex.ordersByFranchise.get(franchise.id) ?? [];
              const universes = activeIndex.catalog.universes.filter((universe) => universe.franchiseId === franchise.id);
              const episodes = activeIndex.catalog.episodes.filter((episode) => works.some((work) => work.id === episode.workId));
              const isPublished = franchise.status === 'published';
              return (
                <Link
                  key={franchise.id}
                  to={`/franchise/${franchise.slug}`}
                  className="franchise-card"
                  style={{ ['--card-accent' as string]: franchise.accent, ['--card-tint' as string]: franchise.tint, minHeight: 250 }}
                >
                  <div className="fc-top">
                    <span className="fc-monogram">{franchise.shortName.slice(0, 4)}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      <span className={`tag ${isPublished ? 'tag-accent' : franchise.status === 'draft' ? 'tag-warm' : 'tag'}`}>
                        {isPublished ? 'Published' : franchise.status === 'draft' ? 'Draft' : franchise.status === 'unpublished' ? 'Unpublished' : 'Upcoming'}
                      </span>
                      {franchise.featured && <span className="tag tag-warm"><Sparkles size={10} /> Featured</span>}
                    </div>
                  </div>
                  <div>
                    <h3>{franchise.name}</h3>
                    <p>{franchise.tagline}</p>
                    <p style={{ marginTop: 8 }}>{franchise.description}</p>
                  </div>
                  <div className="fc-foot">
                    {isPublished ? (
                      <>
                        <span>{works.length} works · {episodes.length} episodes</span>
                        <span>{universes.length} universes · {orders.length} orders</span>
                      </>
                    ) : (
                      <>
                        <span>{franchise.eraLabel}</span>
                        <span>Data import pending</span>
                      </>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <CertaintyTag certainty={isPublished ? 'editorial' : 'unconfirmed'} short />
                    <span className="btn-link" style={{ fontSize: 12.5 }}>
                      {isPublished ? 'Open franchise' : 'View upcoming'} <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
