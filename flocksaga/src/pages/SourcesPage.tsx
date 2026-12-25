import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, CalendarClock, CheckCircle2, Database, ExternalLink, Info, Layers, PenLine, ShieldCheck, Sparkles } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CertaintyTag, SeverityTag, SourceRefLine, StatusTag } from '../components/ui';
import posters from '../data/posters.json';
import type { Source } from '../types';

const POSTER_MAP = posters as Record<string, { credit: string; source: string; url: string }>;

export function SourcesPage() {
  useSeo('Sources & Credits', 'FlockSaga ChronoFlock sources, data provenance, audit findings, coverage notes and poster artwork credits.');
  const { activeCatalog, activeIndex } = useApp();
  const audit = activeCatalog.audit;
  const sources = activeCatalog.sources;
  const anomalies = activeCatalog.anomalies;
  const openAnomalies = anomalies.filter((anomaly) => anomaly.status === 'open').length;
  const credits = Object.entries(POSTER_MAP).map(([workId, meta]) => ({ workId, meta, work: activeIndex.workById.get(workId) })).filter((item) => Boolean(item.work));

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Sources & Credits' }]} />
      <div className="page-hero">
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent"><Database size={11} /> Sources &amp; Credits</span>
          <span className="tag">Audit generated {new Date(audit.generatedAt).toLocaleDateString()}</span>
        </div>
        <h1>Sources &amp; credits</h1>
        <p className="lede">
          FlockSaga keeps every timeline row traceable to its source. This page records the Arrowverse workbook snapshot, data coverage, audit flags, accuracy levels and poster artwork credits. Nothing is silently corrected or invented.
        </p>
        <div className="page-hero-actions">
          <Link to="/admin?tab=audit" className="btn btn-primary btn-sm">Open audit queue in Admin</Link>
          <Link to="/franchises" className="btn btn-outline btn-sm">Browse franchises</Link>
        </div>
      </div>

      <section className="section" style={{ marginTop: 22 }}>
        <div className="section-head">
          <div>
            <div className="kicker">Audit snapshot</div>
            <h2>Data integrity at a glance</h2>
            <p className="sub">Counts below come from the seed build and update whenever an administrator publishes changes.</p>
          </div>
        </div>
        <div className="audit-summary-grid">
          <div className="kpi-card"><span className="kpi-label">Multiverse rows</span><span className="kpi-value">{audit.counts.multiverseRows}</span><span className="kpi-note">data rows in the sheet</span></div>
          <div className="kpi-card"><span className="kpi-label">Watch-only rows</span><span className="kpi-value">{audit.counts.watchOrderRows}</span><span className="kpi-note">kept separate from multiverse</span></div>
          <div className="kpi-card"><span className="kpi-label">Episodic rows</span><span className="kpi-value">{audit.counts.episodicRows}</span><span className="kpi-note">original order preserved</span></div>
          <div className="kpi-card"><span className="kpi-label">Canonical episodes</span><span className="kpi-value">{audit.counts.canonicalEpisodes}</span><span className="kpi-note">{audit.counts.duplicateEpisodeRows} duplicate rows linked to one record</span></div>
          <div className="kpi-card"><span className="kpi-label">Years inherited</span><span className="kpi-value">{audit.counts.yearsInferred}</span><span className="kpi-note">forward-filled from preceding populated Year cell</span></div>
          <div className="kpi-card"><span className="kpi-label">Missing airdates</span><span className="kpi-value">{audit.counts.missingAirDates}</span><span className="kpi-note">left null, not invented</span></div>
          <div className="kpi-card"><span className="kpi-label">Missing episode titles</span><span className="kpi-value">{audit.counts.missingEpisodeNames}</span><span className="kpi-note">left null, not invented</span></div>
          <div className="kpi-card"><span className="kpi-label">Open audit flags</span><span className="kpi-value">{openAnomalies}<span className="faint" style={{ fontSize: 18 }}> / {anomalies.length}</span></span><span className="kpi-note">{audit.counts.anomaliesBySeverity.warning} warnings · {audit.counts.anomaliesBySeverity.info} info</span></div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Data sources</div>
            <h2>Where the data comes from</h2>
            <p className="sub">The workbook snapshot is stored with the project so builds are reproducible. Verify against the live Google Sheet before republishing.</p>
          </div>
        </div>
        <div className="card-grid-2" style={{ alignItems: 'start' }}>
          {sources.map((source: Source) => (
            <div key={source.id} className="glass" style={{ padding: 20 }}>
              <div className="chip-row" style={{ marginBottom: 8 }}>
                <span className="tag tag-accent">{source.kind}</span>
                <span className="tag">Accessed {source.accessedAt}</span>
              </div>
              <h3 className="display" style={{ fontSize: 28, lineHeight: 1.02 }}>{source.title}</h3>
              <p className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{source.publisher}</p>
              <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.55, marginTop: 10 }}>{source.notes}</p>
              <p className="faint" style={{ fontSize: 12, lineHeight: 1.55, marginTop: 8 }}>{source.licenseNote}</p>
              <div className="chip-row" style={{ marginTop: 12 }}>
                <a href={source.url} target="_blank" rel="noreferrer noopener" className="btn btn-outline btn-sm"><ExternalLink size={14} /> Open source</a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Workbook sheets</div>
            <h2>Sheet coverage &amp; preservation rules</h2>
            <p className="sub">Sheet names, columns and row coverage are recorded exactly as read from the workbook.</p>
          </div>
        </div>
        <div className="card-grid-3" style={{ alignItems: 'start' }}>
          {audit.sheets.map((sheet) => (
            <div key={sheet.name} className="glass" style={{ padding: 18 }}>
              <div className="eyebrow" style={{ marginBottom: 5 }}>{sheet.dataRows} data rows</div>
              <h3 className="display" style={{ fontSize: 25, lineHeight: 1.05 }}>{sheet.name}</h3>
              <div className="chip-row" style={{ marginTop: 8 }}>
                {sheet.columns.map((column) => <span key={column} className="tag mono">{column}</span>)}
              </div>
              <ul style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.5 }}>
                {sheet.notes.map((note) => <li key={note}>• {note}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="glass" style={{ padding: 20, marginTop: 14 }}>
          <div className="kicker"><BookOpen size={12} style={{ display: 'inline', marginRight: 5 }} />Coverage notes</div>
          <ul style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: 'var(--muted)', lineHeight: 1.55 }}>
            {audit.coverageNotes.map((note) => (
              <li key={note} style={{ display: 'flex', gap: 8 }}><span style={{ color: 'var(--accent)', flex: 'none' }}>▸</span><span>{note}</span></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Accuracy levels</div>
            <h2>How to read certainty labels</h2>
            <p className="sub">ChronoFlock distinguishes curated data, release data, derived items and editorial groupings. No workbook data is described as “officially confirmed” unless a source explicitly states it.</p>
          </div>
        </div>
        <div className="card-grid-3" style={{ alignItems: 'start' }}>
          <div className="glass" style={{ padding: 18 }}>
            <CertaintyTag certainty="editorial" />
            <h3 style={{ fontSize: 14, fontWeight: 800, margin: '9px 0 5px' }}>Curated / editorial</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Watch orders, multiverse placements, year bands and event names come from the credited Team Flocks workbook. They are editorial curation, not a claim of official chronology.</p>
          </div>
          <div className="glass" style={{ padding: 18 }}>
            <CertaintyTag certainty="release" />
            <h3 style={{ fontSize: 14, fontWeight: 800, margin: '9px 0 5px' }}>Release order</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Episode codes, titles and original air dates come from the Episodic Release Order sheet. Dates were converted from Excel serials to ISO dates. Missing metadata stays null.</p>
          </div>
          <div className="glass" style={{ padding: 18 }}>
            <CertaintyTag certainty="derived" />
            <h3 style={{ fontSize: 14, fontWeight: 800, margin: '9px 0 5px' }}>Derived from source</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Crossover episodes not named directly in notes are derived from the points where the workbook splits a range. Release and Crossover orders are derived from their source sheets. Derived items are labelled individually.</p>
          </div>
          <div className="glass" style={{ padding: 18 }}>
            <CertaintyTag certainty="unconfirmed" />
            <h3 style={{ fontSize: 14, fontWeight: 800, margin: '9px 0 5px' }}>Unconfirmed / editorial</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Continuity labels for DCEU films, adjacent DC series, legacy DC productions and Unspecified Continuity are editorial groupings for navigation. The workbook places those titles in the multiverse sequence without stating an Earth or direct continuity tie.</p>
          </div>
          <div className="glass" style={{ padding: 18 }}>
            <CertaintyTag certainty="confirmed" />
            <h3 style={{ fontSize: 14, fontWeight: 800, margin: '9px 0 5px' }}>Officially confirmed</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>Reserved for data explicitly stated as official. This seed uses it sparingly: currently no Arrowverse timeline entries are marked “officially confirmed” because the workbook itself is an editorial compilation.</p>
          </div>
          <div className="glass" style={{ padding: 18 }}>
            <CertaintyTag certainty="editorial" short />
            <h3 style={{ fontSize: 14, fontWeight: 800, margin: '9px 0 5px' }}>Title-level character associations</h3>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>HeroJourney characters are derived from matching names in workbook titles. They are not an episode-level appearance index. Evidence is listed on each character page.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Review queue</div>
            <h2>Flagged source items ({anomalies.length})</h2>
            <p className="sub">Review and resolve these from the Admin Dashboard. Resolving an audit flag does not alter the source rows unless an administrator explicitly edits the draft.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="audit-table">
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Severity</th>
                <th scope="col">Code</th>
                <th scope="col">Finding</th>
                <th scope="col">Source</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {anomalies.map((anomaly) => (
                <tr key={anomaly.id}>
                  <td className="mono faint">{anomaly.id}</td>
                  <td><SeverityTag severity={anomaly.severity} /></td>
                  <td><span className="tag">{anomaly.code.replaceAll('_', ' ').toLowerCase()}</span></td>
                  <td>
                    <strong style={{ display: 'block', fontSize: 12.5 }}>{anomaly.message}</strong>
                    {anomaly.detail && <span className="muted" style={{ display: 'block', fontSize: 12, marginTop: 3, lineHeight: 1.5 }}>{anomaly.detail}</span>}
                  </td>
                  <td>
                    {anomaly.sourceSheet ? (
                      <span className="tag">{anomaly.sourceSheet}{anomaly.sourceRow ? ` · row ${anomaly.sourceRow}` : ''}</span>
                    ) : (
                      <span className="faint">—</span>
                    )}
                    {anomaly.workId && activeIndex.workById.get(anomaly.workId) && (
                      <div style={{ marginTop: 4 }}>
                        <span className="faint" style={{ fontSize: 11.5 }}>{activeIndex.workById.get(anomaly.workId)?.title}</span>
                      </div>
                    )}
                  </td>
                  <td><StatusTag status={anomaly.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <div className="kicker">Artwork</div>
            <h2>Poster credits ({credits.length})</h2>
            <p className="sub">Poster artwork is cached locally in /posters for performance and displayed for title identification with credit to the source API. Copyright remains with the respective rights holders.</p>
          </div>
        </div>
        <div className="card-grid-2" style={{ alignItems: 'start' }}>
          <div className="glass" style={{ padding: 18 }}>
            <div className="chip-row" style={{ marginBottom: 8 }}>
              <span className="tag tag-accent"><Sparkles size={11} /> Series artwork via TVmaze</span>
              <span className="tag">Poster thumbnails via Wikipedia</span>
            </div>
            <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
              Series posters were fetched from TVmaze show records. Film and legacy poster thumbnails were fetched from Wikipedia page summaries. Sources were accessed {sources.find((source) => source.id === 'src-artwork-tvmaze')?.accessedAt ?? audit.generatedAt.slice(0, 10)}. Each image is stored with its credit string below.
            </p>
            <div className="chip-row" style={{ marginTop: 10 }}>
              <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer noopener" className="btn btn-outline btn-sm"><ExternalLink size={14} /> TVmaze</a>
              <a href="https://en.wikipedia.org/" target="_blank" rel="noreferrer noopener" className="btn btn-outline btn-sm"><ExternalLink size={14} /> Wikipedia</a>
            </div>
          </div>
          <div className="glass" style={{ padding: 18, maxHeight: 430, overflowY: 'auto' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {credits.map(({ workId, meta, work }) => (
                <div key={workId} className="inset" style={{ padding: '8px 10px' }}>
                  <strong style={{ fontSize: 12.5 }}>{work?.title}</strong>
                  <div className="muted" style={{ fontSize: 11.5, lineHeight: 1.45, wordBreak: 'break-word' }}>{meta.credit}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="glass" style={{ padding: 20 }}>
          <div className="kicker"><Info size={12} style={{ display: 'inline', marginRight: 5 }} />Documentation</div>
          <h2 className="display" style={{ fontSize: 30, marginTop: 4, marginBottom: 8 }}>Long-form audit &amp; admin docs</h2>
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.6, maxWidth: '78ch' }}>
            The repository includes the complete data audit report, deployment guide and administration guide alongside this page. Start with <span className="mono">docs/DATA_AUDIT.md</span> for the row-by-row workbook findings, <span className="mono">docs/ADMINISTRATION.md</span> for content management workflows and <span className="mono">docs/DEPLOYMENT.md</span> for local development and publishing.
          </p>
          <div className="chip-row" style={{ marginTop: 12 }}>
            <Link to="/admin?tab=audit" className="btn btn-primary btn-sm">Review flags in Admin <Layers size={14} /></Link>
            <Link to="/progress" className="btn btn-ghost btn-sm"><CheckCircle2 size={14} /> My Progress</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
