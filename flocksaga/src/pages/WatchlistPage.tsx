import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Bookmark, Check, Download, ExternalLink, Plus, Share2, Trash2, X } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CopyButton, EmptyState, KpiCard } from '../components/ui';
import { Poster } from '../components/Poster';
import { buildShareUrl, decodeSharePayload, encodeSharePayload } from '../lib/share';
import { emptyProfileProgress, getAllWatchlistDetails, getUserProgressForWork } from '../lib/catalog';
import type { ProfileProgress } from '../types';

interface SharedWatchlistPayload {
  kind: 'watchlist';
  items: Array<{ kind: 'work' | 'episode'; refId: string }>;
}

export function WatchlistPage({ shared = false }: { shared?: boolean }) {
  useSeo(shared ? 'Shared Watchlist' : 'My Watchlist', 'Save films, series and episodes to your FlockSaga watchlist.');
  const [searchParams] = useSearchParams();
  const { activeIndex, progress, user, toggleEpisode, toggleWorkWatched, toggleWatchlist, markEpisodes, setWorkWatched, notify, activeProfile } = useApp();
  const [filter, setFilter] = useState<'all' | 'work' | 'episode' | 'unwatched' | 'watched'>('all');

  const sharedResult = useMemo<{ payload: SharedWatchlistPayload } | { error: string } | null>(() => {
    if (!shared) return null;
    const data = searchParams.get('data');
    if (!data) return { error: 'No watchlist data was found in this link.' };
    const decoded = decodeSharePayload<SharedWatchlistPayload>(data);
    if (!decoded || decoded.kind !== 'watchlist' || !Array.isArray(decoded.items)) return { error: 'This shared watchlist link is invalid or was truncated.' };
    return { payload: decoded };
  }, [shared, searchParams]);
  const sharedPayload = sharedResult && 'payload' in sharedResult ? sharedResult.payload : null;
  const sharedError = sharedResult && 'error' in sharedResult ? sharedResult.error : null;

  const pseudoProgress: ProfileProgress = useMemo(() => {
    if (shared && sharedPayload) {
      return {
        ...emptyProfileProgress(),
        watchlist: sharedPayload.items.map((item, index) => ({
          id: `${item.kind}:${item.refId}:${index}`,
          kind: item.kind,
          refId: item.refId,
          addedAt: new Date().toISOString(),
        })),
      };
    }
    return progress;
  }, [shared, sharedPayload, progress]);

  const details = useMemo(() => getAllWatchlistDetails(pseudoProgress, activeIndex), [pseudoProgress, activeIndex]);
  const filtered = details.filter((item) => {
    if (filter === 'work') return item.entry.kind === 'work';
    if (filter === 'episode') return item.entry.kind === 'episode';
    if (filter === 'unwatched') return !item.watched;
    if (filter === 'watched') return item.watched;
    return true;
  });

  const shareUrl = buildShareUrl(
    `/watchlist/shared?data=${encodeSharePayload({
      kind: 'watchlist',
      items: progress.watchlist.map((item) => ({ kind: item.kind, refId: item.refId })),
    } satisfies SharedWatchlistPayload)}`,
  );

  const handleExport = () => {
    const lines = ['FlockSaga watchlist export', `Profile: ${activeProfile.name}`, `Exported: ${new Date().toISOString()}`, ''];
    details.forEach((item, index) => {
      lines.push(`${index + 1}. [${item.entry.kind}] ${item.title}${item.subtitle ? ` — ${item.subtitle}` : ''} (${item.watched ? 'watched' : 'not watched'})`);
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flocksaga-watchlist.txt';
    a.click();
    URL.revokeObjectURL(url);
    notify('Watchlist text export downloaded', 'success');
  };

  const handleRemove = (kind: 'work' | 'episode', refId: string) => {
    toggleWatchlist(kind, refId);
    notify('Removed from watchlist', 'info');
  };

  const handleToggleWatched = (item: (typeof details)[number]) => {
    if (item.entry.kind === 'episode') {
      toggleEpisode(item.entry.refId);
      notify(item.watched ? 'Episode marked unwatched' : 'Episode marked watched', item.watched ? 'info' : 'success');
      return;
    }
    const work = activeIndex.workById.get(item.entry.refId);
    if (!work) return;
    toggleWorkWatched(work.id);
    notify(item.watched ? `${work.title} marked unwatched` : `${work.title} marked watched`, item.watched ? 'info' : 'success');
  };

  const importShared = () => {
    if (!sharedPayload) return;
    let added = 0;
    for (const item of sharedPayload.items) {
      const exists = progress.watchlist.some((existing) => existing.kind === item.kind && existing.refId === item.refId);
      if (!exists && (activeIndex.workById.has(item.refId) || activeIndex.episodeById.has(item.refId))) {
        toggleWatchlist(item.kind, item.refId);
        added += 1;
      }
    }
    notify(added > 0 ? `Imported ${added} item${added === 1 ? '' : 's'} into My Watchlist` : 'Everything in this list is already in My Watchlist', added > 0 ? 'success' : 'info');
  };

  if (shared && sharedError) {
    return (
      <div className="page page-narrow">
        <div className="glass">
          <EmptyState icon={Share2} title="Shared watchlist unavailable" action={<Link to="/watchlist" className="btn btn-primary btn-sm">Open My Watchlist</Link>}>
            {sharedError}
          </EmptyState>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: shared ? 'Shared Watchlist' : 'My Watchlist' }]} />
      <div className="page-hero">
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent"><Bookmark size={11} /> {shared ? 'Shared watchlist' : 'My Watchlist'}</span>
          <span className="tag">{shared ? 'From a shared link' : `Profile: ${activeProfile.name}`}</span>
        </div>
        <h1>{shared ? 'A shared watchlist' : 'Your watchlist'}</h1>
        <p className="lede">
          {shared
            ? 'This read-only list was packed into the link itself, so it works without an account. Import it into your local profile to keep it alongside your own progress.'
            : 'Saved films, series and individual episodes. Mark items watched directly here or open their detail pages. Share links encode the list in the URL; no server is required.'}
        </p>
        <div className="page-hero-actions">
          {shared ? (
            <>
              <button type="button" className="btn btn-primary" onClick={importShared}><Plus size={15} /> Import into My Watchlist</button>
              <CopyButton text={window.location.href} label="Copy this shared link" className="btn btn-outline btn-sm" />
              <Link to="/watchlist" className="btn btn-ghost btn-sm">My Watchlist</Link>
            </>
          ) : (
            <>
              <CopyButton text={shareUrl} label="Copy share link" className="btn btn-primary btn-sm" />
              <button type="button" className="btn btn-outline btn-sm" onClick={handleExport} disabled={details.length === 0}><Download size={14} /> Export list</button>
              <Link to="/progress" className="btn btn-ghost btn-sm">My Progress <ArrowRight size={14} /></Link>
            </>
          )}
        </div>
      </div>

      <div className="card-grid-4" style={{ marginTop: 14 }}>
        <KpiCard label="Saved items" value={details.length} note="episodes and whole titles" icon={Bookmark} accent="#28d58a" />
        <KpiCard label="Watched" value={details.filter((item) => item.watched).length} note="completed saved items" icon={Check} accent="#6ea8ff" />
        <KpiCard label="Unwatched" value={details.filter((item) => !item.watched).length} note="waiting in your list" icon={ExternalLink} accent="#ffb454" />
        <KpiCard label="Episodes saved" value={details.filter((item) => item.entry.kind === 'episode').length} note="individual episode entries" icon={Bookmark} accent="#b388ff" />
      </div>

      <div className="explorer-toolbar" style={{ marginTop: 14 }}>
        <div className="toolbar-group" role="group" aria-label="Filter watchlist">
          {(['all', 'unwatched', 'watched', 'episode', 'work'] as const).map((key) => (
            <button key={key} type="button" className={`chip ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)} aria-pressed={filter === key}>
              {key === 'all' ? `All · ${details.length}` : key === 'unwatched' ? `Unwatched · ${details.filter((i) => !i.watched).length}` : key === 'watched' ? `Watched · ${details.filter((i) => i.watched).length}` : key === 'episode' ? `Episodes · ${details.filter((i) => i.entry.kind === 'episode').length}` : `Titles · ${details.filter((i) => i.entry.kind === 'work').length}`}
            </button>
          ))}
        </div>
        {!shared && details.length > 0 && (
          <div className="toolbar-group" style={{ marginLeft: 'auto' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm('Remove every item from this profile’s watchlist? Progress is not changed.')) {
                  progress.watchlist.forEach((item) => toggleWatchlist(item.kind, item.refId));
                  notify('Watchlist cleared', 'info');
                }
              }}
            >
              <Trash2 size={14} /> Clear watchlist
            </button>
          </div>
        )}
      </div>

      <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {filtered.length === 0 ? (
          <div className="glass">
            <EmptyState
              icon={Bookmark}
              title={details.length === 0 ? (shared ? 'This shared watchlist is empty' : 'Your watchlist is empty') : 'Nothing matches this filter'}
              action={!shared && details.length === 0 ? <Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises <ArrowRight size={14} /></Link> : undefined}
            >
              {details.length === 0
                ? 'Add a series, film, comic or episode from its detail page, the timeline drawer, or the Order List. The bookmark button appears throughout FlockSaga.'
                : 'Choose another filter to see the rest of your saved items.'}
            </EmptyState>
          </div>
        ) : (
          filtered.map((item) => {
            const work = item.entry.kind === 'work' ? activeIndex.workById.get(item.entry.refId) : undefined;
            const poster = work ?? activeIndex.workById.get(activeIndex.episodeById.get(item.entry.refId)?.workId ?? '');
            return (
              <div key={item.entry.id} className="result-row" style={{ alignItems: 'center' }}>
                {poster ? (
                  <Link to={item.route} className="result-thumb" aria-label={`Open ${item.title}`}>
                    <Poster work={poster} showBadge={false} />
                  </Link>
                ) : (
                  <span className="icon-badge"><Bookmark size={16} /></span>
                )}
                <div className="result-body">
                  <h3 className={item.watched ? 'clamp-1' : 'clamp-1'} style={{ color: item.watched ? 'var(--muted)' : undefined }}>{item.title}</h3>
                  <p className="clamp-1">{item.subtitle}{item.watched ? ' · Watched' : ''}</p>
                </div>
                <div className="chip-row" style={{ flex: 'none' }}>
                  {!shared && (
                    <button type="button" className={`btn btn-sm ${item.watched ? 'btn-outline' : 'btn-primary'}`} onClick={() => handleToggleWatched(item)} aria-pressed={item.watched}>
                      {item.watched ? <Check size={14} /> : null}
                      {item.watched ? 'Watched' : 'Mark watched'}
                    </button>
                  )}
                  <Link to={item.route} className="btn btn-icon btn-sm btn-ghost" aria-label={`Open ${item.title}`}>
                    <ExternalLink size={15} />
                  </Link>
                  {!shared && (
                    <button type="button" className="btn btn-icon btn-sm btn-ghost" onClick={() => handleRemove(item.entry.kind, item.entry.refId)} aria-label={`Remove ${item.title} from watchlist`}>
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

