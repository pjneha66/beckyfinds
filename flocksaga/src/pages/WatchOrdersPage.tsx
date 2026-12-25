import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, Info, Search } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CertaintyTag, EmptyState, SourceRefLine } from '../components/ui';
import { OrderList } from '../components/OrderList';
import { EntryDrawer } from '../components/EntryDrawer';
import { CopyButton } from '../components/ui';
import type { OrderEntry } from '../types';
import {
  entryMatchesFilters,
  getDefaultOrder,
  getEnabledModes,
  getModeOrder,
} from '../lib/catalog';
import { buildShareUrl } from '../lib/share';

export function WatchOrdersPage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeIndex, activeCatalog, previewDraft, user, updatePreferences, notify } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible ? franchise : undefined;
  useSeo(usable ? `${usable.name} Watch Orders` : 'Watch Orders', usable ? `Compare ${usable.name} viewing orders: curated, complete multiverse, episodic, release and crossover orders.` : undefined);

  const modes = usable ? getEnabledModes(usable, activeIndex) : [];
  const orders = modes.map((mode) => ({ mode, order: mode.orderId ? activeIndex.orderById.get(mode.orderId) : undefined })).filter((item): item is { mode: (typeof modes)[number]; order: NonNullable<typeof item.order> } => Boolean(item.order));
  const level = user.preferences.viewingLevel;
  const defaultOrder = usable ? getDefaultOrder(usable, activeIndex, 'beginner') : undefined;
  const requestedOrderId = searchParams.get('order');
  const activePair = orders.find((item) => item.order.id === requestedOrderId) ?? orders.find((item) => item.order.id === defaultOrder?.id) ?? orders[0];
  const [selectedEntry, setSelectedEntry] = useState<OrderEntry | null>(null);
  const [query, setQuery] = useState('');

  const filteredEntries = useMemo(() => {
    if (!activePair) return [];
    return activePair.order.entries.filter((entry) => entryMatchesFilters(entry, { query }, activeIndex));
  }, [activePair, query, activeIndex]);

  if (!usable || !activePair) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={ExternalLink} title="No watch orders available" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            {usable ? 'This franchise does not have any enabled viewing order yet.' : 'This franchise is not published yet. Preview drafts from the Admin Dashboard.'}
          </EmptyState>
        </div>
      </div>
    );
  }

  const { mode, order } = activePair;
  const shareUrl = buildShareUrl(`/franchise/${usable.slug}/watch-orders?order=${order.id}`);
  const watchable = order.entries.filter((entry) => entry.entryKind !== 'note').length;
  const sourceRefs = order.sourceSheet ? [{ sourceId: usable.sourceIds[0] ?? 'src-team-flocks-arrowverse', sheet: order.sourceSheet }] : [];

  const handleLevel = (nextLevel: 'beginner' | 'complete') => {
    updatePreferences({ viewingLevel: nextLevel });
    if (nextLevel === 'beginner' && defaultOrder) {
      const next = new URLSearchParams(searchParams);
      next.set('order', defaultOrder.id);
      setSearchParams(next, { replace: true });
      notify('Switched to beginner path — curated Watch Order Only', 'info');
    } else if (nextLevel === 'complete') {
      const completeOrder = orders.find((item) => item.mode.key === 'complete-multiverse') ?? orders.find((item) => item.mode.level === 'complete');
      if (completeOrder) {
        const next = new URLSearchParams(searchParams);
        next.set('order', completeOrder.order.id);
        setSearchParams(next, { replace: true });
      }
      notify('Switched to complete path — all viewing orders unlocked', 'info');
    }
  };

  const selectOrder = (orderId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('order', orderId);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: usable.name, to: `/franchise/${usable.slug}` }, { label: 'Watch Orders' }]} />
      <div className="page-hero">
        <span className="kicker">Watch orders · kept separate</span>
        <h1>{usable.name} watch orders</h1>
        <p className="lede">
          Each order below is a separate, source-attributed way to watch. The curated Watch Order Only sheet, the Complete Multiverse Order, the episode-level release sheet and derived orders are never merged.
        </p>
        <div className="page-hero-actions">
          <div className="chip-row" role="group" aria-label="Viewing path">
            <button type="button" className={`chip ${level === 'beginner' ? 'active' : ''}`} onClick={() => handleLevel('beginner')} aria-pressed={level === 'beginner'}>
              Beginner path
            </button>
            <button type="button" className={`chip ${level === 'complete' ? 'active' : ''}`} onClick={() => handleLevel('complete')} aria-pressed={level === 'complete'}>
              Complete path
            </button>
          </div>
          <Link to={`/franchise/${usable.slug}/explorer?mode=${mode.key}`} className="btn btn-primary btn-sm">
            Open in Interactive Explorer <ArrowRight size={14} />
          </Link>
          <CopyButton text={shareUrl} label="Copy share link" className="btn btn-outline btn-sm" />
        </div>
      </div>

      <div className="mobile-only mobile-order-picker" style={{ marginTop: 14 }}>
        <label className="field-label" htmlFor="mobile-order-select">Viewing order</label>
        <select id="mobile-order-select" className="field" value={order.id} onChange={(event) => selectOrder(event.target.value)}>
          {orders.map(({ mode: itemMode, order: itemOrder }) => (
            <option key={itemOrder.id} value={itemOrder.id}>{itemMode.label} · {itemOrder.entries.length} entries</option>
          ))}
        </select>
      </div>

      <div className="order-options-list hide-mobile" style={{ marginTop: 14, display: 'grid', gap: 6 }}>
        {orders.map(({ mode: itemMode, order: itemOrder }) => {
          const active = itemOrder.id === order.id;
          return (
            <button
              key={itemOrder.id}
              type="button"
              className={`result-row order-option ${active ? 'current' : ''}`}
              style={{ textAlign: 'left', borderColor: active ? 'color-mix(in srgb, var(--accent) 55%, transparent)' : undefined, background: active ? 'var(--accent-soft)' : undefined }}
              onClick={() => selectOrder(itemOrder.id)}
              aria-pressed={active}
            >
              <span className="icon-badge" style={{ width: 36, height: 36, borderRadius: 11 }}>
                <ExternalLink size={16} />
              </span>
              <div className="result-body">
                <h3>{itemMode.label}</h3>
                <p>{itemOrder.entries.length} entries · {itemMode.level} path · {itemOrder.orderKind} order {itemMode.sourceSheet ? `· sheet “${itemMode.sourceSheet}”` : ''}</p>
              </div>
              <div className="chip-row order-option-tags">
                <CertaintyTag certainty={itemOrder.certainty} short />
                {active && <span className="tag tag-accent">Viewing</span>}
              </div>
            </button>
          );
        })}
      </div>

      <div className="chart-shell" style={{ marginTop: 16 }}>
        <div className="chart-header">
          <div>
            <h2>{order.name}</h2>
            <p>{order.description}</p>
          </div>
          <div className="chip-row">
            <span className="tag tag-accent">{order.entries.length} entries</span>
            <span className="tag">{watchable} watchable</span>
            <CertaintyTag certainty={order.certainty} short />
          </div>
        </div>
        <div className="chart-body">
          {(order.note || mode.note || sourceRefs.length > 0) && (
            <div className="inset" style={{ padding: '11px 13px', marginBottom: 12, fontSize: 12.5, color: 'var(--muted)', display: 'flex', gap: 9, alignItems: 'flex-start' }}>
              <Info size={16} style={{ color: 'var(--accent)', flex: 'none', marginTop: 2 }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {order.note && <span>{order.note}</span>}
                {mode.note && <span>{mode.note}</span>}
                {sourceRefs.length > 0 && <SourceRefLine refs={sourceRefs} index={activeIndex} />}
              </div>
            </div>
          )}

          <div className="matrix-toolbar" style={{ marginBottom: 10 }}>
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 420 }}>
              <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--faint)' }} aria-hidden="true" />
              <input className="field" style={{ paddingLeft: 32, minHeight: 38 }} placeholder="Filter this order…" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Filter entries in this watch order" />
            </div>
            <div className="chip-row watch-orders-progress">
              <span className="tag hide-mobile">{activeIndex.catalog.episodes.length ? `${Math.round((Object.keys(user.progress[user.activeProfileId]?.watchedEpisodes ?? {}).length / Math.max(1, activeIndex.catalog.episodes.length)) * 100)}% of canonical episodes watched globally` : 'No episode progress yet'}</span>
              <Link to="/progress" className="btn-link" style={{ fontSize: 12 }}>Open My Progress</Link>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="chart-empty">No entries match “{query}”. Clear the filter to see the full order.</div>
          ) : (
            <OrderList order={order} entries={filteredEntries} selectedEntryId={selectedEntry?.id} onSelect={setSelectedEntry} maxHeight={680} />
          )}
        </div>
      </div>

      <EntryDrawer entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}
