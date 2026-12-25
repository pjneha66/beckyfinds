import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Film,
  Info,
  Layers,
  ListOrdered,
  Minus,
  Play,
  Share2,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Poster } from '../components/Poster';
import { Breadcrumbs, CanonTag, CertaintyTag, CopyButton, EmptyState, KindTag, SourceRefLine } from '../components/ui';
import { buildShareUrl } from '../lib/share';
import {
  formatEntryTitle,
  formatYearRange,
  getCertaintyLabel,
  getDefaultOrder,
  getUserProgressForWork,
  getWorkUniverseId,
} from '../lib/catalog';

export function WorkPage() {
  const { slug, id } = useParams();
  const { activeIndex, previewDraft, progress, toggleWorkWatched, toggleWatchlist, isInWatchlist, notify, user } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const work = id ? activeIndex.workById.get(id) : undefined;
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible && work && work.franchiseId === franchise.id ? franchise : undefined;
  useSeo(work ? `${work.title} (${work.kind})` : 'Title not found', work ? `${work.title} details, watch status and timeline appearances in ${franchise?.name ?? 'FlockSaga'}.` : undefined);
  const [revealTruth, setRevealTruth] = useState(false);

  if (!usable || !work) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={Film} title="Title not found" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This title is not in the active catalog.
          </EmptyState>
        </div>
      </div>
    );
  }

  const wp = getUserProgressForWork(work.id, progress, activeIndex);
  const universe = activeIndex.universeById.get(work.universeId);
  const continuity = work.continuityId ? activeIndex.continuityById.get(work.continuityId) : undefined;
  const inWatchlist = isInWatchlist('work', work.id);
  const orders = activeIndex.ordersByFranchise.get(usable.id) ?? [];
  const appearances = orders
    .map((order) => ({ order, entries: order.entries.filter((entry) => entry.workId === work.id) }))
    .filter((item) => item.entries.length > 0);
  const defaultOrder = getDefaultOrder(usable, activeIndex, 'beginner');
  const recommendedEntry = defaultOrder?.entries.find((entry) => entry.workId === work.id);
  const related = (activeIndex.worksByFranchise.get(usable.id) ?? []).filter((item) => item.universeId === work.universeId && item.id !== work.id).slice(0, 8);
  const shareUrl = buildShareUrl(`/franchise/${usable.slug}/movie/${work.id}`);
  const posterRoute = work.kind === 'series' ? `/franchise/${usable.slug}/series/${work.id}` : `/franchise/${usable.slug}/movie/${work.id}`;
  const needsComicIssues = work.kind === 'comic';

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Franchises', to: '/franchises' }, { label: usable.name, to: `/franchise/${usable.slug}` }, { label: work.title }]} />

      <div className="detail-hero" style={{ marginTop: 8 }}>
        <div className="detail-poster">
          <Poster work={work} eager />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            <button
              type="button"
              className={`btn ${wp.complete ? 'btn-outline' : 'btn-primary'}`}
              onClick={() => {
                toggleWorkWatched(work.id);
                notify(wp.complete ? `${work.title} marked unwatched` : `${work.title} marked watched`, wp.complete ? 'info' : 'success');
              }}
            >
              {wp.complete ? <Minus size={15} /> : <Check size={15} />}
              {wp.complete ? 'Mark unwatched' : work.kind === 'series' ? (wp.total > 1 ? `Mark all ${wp.total} episodes watched` : 'Mark watched') : 'Mark watched'}
            </button>
            <button
              type="button"
              className={`btn ${inWatchlist ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                toggleWatchlist('work', work.id);
                notify(inWatchlist ? `Removed ${work.title} from watchlist` : `Added ${work.title} to watchlist`, inWatchlist ? 'info' : 'success');
              }}
            >
              {inWatchlist ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
              {inWatchlist ? 'In watchlist' : 'Add to watchlist'}
            </button>
            <CopyButton text={shareUrl} label="Copy link" className="btn btn-ghost btn-sm" />
          </div>
        </div>

        <div style={{ minWidth: 0 }}>
          <div className="chip-row" style={{ marginBottom: 10 }}>
            <KindTag kind={work.kind} />
            <CanonTag status={work.canonStatus} />
            <CertaintyTag certainty={work.certainty} />
            {work.isLegacy && <span className="tag tag-purple">Legacy production</span>}
            {work.episodeData === 'partial' && <span className="tag tag-warm">Source flags present</span>}
          </div>
          <h1 className="display-tight" style={{ fontSize: 'clamp(40px, 5.5vw, 76px)', margin: 0 }}>{work.title}</h1>
          <p className="muted" style={{ fontSize: 15, marginTop: 10, lineHeight: 1.6, maxWidth: '72ch' }}>
            {work.notes ?? `${work.title} is indexed in the ${universe?.name ?? 'unknown'} universe. ChronoFlock keeps its metadata, source rows and viewing-order appearances linked to one stable content ID.`}
          </p>

          <div className="detail-meta-grid">
            <div className="meta-cell">
              <div className="eyebrow">Universe</div>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="dot" style={{ color: universe?.color ?? 'var(--muted)' }} /> {universe?.shortName ?? universe?.name ?? 'Unspecified'}
              </strong>
            </div>
            <div className="meta-cell">
              <div className="eyebrow">Year in source</div>
              <strong>{formatYearRange(work)}</strong>
            </div>
            <div className="meta-cell">
              <div className="eyebrow">Canon classification</div>
              <strong>{work.canonStatus === 'main' ? 'Main continuity' : work.canonStatus === 'alternate' ? 'Alternate continuity' : work.canonStatus === 'adjacent' ? 'Adjacent / unconfirmed' : work.canonStatus === 'disputed' ? 'Disputed continuity' : 'Unconfirmed'}</strong>
            </div>
            <div className="meta-cell">
              <div className="eyebrow">Watch status</div>
              <strong style={{ color: wp.complete ? 'var(--success)' : 'var(--accent)' }}>{wp.complete ? 'Watched' : wp.total > 1 ? `${wp.watched}/${wp.total} episodes` : 'Not watched'}</strong>
            </div>
          </div>

          {(work.kind === 'series' || work.posterCredit) && (
            <div className="chip-row" style={{ marginTop: 14 }}>
              {work.kind === 'series' && (
                <Link to={posterRoute} className="btn btn-primary btn-sm">
                  <ExternalLink size={14} /> Open series page
                </Link>
              )}
              {recommendedEntry && defaultOrder && (
                <Link to={`/franchise/${usable.slug}/explorer?mode=${defaultOrder.modeKey}`} className="btn btn-outline btn-sm">
                  <Play size={14} /> Entry #{recommendedEntry.position} in {defaultOrder.name}
                </Link>
              )}
              <Link to={`/franchise/${usable.slug}/explorer?chart=list&mode=${defaultOrder?.modeKey ?? 'recommended'}`} className="btn btn-outline btn-sm">
                <Layers size={14} /> Open in Order List
              </Link>
            </div>
          )}

          <div className="card-grid-2" style={{ marginTop: 20, alignItems: 'start' }}>
            <div className="glass" style={{ padding: 18 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Source metadata</div>
              <div className="info-list">
                <div className="info-row"><span className="label">Work ID</span><span className="value mono">{work.id}</span></div>
                <div className="info-row"><span className="label">Kind</span><span className="value">{work.kind}</span></div>
                <div className="info-row"><span className="label">Universe</span><span className="value">{universe?.name ?? 'Unspecified'}</span></div>
                {continuity && <div className="info-row"><span className="label">Continuity branch</span><span className="value">{continuity.name} ({continuity.branchType})</span></div>}
                <div className="info-row"><span className="label">Episode dataset</span><span className="value">{work.episodeData === 'none' ? 'No episode rows in source' : work.episodeData === 'partial' ? 'Episode rows with flagged gaps/metadata' : 'Episode rows complete for indexed seasons'}</span></div>
                <div className="info-row"><span className="label">Certainty</span><span className="value">{getCertaintyLabel(work.certainty)}</span></div>
                <div className="info-row"><span className="label">Poster credit</span><span className="value" style={{ fontSize: 12 }}>{work.posterCredit ?? 'Generated typographic fallback (no poster sourced)'}</span></div>
              </div>
              {work.flags.length > 0 && (
                <div className="chip-row" style={{ marginTop: 10 }}>
                  {work.flags.map((flag) => <span key={flag} className="tag tag-warm">{flag.replaceAll('_', ' ').toLowerCase()}</span>)}
                </div>
              )}
            </div>
            <div className="glass" style={{ padding: 18 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Source rows &amp; notes</div>
              <SourceRefLine refs={work.sourceRefs.slice(0, 12)} index={activeIndex} />
              {work.sourceRefs.length > 12 && <p className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>+ {work.sourceRefs.length - 12} more source rows (see timeline entries).</p>}
              {work.titleVariants.length > 0 && (
                <>
                  <div className="eyebrow" style={{ margin: '14px 0 6px' }}>Title variations preserved</div>
                  <div className="chip-row">
                    {work.titleVariants.slice(0, 8).map((variant) => <span key={variant} className="tag">{variant}</span>)}
                  </div>
                </>
              )}
              {work.notes && (
                <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55, marginTop: 12 }}>
                  <Info size={13} style={{ display: 'inline', marginRight: 5, verticalAlign: '-2px' }} /> {work.notes}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Timeline appearances</div>
            <h2>Where this title sits in each order</h2>
            <p className="sub">The same content ID can appear in multiple orders without duplicating the title. Each order keeps its own entries and source rows.</p>
          </div>
          <Link to={`/franchise/${usable.slug}/watch-orders`} className="btn btn-outline btn-sm"><ListOrdered size={14} /> Watch Orders</Link>
        </div>
        <div className="card-grid-2" style={{ alignItems: 'start' }}>
          {appearances.length === 0 && (
            <div className="glass" style={{ padding: 20 }}>
              <p className="muted">This title is not placed in any viewing order yet. It may exist only in an episode dataset or be awaiting an administrator’s placement.</p>
            </div>
          )}
          {appearances.map(({ order, entries }) => {
            const showAll = entries.length <= 6;
            const visibleEntries = showAll ? entries : entries.slice(0, 4);
            return (
              <div key={order.id} className="glass" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 8 }}>
                  <div>
                    <h3 className="display" style={{ fontSize: 25 }}>{order.name}</h3>
                    <div className="muted" style={{ fontSize: 12 }}>{entries.length} appearance{entries.length === 1 ? '' : 's'} · {order.orderKind} order · {order.sourceSheet ?? 'no sheet'}</div>
                  </div>
                  <Link to={`/franchise/${usable.slug}/explorer?mode=${order.modeKey}`} className="btn btn-outline btn-xs">Open order</Link>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {visibleEntries.map((entry) => (
                    <Link key={entry.id} to={`/franchise/${usable.slug}/explorer?mode=${order.modeKey}&chart=list`} className="result-row" style={{ padding: '8px 10px' }}>
                      <span className="mono faint" style={{ minWidth: 38, textAlign: 'right', fontSize: 12 }}>#{entry.position}</span>
                      <div className="result-body">
                        <h3 className="clamp-1">{formatEntryTitle(entry, activeIndex, { hideSpoilers: false })}</h3>
                        <p>{entry.yearLabel} · row {entry.sourceRow}{entry.note ? ` · ${entry.note}` : ''}</p>
                      </div>
                      <CertaintyTag certainty={entry.certainty} short />
                    </Link>
                  ))}
                </div>
                {!showAll && (
                  <div className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>
                    + {entries.length - visibleEntries.length} more entries in this order · <Link to={`/franchise/${usable.slug}/explorer?mode=${order.modeKey}&chart=list`} className="btn-link">open the full order</Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {needsComicIssues && (
        <section className="section">
          <div className="glass" style={{ padding: 20 }}>
            <div className="kicker">Comic issues</div>
            <h2 className="display" style={{ fontSize: 30, marginTop: 4 }}>Issue ranges from the workbook</h2>
            <div className="chip-row" style={{ marginTop: 10 }}>
              {appearances.flatMap(({ entries }) => entries).filter((entry) => entry.issueStart !== undefined).map((entry) => (
                <span key={entry.id} className="tag tag-warm">Issues #{entry.issueStart}–#{entry.issueEnd ?? entry.issueStart} · {entry.episodeLabelRaw}</span>
              ))}
              {appearances.flatMap(({ entries }) => entries).every((entry) => entry.issueStart === undefined) && <span className="muted">No issue range parsed in the source rows.</span>}
            </div>
            <p className="faint" style={{ fontSize: 12, marginTop: 10 }}>Comics are tracked as single standalone works; individual issues are not expanded into separate episode records because the workbook supplies only ranges.</p>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <div className="kicker">Same universe</div>
              <h2>More from {universe?.shortName ?? universe?.name}</h2>
            </div>
          </div>
          <div className="card-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
            {related.map((item) => (
              <Link key={item.id} to={item.kind === 'series' ? `/franchise/${usable.slug}/series/${item.id}` : `/franchise/${usable.slug}/movie/${item.id}`} className="media-card">
                <Poster work={item} showBadge={false} />
                <div>
                  <h3>{item.title}</h3>
                  <p>{formatYearRange(item)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
