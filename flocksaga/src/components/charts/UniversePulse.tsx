import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock3,
  Download,
  Film,
  Globe2,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Tv,
} from 'lucide-react';
import { useApp } from '../../state/AppStore';
import {
  computeProgress,
  formatEntryTitle,
  getDefaultOrder,
  getNextUp,
  getWorkUniverseId,
  resolveEntryEpisodes,
} from '../../lib/catalog';
import { KpiCard, ProgressBar, ProgressRing } from '../ui';

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Date.now() - then;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function UniversePulse({
  franchiseId,
  compact = false,
  onExport,
  onImport,
  onReset,
}: {
  franchiseId?: string;
  compact?: boolean;
  onExport?: () => void;
  onImport?: () => void;
  onReset?: () => void;
}) {
  const { activeIndex, progress, user, activeProfile } = useApp();
  const franchise = franchiseId
    ? activeIndex.franchiseById.get(franchiseId)
    : activeIndex.catalog.franchises.find((item) => item.status === 'published');
  const summary = computeProgress(activeIndex, progress, franchise?.id);
  const order = franchise ? getDefaultOrder(franchise, activeIndex, user.preferences.viewingLevel) ?? getDefaultOrder(franchise, activeIndex, 'beginner') : undefined;
  const nextUp = order ? getNextUp(order, activeIndex, progress) : undefined;
  const resumeEpisode = nextUp?.resumeEpisode;
  const nextEntry = nextUp?.entry;
  const nextWork = nextEntry?.workId ? activeIndex.workById.get(nextEntry.workId) : undefined;
  let continueTo: string | null = null;
  if (franchise && nextWork) {
    if (resumeEpisode) continueTo = `/franchise/${franchise.slug}/series/${nextWork.id}/season/${resumeEpisode.seasonNumber}/episode/${resumeEpisode.episodeNumber}`;
    else continueTo = nextWork.kind === 'series' ? `/franchise/${franchise.slug}/series/${nextWork.id}` : `/franchise/${franchise.slug}/movie/${nextWork.id}`;
  }
  const nextTitle = nextEntry ? formatEntryTitle(nextEntry, activeIndex, { hideSpoilers: user.preferences.hideSpoilers, watchedEpisodes: progress.watchedEpisodes }) : null;
  const seasonsByWork = new Map<string, typeof summary.bySeason>();
  for (const season of summary.bySeason) {
    const list = seasonsByWork.get(season.workId) ?? [];
    list.push(season);
    seasonsByWork.set(season.workId, list);
  }
  const hasProgress = summary.watchedUnits > 0;
  const franchiseSlug = franchise?.slug;

  return (
    <div>
      <div className="glass" style={{ padding: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'center' }}>
          <ProgressRing value={summary.percent} size={148} stroke={11} label={`${summary.percent}% of indexed content watched`}>
            <div style={{ textAlign: 'center', lineHeight: 1 }}>
              <div>{summary.percent}%</div>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.12em', color: 'var(--faint)', marginTop: 5, textTransform: 'uppercase' }}>Complete</div>
            </div>
          </ProgressRing>
          <div style={{ flex: '1 1 300px', minWidth: 0 }}>
            <div className="kicker">UniversePulse · {activeProfile.name}</div>
            <h2 className="display" style={{ fontSize: 'clamp(32px, 4vw, 48px)', marginTop: 6 }}>
              {hasProgress ? 'Your chronology is taking shape.' : 'Begin your first timeline.'}
            </h2>
            <p className="muted" style={{ marginTop: 8, maxWidth: '68ch', fontSize: 13.5, lineHeight: 1.6 }}>
              {summary.watchedUnits} of {summary.totalUnits} indexed units watched across {franchise?.name ?? 'all franchises'} — {summary.watchedEpisodes} canonical episodes and {summary.watchedStandaloneWorks} standalone titles. {summary.remainingUnits} remain.
            </p>
            {nextEntry && franchise && continueTo && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 14 }}>
                <div className="inset" style={{ padding: '9px 12px', flex: '1 1 260px', minWidth: 0 }}>
                  <div className="eyebrow" style={{ marginBottom: 2 }}>{nextUp?.lastCompletedEntry ? 'Continue from your last unwatched entry' : 'Start here'}</div>
                  <div style={{ fontSize: 13, fontWeight: 800 }} className="clamp-1">
                    {nextEntry.position}. {nextTitle}
                  </div>
                </div>
                <Link to={continueTo} className="btn btn-primary">
                  <Play size={15} /> {resumeEpisode ? `Continue at S${String(resumeEpisode.seasonNumber).padStart(2, '0')}E${String(resumeEpisode.episodeNumber).padStart(2, '0')}` : nextUp?.lastCompletedEntry ? 'Continue' : 'Start'}
                </Link>
                {franchiseSlug && (
                  <Link to={`/franchise/${franchiseSlug}/watch-orders`} className="btn btn-outline">
                    Watch orders
                  </Link>
                )}
              </div>
            )}
            {!nextEntry && order && nextUp && nextUp.totalEntries > 0 && (
              <div className="inset" style={{ padding: '10px 12px', marginTop: 14, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                <CheckCircle2 size={16} style={{ color: 'var(--success)' }} /> You have completed every entry in {order.name}.
              </div>
            )}
          </div>
          {!compact && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 'none' }}>
              {onExport && (
                <button type="button" className="btn btn-outline btn-sm" onClick={onExport}>
                  <Download size={14} /> Export progress
                </button>
              )}
              {onImport && (
                <button type="button" className="btn btn-outline btn-sm" onClick={onImport}>
                  <RotateCcw size={14} /> Import progress
                </button>
              )}
              {onReset && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
                  Reset progress
                </button>
              )}
            </div>
          )}
        </div>
        {!compact && order && nextUp && (
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 11.5, color: 'var(--muted)', fontWeight: 700, marginBottom: 6 }}>
              <span>{order.name} · entry completion</span>
              <span className="tabular">{nextUp.completedEntries}/{nextUp.totalEntries} entries</span>
            </div>
            <ProgressBar value={nextUp.totalEntries ? Math.round((nextUp.completedEntries / nextUp.totalEntries) * 100) : 0} label={`${order.name} completion`} />
          </div>
        )}
      </div>

      <div className="card-grid-4" style={{ marginTop: 14 }}>
        <KpiCard label="Watched episodes" value={`${summary.watchedEpisodes}`} note={`of ${summary.totalEpisodes} canonical episodes`} icon={Tv} accent="#28d58a" />
        <KpiCard label="Completed titles" value={`${summary.completedTitles}`} note={`of ${summary.totalTitles} indexed works`} icon={CheckCircle2} accent="#6ea8ff" />
        <KpiCard label="Remaining content" value={`${summary.remainingUnits}`} note={`${summary.remainingEpisodes} episodes · ${summary.totalStandaloneWorks - summary.watchedStandaloneWorks} standalone titles`} icon={Circle} accent="#ffb454" />
        <KpiCard label="Standalone titles" value={`${summary.watchedStandaloneWorks}/${summary.totalStandaloneWorks}`} note="Films, comics and non-episodic works" icon={Film} accent="#b388ff" />
      </div>

      <div className="pulse-grid" style={{ marginTop: 14 }}>
        <div className="glass" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
            <div>
              <div className="kicker"><CalendarRange size={12} style={{ display: 'inline', marginRight: 5 }} />By era</div>
              <h3 className="display" style={{ fontSize: 26, marginTop: 3 }}>Era progress</h3>
            </div>
            {franchiseSlug && order && (
              <Link to={`/franchise/${franchiseSlug}/explorer?chart=eragrid&mode=${order.modeKey}`} className="btn-link" style={{ fontSize: 12 }}>
                Open EraGrid <ArrowRight size={13} />
              </Link>
            )}
          </div>
          <div className="pulse-bars">
            {summary.byEra.filter((era) => era.total > 0).map((era) => (
              <div key={era.eraId} className="pulse-bar-row">
                <span style={{ fontWeight: 700 }}>{era.name}</span>
                <span className="tabular faint">{era.watched}/{era.total}</span>
                <div className="pulse-track">
                  <ProgressBar value={era.percent} label={`${era.name} progress`} />
                </div>
              </div>
            ))}
            {summary.byEra.filter((era) => era.total > 0).length === 0 && <p className="muted">No era-grouped entries are available in this franchise’s curated order.</p>}
          </div>
        </div>

        <div className="glass" style={{ padding: 20 }}>
          <div className="kicker"><Globe2 size={12} style={{ display: 'inline', marginRight: 5 }} />By universe</div>
          <h3 className="display" style={{ fontSize: 26, marginTop: 3, marginBottom: 14 }}>Universe progress</h3>
          <div className="pulse-bars">
            {summary.byUniverse.map((universe) => (
              <div key={universe.universeId} className="pulse-bar-row">
                <span style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <span className="dot" style={{ color: universe.color }} /> {universe.name}
                </span>
                <span className="tabular faint">{universe.watched}/{universe.total}</span>
                <div className="pulse-track">
                  <ProgressBar value={universe.percent} label={`${universe.name} progress`} color={universe.color} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {!compact && (
        <>
          <div className="glass" style={{ padding: 20, marginTop: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
              <div>
                <div className="kicker"><Tv size={12} style={{ display: 'inline', marginRight: 5 }} />By series &amp; season</div>
                <h3 className="display" style={{ fontSize: 26, marginTop: 3 }}>Season progress</h3>
              </div>
              <span className="faint" style={{ fontSize: 11.5 }}>{summary.bySeason.filter((s) => s.complete).length} of {summary.bySeason.length} seasons complete</span>
            </div>
            {franchiseSlug ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12, maxHeight: 440, overflowY: 'auto', paddingRight: 4 }}>
                {Array.from(seasonsByWork.entries()).map(([workId, seasons]) => (
                  <div key={workId} className="inset" style={{ padding: 14 }}>
                    <Link to={`/franchise/${franchiseSlug}/series/${workId}`} style={{ fontWeight: 800, fontSize: 13.5, display: 'block', marginBottom: 8 }}>
                      {seasons[0]?.workTitle}
                    </Link>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {seasons.map((season) => (
                        <Link key={season.seasonId} to={`/franchise/${franchiseSlug}/series/${workId}/season/${season.seasonNumber}`} style={{ display: 'block' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>
                            <span>Season {season.seasonNumber}</span>
                            <span className="tabular faint">{season.watched}/{season.total}{season.complete ? ' ✓' : ''}</span>
                          </div>
                          <ProgressBar value={season.percent} label={`${season.workTitle} season ${season.seasonNumber}`} />
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Season progress appears once a published franchise is selected.</p>
            )}
          </div>

          <div className="glass" style={{ padding: 20, marginTop: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
              <div>
                <div className="kicker"><Clock3 size={12} style={{ display: 'inline', marginRight: 5 }} />Watch activity</div>
                <h3 className="display" style={{ fontSize: 26, marginTop: 3 }}>Recently watched</h3>
              </div>
              <Link to="/watchlist" className="btn-link" style={{ fontSize: 12 }}>
                <Bookmark size={13} /> Open watchlist
              </Link>
            </div>
            {summary.recentlyWatched.length === 0 ? (
              <div className="empty-state" style={{ padding: '20px 12px' }}>
                <div className="empty-icon"><Sparkles size={20} /></div>
                <h3>Nothing logged yet</h3>
                <div>Mark an episode or title as watched and it will appear here as your recent activity.</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {summary.recentlyWatched.slice(0, 10).map((event) => (
                  <div key={event.id} className="result-row" style={{ padding: '9px 12px' }}>
                    <span className="icon-badge" style={{ width: 32, height: 32, borderRadius: 9, background: event.worked ? 'color-mix(in srgb, var(--success) 14%, transparent)' : 'var(--surface-3)', color: event.worked ? 'var(--success)' : 'var(--faint)' }}>
                      {event.worked ? <CheckCircle2 size={15} /> : <RotateCcw size={15} />}
                    </span>
                    <div className="result-body">
                      <h3 className="clamp-1">{event.title}</h3>
                      <p>{event.worked ? 'Marked watched' : 'Marked unwatched'} · {timeAgo(event.at)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
