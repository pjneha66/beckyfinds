import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Database, Edit3, Film, Image as ImageIcon, LayoutTemplate, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import { useApp } from '../../state/AppStore';
import { formatYearRange, getCatalogIndex } from '../../lib/catalog';
import type { Source, TimelineModeKey, Work } from '../../types';
import { Poster } from '../../components/Poster';

const CHART_OPTIONS = [
  { key: 'chronoriver', label: 'ChronoRiver' },
  { key: 'list', label: 'Order List' },
  { key: 'eragrid', label: 'EraGrid' },
  { key: 'seasonmatrix', label: 'SeasonMatrix' },
  { key: 'eventchain', label: 'EventChain' },
  { key: 'earthmatrix', label: 'EarthMatrix' },
  { key: 'canontree', label: 'CanonTree' },
  { key: 'timefracture', label: 'TimeFracture' },
  { key: 'herojourney', label: 'HeroJourney' },
  { key: 'pulse', label: 'UniversePulse' },
];
const DEFAULT_CHARTS = CHART_OPTIONS.map((item) => item.key);
const CANON_STATUSES: Work['canonStatus'][] = ['main', 'alternate', 'adjacent', 'disputed', 'non-canon', 'unconfirmed'];
const CERTAINTIES: Work['certainty'][] = ['editorial', 'release', 'confirmed', 'derived', 'unconfirmed'];

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'work';
}

