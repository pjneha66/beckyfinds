import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  Check,
  Crosshair,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Layers,
  Minus,
  Tv,
} from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CanonTag, CertaintyTag, CopyButton, EmptyState, SourceRefLine } from '../components/ui';
import { buildShareUrl } from '../lib/share';
import {
  formatAirDate,
  formatEpisodeCode,
  getEpisodeUniverseId,
  getEventsForEpisode,
  getWorkUniverseId,
  pad2,
} from '../lib/catalog';

export function EpisodePage() {
  const { slug, id, season: seasonParam, episode: episodeParam } = useParams();
  const { activeIndex, previewDraft, progress, toggleEpisode, toggleWatchlist, isInWatchlist, notify, user } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  const work = id ? activeIndex.workById.get(id) : undefined;
  const seasonNumber = Number(seasonParam);
  const episodeNumber = Number(episodeParam);
  const visible = franchise ? franchise.status === 'published' || (previewDraft && franchise.status !== 'upcoming') : false;
  const usable = franchise && visible && work && work.franchiseId === franchise.id ? franchise : undefined;
  const episode = activeIndex.episodeById.get(`${id}-s${pad2(seasonNumber)}e${pad2(episodeNumber)}`);
  useSeo(work && Number.isFinite(seasonNumber) && Number.isFinite(episodeNumber) ? `${work.title} ${formatEpisodeCode(seasonNumber, episodeNumber)}` : 'Episode not found', episode?.title ? `${work?.title} ${formatEpisodeCode(seasonNumber, episodeNumber)} — ${episode.title}` : undefined);
  const [revealed, setRevealed] = useState(false);

  if (!usable || !work) {
    return (
      <div className="page">
        <div className="glass">
          <EmptyState icon={Tv} title="Episode not found" action={<Link to="/franchises" className="btn btn-primary btn-sm">Browse franchises</Link>}>
            This series is not in the active catalog.
          </EmptyState>
        </div>
      </div>
    );
  }

  if (!episode) {
    return (
      <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: usable.name, to: `/franchise/${usable.slug}` }, { label: work.title, to: `/franchise/${usable.slug}/series/${work.id}` }, { label: `Season ${seasonParam}`, to: `/franchise/${usable.slug}/series/${work.id}/season/${seasonParam}` }, { label: formatEpisodeCode(seasonNumber, episodeNumber) }]} />
        <div className="glass">
          <EmptyState
            icon={Info}
            title="No source row for this episode"
            action={<Link to={`/franchise/${usable.slug}/series/${work.id}/season/${seasonParam}`} className="btn btn-primary btn-sm">Back to Season {seasonParam}</Link>}
          >
            The workbook has no episode row for {work.title} {formatEpisodeCode(seasonNumber, episodeNumber)}. It may be a gap in the source sequence — no placeholder episode was created. Check the season page for flagged gaps.
          </EmptyState>
        </div>
      </div>
    );
  }

  const seasonEpisodes = (activeIndex.episodesByWork.get(work.id) ?? []).filter((item) => item.seasonNumber === episode.seasonNumber);
  const currentIndex = seasonEpisodes.findIndex((item) => item.id === episode.id);
  const prevEpisode = currentIndex > 0 ? seasonEpisodes[currentIndex - 1] : undefined;
  const nextEpisode = currentIndex >= 0 && currentIndex < seasonEpisodes.length - 1 ? seasonEpisodes[currentIndex + 1] : undefined;
  const watched = Boolean(progress.watchedEpisodes[episode.id]);
  const hiding = user.preferences.hideSpoilers;
  const titleHidden = hiding && !watched && Boolean(episode.title) && !revealed;
  const positions = activeIndex.universePositionsByEpisode.get(episode.id) ?? [];
  const events = getEventsForEpisode(episode.id, activeIndex);
  const universeId = getWorkUniverseId(work, episode.seasonNumber, activeIndex) || getEpisodeUniverseId(episode, activeIndex);
  const universe = universeId ? activeIndex.universeById.get(universeId) : undefined;
  const inWatchlist = isInWatchlist('episode', episode.id);
  const anomalies = activeIndex.catalog.anomalies.filter((anomaly) => anomaly.episodeId === episode.id);
  const episodeRoute = (ep: { seasonNumber: number; episodeNumber: number }) => `/franchise/${usable.slug}/series/${work.id}/season/${ep.seasonNumber}/episode/${ep.episodeNumber}`;
  const shareUrl = buildShareUrl(`/franchise/${usable.slug}/series/${work.id}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`);
  const preferred = positions.find((position) => position.modeKey === 'recommended') ?? positions.find((position) => position.modeKey === 'complete-multiverse') ?? positions[0];

  return (
    <div className="page franchise-scope" style={{ ['--franchise-accent' as string]: usable.accent, ['--franchise-accent-2' as string]: usable.accent2 }}>
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Franchises', to: '/franchises' },
          { label: usable.name, to: `/franchise/${usable.slug}` },
          { label: work.title, to: `/franchise/${usable.slug}/series/${work.id}` },
          { label: `Season ${episode.seasonNumber}`, to: `/franchise/${usable.slug}/series/${work.id}/season/${episode.seasonNumber}` },
          { label: formatEpisodeCode(episode.seasonNumber, episode.episodeNumber) },
        ]}
      />

      <div className="page-hero" style={{ padding: '26px 28px' }}>
        <div className="chip-row" style={{ marginBottom: 8 }}>
          <span className="tag tag-accent">Episode details</span>
          <span className="tag mono">{formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}</span>
          {episode.rawCode !== formatEpisodeCode(episode.seasonNumber, episode.episodeNumber) && <span className="tag tag-warm">Raw code: {episode.rawCode}</span>}
          <CanonTag status={work.canonStatus} />
          {universe && (
            <span className="tag" style={{ color: universe.color, borderColor: `${universe.color}55` }}>
              <span className="dot" style={{ color: universe.color }} /> {universe.shortName}
            </span>
          )}
        </div>
        <h1 style={{ fontSize: 'clamp(36px, 5vw, 66px)' }}>
          {episode.title ? (
            <span className={titleHidden ? 'spoiler-hidden' : ''}>{episode.title}</span>
          ) : (
            <span style={{ color: 'var(--muted)' }}>Episode title not in source</span>
          )}
        </h1>
        <p className="lede">
          {work.title} · Season {episode.seasonNumber} · Episode {episode.episodeNumber} · {episode.airDate ? formatAirDate(episode.airDate) : 'Original air date not in source'}.
        </p>
        <div className="page-hero-actions">
          <button
            type="button"
            className={`btn ${watched ? 'btn-outline' : 'btn-primary'}`}
            onClick={() => {
              toggleEpisode(episode.id);
              notify(watched ? `${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} marked unwatched` : `${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} marked watched`, watched ? 'info' : 'success');
            }}
          >
            {watched ? <Minus size={15} /> : <Check size={15} />}
            {watched ? 'Mark unwatched' : 'Mark watched'}
          </button>
          <button
            type="button"
            className={`btn ${inWatchlist ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              toggleWatchlist('episode', episode.id);
              notify(inWatchlist ? 'Removed episode from watchlist' : 'Added episode to watchlist', inWatchlist ? 'info' : 'success');
            }}
          >
            {inWatchlist ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
            {inWatchlist ? 'In watchlist' : 'Add to watchlist'}
          </button>
          {titleHidden && (
            <button type="button" className="btn btn-outline" onClick={() => setRevealed(true)}>
              <Eye size={15} /> Reveal title (spoiler guard)
            </button>
          )}
          {hiding && watched && episode.title && (
            <span className="tag tag-warm"><EyeOff size={11} /> Spoiler guard active</span>
          )}
          <CopyButton text={shareUrl} label="Copy link" className="btn btn-ghost btn-sm" />
        </div>
      </div>

      <div className="card-grid-2" style={{ marginTop: 16, alignItems: 'start' }}>
        <div className="glass" style={{ padding: 20 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Episode metadata</div>
          <div className="info-list">
            <div className="info-row"><span className="label">Series</span><span className="value"><Link to={`/franchise/${usable.slug}/series/${work.id}`} className="btn-link">{work.title}</Link></span></div>
            <div className="info-row"><span className="label">Season / episode</span><span className="value">{episode.seasonNumber} / {episode.episodeNumber}</span></div>
            <div className="info-row"><span className="label">Original air date</span><span className="value">{episode.airDate ? formatAirDate(episode.airDate) : <span style={{ color: 'var(--warning)' }}>Not in source</span>}</span></div>
            <div className="info-row"><span className="label">Source sheet number</span><span className="value mono">{episode.sheetNumber ?? '—'}</span></div>
            <div className="info-row"><span className="label">Episode ID</span><span className="value mono">{episode.id}</span></div>
            <div className="info-row"><span className="label">Universe</span><span className="value">{universe?.name ?? 'Unspecified'}</span></div>
            <div className="info-row"><span className="label">Certainty</span><span className="value">Release order data · <CertaintyTag certainty="release" short /></span></div>
            <div className="info-row"><span className="label">Source rows</span><span className="value">{episode.sourceRows.map((row) => <span key={row} className="tag" style={{ marginLeft: 4 }}>row {row}</span>)}</span></div>
          </div>
          {episode.alternateTitles.length > 0 && (
            <>
              <div className="eyebrow" style={{ margin: '12px 0 6px' }}>Alternate title spellings in source</div>
              <div className="chip-row">
                {episode.alternateTitles.map((title) => <span key={title} className="tag tag-warm">{title}</span>)}
                <span className="faint" style={{ fontSize: 11.5 }}>Duplicate spreadsheet rows are preserved in Episodic Order but point to this single episode record.</span>
              </div>
            </>
          )}
          {episode.flags.length > 0 && (
            <>
              <div className="eyebrow" style={{ margin: '12px 0 6px' }}>Data flags</div>
              <div className="chip-row">
                {episode.flags.map((flag) => <span key={flag} className="tag tag-warm">{flag.replaceAll('_', ' ').toLowerCase()}</span>)}
              </div>
            </>
          )}
          {anomalies.length > 0 && (
            <ul style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
              {anomalies.map((anomaly) => (
                <li key={anomaly.id}>• {anomaly.message} {anomaly.detail}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="glass" style={{ padding: 20 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Timeline position</div>
          {positions.length === 0 ? (
            <div className="inset" style={{ padding: '12px 14px', fontSize: 13, color: 'var(--muted)', lineHeight: 1.55 }}>
              This episode is present in the Episodic Release Order dataset but not in any Arrowverse order sheet. It is not placed in the curated watch order. Nothing was invented to force a placement.
            </div>
          ) : (
            <>
              {preferred && (
                <div className="inset" style={{ padding: '12px 14px', marginBottom: 10 }}>
                  <div className="eyebrow" style={{ marginBottom: 3 }}>Primary position</div>
                  <strong style={{ fontSize: 14 }}>{preferred.orderName} · entry #{preferred.position}</strong>
                  <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{preferred.yearLabel} · <CertaintyTag certainty={preferred.certainty} short /></div>
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {positions.map((position, index) => (
                  <div key={`${position.orderId}-${position.entryId}-${index}`} className="result-row" style={{ padding: '9px 11px' }}>
                    <span className="icon-badge" style={{ width: 30, height: 30, borderRadius: 9 }}><CalendarClock size={14} /></span>
                    <div className="result-body">
                      <h3>{position.orderName} · #{position.position}</h3>
                      <p>{position.yearLabel} · entry {position.entryId}</p>
                    </div>
                    <Link to={`/franchise/${usable.slug}/explorer?mode=${position.modeKey}&chart=chronoriver`} className="btn btn-outline btn-xs">Open <ArrowRight size={12} /></Link>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="eyebrow" style={{ margin: '16px 0 8px' }}>Crossover connections</div>
          {events.length === 0 ? (
            <p className="muted" style={{ fontSize: 13 }}>No crossover event includes this episode in the indexed data.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {events.map(({ event, itemIndex }) => {
                const item = event.items[itemIndex];
                return (
                  <div key={event.id} className="inset" style={{ padding: '10px 12px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, alignItems: 'center', marginBottom: 5 }}>
                      <Crosshair size={14} style={{ color: 'var(--accent-2)' }} />
                      <strong style={{ fontSize: 13.5 }}>{event.name}</strong>
                      <span className="tag tag-warm">{event.eraLabel}</span>
                      <span className={`tag ${item?.certainty === 'explicit' ? 'tag-accent' : 'tag-purple'}`}>{item?.certainty === 'explicit' ? 'Explicit in workbook' : 'Derived from split'}</span>
                    </div>
                    <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>{event.spoilerFreeDescription}</p>
                    <Link to={`/franchise/${usable.slug}/crossovers?event=${event.id}`} className="btn btn-outline btn-xs" style={{ marginTop: 8 }}>
                      Open event in EventChain <ArrowRight size={12} />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="glass-soft" style={{ padding: 14, marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="chip-row">
          {prevEpisode ? (
            <Link to={episodeRoute(prevEpisode)} className="btn btn-outline btn-sm"><ArrowLeft size={14} /> {formatEpisodeCode(prevEpisode.seasonNumber, prevEpisode.episodeNumber)}</Link>
          ) : (
            <span className="btn btn-outline btn-sm" aria-disabled="true" style={{ opacity: 0.45 }}><ArrowLeft size={14} /> Previous</span>
          )}
          {nextEpisode ? (
            <Link to={episodeRoute(nextEpisode)} className="btn btn-outline btn-sm">{formatEpisodeCode(nextEpisode.seasonNumber, nextEpisode.episodeNumber)} <ArrowRight size={14} /></Link>
          ) : (
            <span className="btn btn-outline btn-sm" aria-disabled="true" style={{ opacity: 0.45 }}>Next <ArrowRight size={14} /></span>
          )}
        </div>
        <div className="chip-row">
          <Link to={`/franchise/${usable.slug}/series/${work.id}/season/${episode.seasonNumber}`} className="btn btn-ghost btn-sm"><Layers size={14} /> Season {episode.seasonNumber}</Link>
          <Link to={`/franchise/${usable.slug}/explorer?chart=seasonmatrix`} className="btn btn-ghost btn-sm"><ExternalLink size={14} /> Open SeasonMatrix</Link>
        </div>
      </div>
    </div>
  );
}
