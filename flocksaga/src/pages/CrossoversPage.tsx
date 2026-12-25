import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Crosshair, ExternalLink, ShieldCheck } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, EmptyState, KpiCard, SectionHead } from '../components/ui';
import { EventChain } from '../components/charts/EventChain';
import { eventProgress } from '../lib/catalog';

export function CrossoversPage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeIndex, previewDraft, progress } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible ? franchise : undefined;
  useSeo(usable ? `${usable.name} Crossover Explorer` : 'Crossover Explorer', usable ? `Crossover viewing order and event completion for ${usable.name}.` : undefined);

  const events = useMemo(() => (usable ? activeIndex.catalog.events.filter((event) => event.franchiseId === usable.id).sort((a, b) => a.order - b.order) : []), [usable, activeIndex]);
  const focusId = searchParams.get('event') ?? undefined;
  const focused = events.find((event) => event.id === focusId || event.id === `event-${focusId}`);

  if (!usable) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={Crosshair} title="Crossover Explorer unavailable" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This franchise is not published yet. Preview drafts from the Admin Dashboard.
          </EmptyState>
        </div>
      </div>
    );
  }

  const requiredItems = events.reduce((total, event) => total + event.items.filter((item) => !item.optional).length, 0);
  const explicitItems = events.reduce((total, event) => total + event.items.filter((item) => !item.optional && item.certainty === 'explicit').length, 0);
  const derivedItems = events.reduce((total, event) => total + event.items.filter((item) => !item.optional && item.certainty === 'derived').length, 0);
  const completedEvents = events.filter((event) => eventProgress(event, progress.watchedEpisodes, progress.watchedWorks, activeIndex).complete).length;

  const setFocus = (eventId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('event', eventId);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: usable.name, to: `/franchise/${usable.slug}` }, { label: 'Crossover Explorer' }]} />

      <div className="page-hero" style={{ padding: '24px 26px' }}>
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent"><Crosshair size={11} /> Crossover Explorer · EventChain</span>
          <span className="tag">{events.length} events</span>
          <span className="tag">Spoiler-free descriptions</span>
        </div>
        <h1 style={{ fontSize: 'clamp(38px, 5vw, 66px)' }}>{usable.name} crossovers</h1>
        <p className="lede">
          Every event is built only from workbook notes and range splits. Items tagged <strong>explicit</strong> are named by a note; items tagged <strong>derived</strong> come from the point where an order splits a season. Prerequisites follow your chosen watch order.
        </p>
        <div className="page-hero-actions">
          <Link to={`/franchise/${usable.slug}/watch-orders`} className="btn btn-outline btn-sm">All watch orders <ArrowRight size={14} /></Link>
          <Link to={`/franchise/${usable.slug}/explorer?mode=crossover`} className="btn btn-primary btn-sm"><ExternalLink size={14} /> Open Crossover Order in Explorer</Link>
        </div>
      </div>

      <div className="card-grid-4" style={{ marginTop: 14 }}>
        <KpiCard label="Crossover events" value={events.length} note="Ordered by their first position in the multiverse order" icon={Crosshair} accent="#ffb454" />
        <KpiCard label="Required items" value={requiredItems} note={`${explicitItems} explicit · ${derivedItems} derived from splits`} icon={ShieldCheck} accent="#28d58a" />
        <KpiCard label="Events complete" value={`${completedEvents}/${events.length}`} note="Optional tie-ins never block completion" icon={ShieldCheck} accent="#6ea8ff" />
        <KpiCard label="Tie-ins" value={events.reduce((total, event) => total + event.items.filter((item) => item.optional).length, 0)} note="Optional comic and special entries" icon={Crosshair} accent="#b388ff" />
      </div>

      {focused && (
        <div className="glass-soft" style={{ padding: '11px 14px', marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13 }}>
            Focused event: <strong>{focused.name}</strong> ({focused.eraLabel}) — event {focused.order} of {events.length}.
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('event');
              setSearchParams(next, { replace: true });
            }}
          >
            Clear focus
          </button>
        </div>
      )}

      <section className="section" style={{ marginTop: 22 }}>
        <SectionHead
          kicker="EventChain"
          title="Crossover viewing order"
          sub="Tick individual episodes or mark a whole required event watched. Completion is shared across the Explorer, SeasonMatrix and UniversePulse."
        />
        <EventChain franchise={usable} focusEventId={focused?.id} selectedEventId={focused?.id} onSelectEvent={setFocus} />
      </section>

      <div className="glass-soft" style={{ padding: 14, marginTop: 8, fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.6 }}>
        <strong style={{ color: 'var(--text-soft)' }}>How these events were derived:</strong> explicit flags come from notes such as “Crisis on Earth-X crossover”, “Elseworlds crossover” or “(Invasion!)”. Derived items come from episodes immediately before or after the workbook’s split boundaries. Every item and event links to its source sheet rows under “Evidence &amp; classification”. No plot details are included in descriptions, and no crossover outside the workbook notes has been added.
      </div>
    </div>
  );
}