export function AdminContent() {
  const { draft, mutateDraft, notify } = useApp();
  const draftIndex = useMemo(() => getCatalogIndex(draft), [draft]);
  const [franchiseId, setFranchiseId] = useState(draft.franchises[0]?.id ?? '');
  const franchise = draft.franchises.find((item) => item.id === franchiseId);
  useEffect(() => {
    if (!draft.franchises.some((item) => item.id === franchiseId)) setFranchiseId(draft.franchises[0]?.id ?? '');
  }, [draft.franchises, franchiseId]);

  const universes = draft.universes.filter((item) => item.franchiseId === franchiseId);
  const works = useMemo(() => draft.works.filter((work) => work.franchiseId === franchiseId).sort((a, b) => a.title.localeCompare(b.title)), [draft.works, franchiseId]);
  const [workSearch, setWorkSearch] = useState('');
  const filteredWorks = works.filter((work) => `${work.title} ${work.kind} ${work.yearStart ?? ''}`.toLowerCase().includes(workSearch.trim().toLowerCase()));
  const [selectedWorkId, setSelectedWorkId] = useState(works[0]?.id ?? '');
  const selectedWork = works.find((work) => work.id === selectedWorkId) ?? null;

  // Work edit form
  const [wTitle, setWTitle] = useState('');
  const [wKind, setWKind] = useState<Work['kind']>('series');
  const [wCanon, setWCanon] = useState<Work['canonStatus']>('unconfirmed');
  const [wCertainty, setWCertainty] = useState<Work['certainty']>('editorial');
  const [wUniverse, setWUniverse] = useState('');
  const [wYearStart, setWYearStart] = useState('');
  const [wYearEnd, setWYearEnd] = useState('');
  const [wSummary, setWSummary] = useState('');
  const [wNotes, setWNotes] = useState('');
  const [posterUrlInput, setPosterUrlInput] = useState('');
  const [posterCreditInput, setPosterCreditInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const loadWorkIntoForm = (work: Work) => {
    setSelectedWorkId(work.id);
    setWTitle(work.title);
    setWKind(work.kind);
    setWCanon(work.canonStatus);
    setWCertainty(work.certainty);
    setWUniverse(work.universeId);
    setWYearStart(work.yearStart !== undefined ? String(work.yearStart) : '');
    setWYearEnd(work.yearEnd !== undefined ? String(work.yearEnd) : '');
    setWSummary(work.summary ?? '');
    setWNotes(work.notes ?? '');
    setPosterUrlInput(work.poster && !work.poster.startsWith('data:') ? work.poster : '');
    setPosterCreditInput(work.posterCredit ?? '');
  };

  useEffect(() => {
    const first = draft.works.find((work) => work.franchiseId === franchiseId);
    if (first) loadWorkIntoForm(first);
    else setSelectedWorkId('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [franchiseId]);

  useEffect(() => {
    if (!selectedWorkId) return;
    const work = draft.works.find((item) => item.id === selectedWorkId);
    if (work && work.franchiseId === franchiseId) {
      // Only load when selection changes to a different work, not on every draft edit.
      if (wTitle !== work.title && !work.title.startsWith(wTitle)) loadWorkIntoForm(work);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWorkId]);

  const selectWork = (workId: string) => {
    const work = draft.works.find((item) => item.id === workId);
    if (work) loadWorkIntoForm(work);
  };

  const saveWork = () => {
    if (!selectedWork) return;
    if (!wTitle.trim()) {
      notify('Title is required', 'warning');
      return;
    }
    const ys = wYearStart.trim() === '' ? undefined : Number(wYearStart);
    const ye = wYearEnd.trim() === '' ? undefined : Number(wYearEnd);
    mutateDraft((next) => {
      const target = next.works.find((work) => work.id === selectedWork.id);
      if (!target) return;
      target.title = wTitle.trim();
      target.kind = wKind;
      target.canonStatus = wCanon;
      target.certainty = wCertainty;
      target.universeId = wUniverse || target.universeId;
      target.yearStart = ys !== undefined && Number.isFinite(ys) ? ys : undefined;
      target.yearEnd = ye !== undefined && Number.isFinite(ye) ? ye : undefined;
      target.summary = wSummary.trim();
      target.notes = wNotes.trim() || undefined;
    });
    notify('Work metadata saved to draft', 'success');
  };

  const createWork = () => {
    if (!franchise) return;
    const idBase = slug(wTitle || 'new-work');
    const ids = new Set(draft.works.map((work) => work.id));
    let id = idBase;
    let n = 2;
    while (ids.has(id)) {
      id = `${idBase}-${n}`;
      n += 1;
    }
    if (!wTitle.trim()) {
      notify('Enter a title in the fields on the right first, then click Add new work', 'warning');
      return;
    }
    const now = new Date().toISOString();
    mutateDraft((next) => {
      next.works.push({
        id,
        franchiseId,
        universeId: wUniverse || universes[0]?.id || draft.universes.find((u) => u.franchiseId === franchiseId)?.id || '',
        kind: wKind,
        title: wTitle.trim(),
        titleVariants: [],
        yearStart: wYearStart.trim() !== '' && Number.isFinite(Number(wYearStart)) ? Number(wYearStart) : undefined,
        yearEnd: wYearEnd.trim() !== '' && Number.isFinite(Number(wYearEnd)) ? Number(wYearEnd) : undefined,
        summary: wSummary.trim(),
        poster: posterUrlInput.trim() || undefined,
        posterCredit: posterCreditInput.trim() || undefined,
        accent: franchise.accent,
        canonStatus: wCanon,
        certainty: wCertainty,
        notes: wNotes.trim() || undefined,
        episodeData: 'none',
        isLegacy: false,
        sourceRefs: [],
        flags: ['ADMIN_ADDED'],
      });
      franchise.updatedAt = now;
    });
    setSelectedWorkId(id);
    notify(`Work “${wTitle.trim()}” added to draft`, 'success');
  };

  const deleteWork = () => {
    if (!selectedWork) return;
    const episodeCount = draft.episodes.filter((episode) => episode.workId === selectedWork.id).length;
    if (!window.confirm(`Delete work “${selectedWork.title}”${episodeCount ? ` and its ${episodeCount} episode record(s)` : ''}? Timeline entries referencing it will lose their work link. This only changes the draft.`)) return;
    const nextFirst = works.find((work) => work.id !== selectedWork.id);
    mutateDraft((next) => {
      next.works = next.works.filter((work) => work.id !== selectedWork.id);
      next.seasons = next.seasons.filter((season) => season.workId !== selectedWork.id);
      next.episodes = next.episodes.filter((episode) => episode.workId !== selectedWork.id);
    });
    if (nextFirst) loadWorkIntoForm(nextFirst);
    else setSelectedWorkId('');
    notify('Work removed from draft', 'info');
  };

  const applyPoster = (poster: string | undefined, credit: string) => {
    if (!selectedWork) return;
    mutateDraft((next) => {
      const target = next.works.find((work) => work.id === selectedWork.id);
      if (!target) return;
      target.poster = poster;
      target.posterCredit = credit;
    });
  };

  const handlePosterFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Poster must be an image file (PNG, JPG, WebP, SVG)', 'warning');
      return;
    }
    if (file.size > 2_500_000) {
      notify('Poster is larger than 2.5 MB. Please compress it first so IndexedDB stays fast.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      applyPoster(dataUrl, `Uploaded authorized poster — ${file.name}`);
      setPosterUrlInput('');
      setPosterCreditInput(`Uploaded authorized poster — ${file.name}`);
      notify(`Poster uploaded for ${selectedWork?.title ?? 'work'} and stored in the draft catalog`, 'success');
    };
    reader.onerror = () => notify('Could not read poster file', 'error');
    reader.readAsDataURL(file);
  };

  // Sources
  const [sourceEditId, setSourceEditId] = useState<string | null>(null);
  const [sTitle, setSTitle] = useState('');
  const [sPublisher, setSPublisher] = useState('');
  const [sUrl, setSUrl] = useState('');
  const [sKind, setSKind] = useState<Source['kind']>('other');
  const [sLicense, setSLicense] = useState('');
  const [sNotes, setSNotes] = useState('');
  const resetSourceForm = () => {
    setSourceEditId(null);
    setSTitle('');
    setSPublisher('');
    setSUrl('');
    setSKind('other');
    setSLicense('');
    setSNotes('');
  };
  const selectSource = (source: Source) => {
    setSourceEditId(source.id);
    setSTitle(source.title);
    setSPublisher(source.publisher);
    setSUrl(source.url);
    setSKind(source.kind);
    setSLicense(source.licenseNote);
    setSNotes(source.notes ?? '');
  };
  const saveSource = () => {
    if (!sTitle.trim()) {
      notify('Source title is required', 'warning');
      return;
    }
    const now = new Date().toISOString();
    mutateDraft((next) => {
      if (sourceEditId) {
        const target = next.sources.find((source) => source.id === sourceEditId);
        if (target) {
          Object.assign(target, { title: sTitle.trim(), publisher: sPublisher.trim() || 'Unspecified', url: sUrl.trim(), kind: sKind, licenseNote: sLicense.trim() || 'License/attribution note pending.', notes: sNotes.trim() || undefined });
        }
      } else {
        const idBase = `src-${slug(sTitle)}`;
        const ids = new Set(next.sources.map((source) => source.id));
        let id = idBase;
        let n = 2;
        while (ids.has(id)) {
          id = `${idBase}-${n}`;
          n += 1;
        }
        next.sources.push({
          id,
          franchiseId: franchiseId || undefined,
          title: sTitle.trim(),
          publisher: sPublisher.trim() || 'Unspecified',
          url: sUrl.trim(),
          accessedAt: now.slice(0, 10),
          kind: sKind,
          licenseNote: sLicense.trim() || 'License/attribution note pending.',
          notes: sNotes.trim() || undefined,
        });
        const targetFranchise = next.franchises.find((item) => item.id === franchiseId);
        if (targetFranchise && !targetFranchise.sourceIds.includes(id)) targetFranchise.sourceIds.push(id);
      }
    });
    notify(sourceEditId ? 'Source updated in draft' : 'Source added to draft', 'success');
    resetSourceForm();
  };
  const deleteSource = (source: Source) => {
    if (!window.confirm(`Delete source “${source.title}”? References keep the source ID and will display it without metadata.`)) return;
    mutateDraft((next) => {
      next.sources = next.sources.filter((item) => item.id !== source.id);
      next.franchises.forEach((item) => {
        item.sourceIds = item.sourceIds.filter((id) => id !== source.id);
      });
    });
    if (sourceEditId === source.id) resetSourceForm();
  };

  // Chart layout config
  const [visibleCharts, setVisibleCharts] = useState<string[]>(DEFAULT_CHARTS);
  const [defaultChart, setDefaultChart] = useState('chronoriver');
  useEffect(() => {
    const config = draft.franchises.find((item) => item.id === franchiseId)?.chartConfig;
    setVisibleCharts(config?.visibleCharts?.length ? config.visibleCharts : DEFAULT_CHARTS);
    setDefaultChart(config?.defaultChart && CHART_OPTIONS.some((item) => item.key === config.defaultChart) ? config.defaultChart : 'chronoriver');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [franchiseId]);
  const toggleChart = (key: string) => {
    setVisibleCharts((prev) => {
      if (prev.includes(key)) {
        if (prev.length === 1) {
          notify('At least one chart tab must stay visible', 'warning');
          return prev;
        }
        const nextVisible = prev.filter((item) => item !== key);
        if (defaultChart === key) setDefaultChart(nextVisible[0]);
        return nextVisible;
      }
      return [...prev, key];
    });
  };
  const saveChartLayout = () => {
    if (!franchise) return;
    if (!visibleCharts.length) {
      notify('Select at least one visible chart', 'warning');
      return;
    }
    const safeDefault = visibleCharts.includes(defaultChart) ? defaultChart : visibleCharts[0];
    setDefaultChart(safeDefault);
    mutateDraft((next) => {
      const target = next.franchises.find((item) => item.id === franchiseId);
      if (target) {
        target.chartConfig = { visibleCharts: [...visibleCharts], defaultChart: safeDefault };
        target.updatedAt = new Date().toISOString();
      }
    });
    notify('Chart layout saved to draft. The Explorer will honour these visible tabs and default chart after publishing.', 'success');
  };

  return (
    <div className="admin-content">
      <div className="admin-panel">
        <div className="eyebrow">Content &amp; presentation</div>
        <h2>Works, posters, sources &amp; chart layouts</h2>
        <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, maxWidth: '86ch' }}>
          Edit title metadata, upload authorized posters, manage sources and configure which chart tabs each franchise shows in its Explorer. All edits go to the draft.
        </p>
        <div style={{ marginTop: 12, maxWidth: 360 }}>
          <label className="field-label" htmlFor="content-franchise">Franchise</label>
          <select id="content-franchise" className="field" value={franchiseId} onChange={(event) => setFranchiseId(event.target.value)}>
            {draft.franchises.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.status})</option>)}
          </select>
        </div>
      </div>

      <div className="admin-panel">
        <h3><Film size={16} style={{ display: 'inline', marginRight: 6 }} /> Works ({works.length})</h3>
        <div className="admin-split" style={{ marginTop: 12 }}>
          <div>
            <input className="field" style={{ minHeight: 36, marginBottom: 8 }} value={workSearch} onChange={(event) => setWorkSearch(event.target.value)} placeholder="Filter works…" aria-label="Filter works" />
            <div className="admin-list" style={{ maxHeight: 520 }}>
              {filteredWorks.map((work) => (
                <div key={work.id} className={`admin-list-item ${selectedWorkId === work.id ? 'selected' : ''}`} style={{ alignItems: 'flex-start' }}>
                  {work.poster ? (
                    <img src={work.poster} alt="" style={{ width: 28, height: 40, objectFit: 'cover', borderRadius: 5, flex: 'none' }} loading="lazy" />
                  ) : (
                    <span className="tag" style={{ flex: 'none' }}>{work.kind.slice(0, 1).toUpperCase()}</span>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: 12.5 }} className="clamp-1">{work.title}</div>
                    <div className="faint" style={{ fontSize: 11.5 }}>{work.kind} · {formatYearRange(work)} · {draftIndex.episodesByWork.get(work.id)?.length ?? 0} eps</div>
                  </div>
                  <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => selectWork(work.id)} aria-label={`Edit ${work.title}`}><Edit3 size={13} /></button>
                </div>
              ))}
              {filteredWorks.length === 0 && <div className="muted" style={{ fontSize: 12.5 }}>No works match. Use the form on the right to add one.</div>}
            </div>
          </div>
          <div className="inset" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13.5 }}>{selectedWork ? `Edit work · ${selectedWork.id}` : 'Add a new work'}</strong>
              {selectedWork && <button type="button" className="btn btn-ghost btn-xs" onClick={() => { setSelectedWorkId(''); setWTitle(''); setWYearStart(''); setWYearEnd(''); setWSummary(''); setWNotes(''); setPosterUrlInput(''); setPosterCreditInput(''); }}><Plus size={12} /> New work mode</button>}
            </div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              {selectedWork && <div style={{ width: 82, flex: 'none' }}><Poster work={selectedWork} showBadge={false} /></div>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="form-grid">
                  <div className="span-2"><label className="field-label" htmlFor="w-title">Title</label><input id="w-title" className="field" value={wTitle} onChange={(event) => setWTitle(event.target.value)} /></div>
                  <div>
                    <label className="field-label" htmlFor="w-kind">Kind</label>
                    <select id="w-kind" className="field" value={wKind} onChange={(event) => setWKind(event.target.value as Work['kind'])}>
                      <option value="series">Series</option><option value="film">Film</option><option value="comic">Comic</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="w-universe">Universe</label>
                    <select id="w-universe" className="field" value={wUniverse} onChange={(event) => setWUniverse(event.target.value)}>
                      <option value="">First universe</option>
                      {universes.map((universe) => <option key={universe.id} value={universe.id}>{universe.shortName || universe.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="w-canon">Canon status</label>
                    <select id="w-canon" className="field" value={wCanon} onChange={(event) => setWCanon(event.target.value as Work['canonStatus'])}>
                      {CANON_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="w-certainty">Certainty</label>
                    <select id="w-certainty" className="field" value={wCertainty} onChange={(event) => setWCertainty(event.target.value as Work['certainty'])}>
                      {CERTAINTIES.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </div>
                  <div><label className="field-label" htmlFor="w-ys">Year start</label><input id="w-ys" className="field" type="number" value={wYearStart} onChange={(event) => setWYearStart(event.target.value)} placeholder="Not stated" /></div>
                  <div><label className="field-label" htmlFor="w-ye">Year end</label><input id="w-ye" className="field" type="number" value={wYearEnd} onChange={(event) => setWYearEnd(event.target.value)} placeholder="Optional" /></div>
                  <div className="span-2"><label className="field-label" htmlFor="w-notes">Notes shown on detail pages</label><textarea id="w-notes" className="field" rows={2} value={wNotes} onChange={(event) => setWNotes(event.target.value)} /></div>
                  <div className="span-2"><label className="field-label" htmlFor="w-summary">Administrator summary (optional)</label><textarea id="w-summary" className="field" rows={2} value={wSummary} onChange={(event) => setWSummary(event.target.value)} /></div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {selectedWork ? (
                    <>
                      <button type="button" className="btn btn-primary btn-sm" onClick={saveWork}><Save size={14} /> Save work changes</button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={deleteWork}><Trash2 size={14} /> Delete work</button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-primary btn-sm" onClick={createWork}><Plus size={14} /> Add new work to draft</button>
                  )}
                </div>
              </div>
            </div>

            {selectedWork && (
              <div className="inset" style={{ padding: 12, marginTop: 12 }}>
                <div className="eyebrow" style={{ marginBottom: 6 }}><ImageIcon size={12} style={{ display: 'inline', marginRight: 4 }} /> Poster (authorized artwork only)</div>
                <div className="form-grid">
                  <div><label className="field-label" htmlFor="poster-url">Poster URL (optional)</label><input id="poster-url" className="field" value={posterUrlInput} onChange={(event) => setPosterUrlInput(event.target.value)} placeholder="https://… or ./posters/…" /></div>
                  <div><label className="field-label" htmlFor="poster-credit">Credit / rights note</label><input id="poster-credit" className="field" value={posterCreditInput} onChange={(event) => setPosterCreditInput(event.target.value)} placeholder="Source, rights holder or authorization note" /></div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
                  <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(event) => { handlePosterFile(event.target.files?.[0]); event.target.value = ''; }} />
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload poster file (max 2.5 MB)</button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      if (!posterUrlInput.trim()) {
                        notify('Enter a poster URL first', 'warning');
                        return;
                      }
                      applyPoster(posterUrlInput.trim(), posterCreditInput.trim() || 'Poster URL added by administrator — verify authorization before publishing.');
                      notify('Poster URL saved to draft', 'success');
                    }}
                  >
                    <Check size={14} /> Use poster URL
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => { applyPoster(undefined, ''); setPosterUrlInput(''); setPosterCreditInput(''); notify('Poster removed; typographic fallback will show', 'info'); }}>
                    <X size={14} /> Remove poster
                  </button>
                </div>
                <div className="field-hint">Uploaded files are embedded as data URLs in the local catalog. Use artwork you are authorized to publish; record the credit so it appears on the Sources &amp; Credits page.</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="admin-panel">
        <h3><LayoutTemplate size={16} style={{ display: 'inline', marginRight: 6 }} /> Explorer chart layout · {franchise?.name}</h3>
        <p className="muted" style={{ marginTop: 6, fontSize: 12.5, lineHeight: 1.55 }}>Choose which chart tabs appear in this franchise’s Interactive Timeline Explorer and which chart opens by default. Hidden charts remain accessible from their dedicated pages and direct links.</p>
        <div className="chip-row" style={{ marginTop: 12 }}>
          {CHART_OPTIONS.map((chart) => {
            const active = visibleCharts.includes(chart.key);
            return (
              <button key={chart.key} type="button" className={`chip ${active ? 'active' : ''}`} onClick={() => toggleChart(chart.key)} aria-pressed={active}>
                {active ? <Check size={12} /> : null} {chart.label}
              </button>
            );
          })}
        </div>
        <div className="form-grid" style={{ marginTop: 12, maxWidth: 420 }}>
          <div>
            <label className="field-label" htmlFor="default-chart">Default chart</label>
            <select id="default-chart" className="field" value={visibleCharts.includes(defaultChart) ? defaultChart : visibleCharts[0]} onChange={(event) => setDefaultChart(event.target.value)}>
              {CHART_OPTIONS.filter((chart) => visibleCharts.includes(chart.key)).map((chart) => <option key={chart.key} value={chart.key}>{chart.label}</option>)}
            </select>
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={saveChartLayout}><Save size={14} /> Save chart layout to draft</button>
      </div>

      <div className="admin-panel">
        <h3><Database size={16} style={{ display: 'inline', marginRight: 6 }} /> Sources ({draft.sources.length})</h3>
        <div className="admin-split" style={{ marginTop: 12 }}>
          <div className="admin-list" style={{ maxHeight: 360 }}>
            {draft.sources.map((source) => (
              <div key={source.id} className={`admin-list-item ${sourceEditId === source.id ? 'selected' : ''}`} style={{ alignItems: 'flex-start' }}>
                <span className="tag tag-accent">{source.kind}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 12.5 }}>{source.title}</div>
                  <div className="faint clamp-1" style={{ fontSize: 11.5 }}>{source.publisher}{source.url ? ` · ${source.url}` : ''}</div>
                </div>
                <div className="admin-row-actions">
                  <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => selectSource(source)} aria-label={`Edit source ${source.title}`}><Edit3 size={13} /></button>
                  <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => deleteSource(source)} aria-label={`Delete source ${source.title}`}><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="inset" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>{sourceEditId ? 'Edit source' : 'Add source'}</strong>
              {sourceEditId && <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={resetSourceForm} aria-label="Cancel source edit"><X size={13} /></button>}
            </div>
            <div className="form-grid">
              <div className="span-2"><label className="field-label" htmlFor="s-title">Title</label><input id="s-title" className="field" value={sTitle} onChange={(event) => setSTitle(event.target.value)} /></div>
              <div><label className="field-label" htmlFor="s-pub">Publisher</label><input id="s-pub" className="field" value={sPublisher} onChange={(event) => setSPublisher(event.target.value)} /></div>
              <div>
                <label className="field-label" htmlFor="s-kind">Kind</label>
                <select id="s-kind" className="field" value={sKind} onChange={(event) => setSKind(event.target.value as Source['kind'])}>
                  {(['spreadsheet', 'api', 'editorial', 'artwork', 'other'] as const).map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div className="span-2"><label className="field-label" htmlFor="s-url">URL</label><input id="s-url" className="field" value={sUrl} onChange={(event) => setSUrl(event.target.value)} /></div>
              <div className="span-2"><label className="field-label" htmlFor="s-license">License / attribution note</label><textarea id="s-license" className="field" rows={2} value={sLicense} onChange={(event) => setSLicense(event.target.value)} /></div>
              <div className="span-2"><label className="field-label" htmlFor="s-notes">Notes</label><textarea id="s-notes" className="field" rows={2} value={sNotes} onChange={(event) => setSNotes(event.target.value)} /></div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={saveSource}><Save size={14} /> {sourceEditId ? 'Save source' : 'Add source'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
