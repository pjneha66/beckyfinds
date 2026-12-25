import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Database,
  Download,
  Eye,
  Film,
  Globe2,
  History,
  LayoutDashboard,
  ListOrdered,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppStore';
import { useSeo } from '../../components/Layout';
import { KpiCard, SeverityTag, StatusTag } from '../../components/ui';
import { AdminImport } from './AdminImport';
import { AdminOrders } from './AdminOrders';
import { AdminLore } from './AdminLore';
import { AdminContent } from './AdminContent';
import type { AnomalyStatus, Continuity, Franchise, FranchiseStatus, Universe } from '../../types';
import { downloadTextFile, errorMessage, readFileText } from '../../lib/share';
import { countAnomalies, summarizeCatalog } from '../../lib/catalog';

type AdminTab = 'overview' | 'franchises' | 'orders' | 'imports' | 'lore' | 'content' | 'audit' | 'publish';

const TABS: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'franchises', label: 'Franchises', icon: Building2 },
  { key: 'orders', label: 'Orders & entries', icon: ListOrdered },
  { key: 'imports', label: 'Imports', icon: Upload },
  { key: 'lore', label: 'Lore & crossovers', icon: Globe2 },
  { key: 'content', label: 'Content & layout', icon: Film },
  { key: 'audit', label: 'Continuity review', icon: AlertTriangle },
  { key: 'publish', label: 'Preview, publish & backups', icon: Rocket },
];

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'franchise';
}

function uniqueId(base: string, ids: Set<string>): string {
  let id = base;
  let n = 2;
  while (ids.has(id)) {
    id = `${base}-${n}`;
    n += 1;
  }
  return id;
}

function franchiseDraftFrom(franchise: Franchise | null, accentDefault = '#28d58a') {
  return {
    name: franchise?.name ?? '',
    slug: franchise?.slug ?? '',
    shortName: franchise?.shortName ?? '',
    tagline: franchise?.tagline ?? '',
    description: franchise?.description ?? '',
    accent: franchise?.accent ?? accentDefault,
    accent2: franchise?.accent2 ?? '#ffb454',
    tint: franchise?.tint ?? '#0d2b22',
    status: (franchise?.status ?? 'draft') as FranchiseStatus,
    featured: franchise?.featured ?? false,
    eraLabel: franchise?.eraLabel ?? 'Eras',
    universeLabel: franchise?.universeLabel ?? 'Universes',
    continuityNote: franchise?.continuityNote ?? '',
  };
}

export function AdminPage() {
  useSeo('Admin Dashboard', 'FlockSaga Admin Dashboard: franchises, imports, orders, lore, posters, audit review, preview, publish and backups.');
  const {
    draft,
    published,
    mutateDraft,
    publishDraft,
    restoreRevision,
    resetDraftFromSeed,
    exportBackup,
    restoreBackup,
    previewDraft,
    setPreviewDraft,
    notify,
  } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = searchParams.get('tab');
  const tab: AdminTab = TABS.some((item) => item.key === tabParam) ? (tabParam as AdminTab) : 'overview';

  const setTab = (next: AdminTab) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const stats = useMemo(() => {
    const publishedFranchises = draft.franchises.filter((franchise) => franchise.status === 'published');
    const anomalies = countAnomalies(draft);
    return {
      franchises: draft.franchises.length,
      publishedFranchises: publishedFranchises.length,
      upcomingFranchises: draft.franchises.filter((franchise) => franchise.status === 'upcoming').length,
      orders: draft.orders.length,
      works: draft.works.length,
      episodes: draft.episodes.length,
      events: draft.events.length,
      sources: draft.sources.length,
      anomalies,
      imports: draft.importHistory.length,
      revisions: draft.revisions.length,
    };
  }, [draft]);

  const hasDraftChanges = useMemo(() => {
    const strip = (catalog: typeof draft) => JSON.stringify({ ...catalog, revisions: [], generatedAt: '' });
    return strip(draft) !== strip(published);
  }, [draft, published]);

  const backupInputRef = useRef<HTMLInputElement>(null);

  // Franchise form state
  const [editingFranchiseId, setEditingFranchiseId] = useState<string | null>(null);
  const [fForm, setFForm] = useState(() => franchiseDraftFrom(null));
  const updateFForm = (patch: Partial<ReturnType<typeof franchiseDraftFrom>>) => setFForm((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    if (tab !== 'franchises') return;
    if (editingFranchiseId) {
      const existing = draft.franchises.find((item) => item.id === editingFranchiseId);
      if (!existing) {
        setEditingFranchiseId(null);
        setFForm(franchiseDraftFrom(null));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const startEditFranchise = (franchise: Franchise) => {
    setEditingFranchiseId(franchise.id);
    setFForm(franchiseDraftFrom(franchise));
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };
  const resetFranchiseForm = () => {
    setEditingFranchiseId(null);
    setFForm(franchiseDraftFrom(null));
  };

  const saveFranchise = () => {
    const name = fForm.name.trim();
    if (!name) {
      notify('Franchise name is required', 'warning');
      return;
    }
    const now = new Date().toISOString();
    const slug = slugify(fForm.slug.trim() || name);
    if (editingFranchiseId) {
      if (draft.franchises.some((item) => item.id !== editingFranchiseId && item.slug === slug)) {
        notify('Another franchise already uses that slug', 'warning');
        return;
      }
      mutateDraft((next) => {
        const target = next.franchises.find((item) => item.id === editingFranchiseId);
        if (!target) return;
        Object.assign(target, {
          name,
          slug,
          shortName: fForm.shortName.trim() || name,
          tagline: fForm.tagline.trim() || 'A ChronoFlock franchise timeline.',
          description: fForm.description.trim() || 'Franchise overview pending.',
          accent: fForm.accent,
          accent2: fForm.accent2,
          tint: fForm.tint,
          status: fForm.status,
          featured: fForm.featured,
          eraLabel: fForm.eraLabel.trim() || 'Eras',
          universeLabel: fForm.universeLabel.trim() || 'Universes',
          continuityNote: fForm.continuityNote.trim() || 'Continuity notes pending.',
          updatedAt: now,
        });
      });
      notify(`Franchise “${name}” updated in draft`, 'success');
      return;
    }
    const existingIds = new Set(draft.franchises.map((item) => item.id));
    const id = uniqueId(slug, existingIds);
    const uniqueSlugs = new Set(draft.franchises.map((item) => item.slug));
    let uniqueSlug = slug;
    let slugN = 2;
    while (uniqueSlugs.has(uniqueSlug)) {
      uniqueSlug = `${slug}-${slugN}`;
      slugN += 1;
    }
    const universeId = uniqueId(`universe-${slugify(uniqueSlug)}-primary`, new Set(draft.universes.map((u) => u.id)));
    const continuityRootId = uniqueId(`continuity-${slugify(uniqueSlug)}-root`, new Set(draft.continuities.map((c) => c.id)));
    const continuityMainId = uniqueId(`continuity-${slugify(uniqueSlug)}-main`, new Set(draft.continuities.map((c) => c.id)));
    const franchise: Franchise = {
      id,
      slug: uniqueSlug,
      name,
      shortName: fForm.shortName.trim() || name,
      tagline: fForm.tagline.trim() || 'A ChronoFlock franchise timeline.',
      description: fForm.description.trim() || 'Franchise overview pending. Import or create timeline data in the Admin Dashboard.',
      accent: fForm.accent,
      accent2: fForm.accent2,
      tint: fForm.tint,
      status: 'draft',
      featured: fForm.featured,
      updatedAt: now,
      eraLabel: fForm.eraLabel.trim() || 'Eras',
      universeLabel: fForm.universeLabel.trim() || 'Universes',
      continuityNote: fForm.continuityNote.trim() || 'Continuity notes pending. Define universes, eras and orders in the Admin Dashboard.',
      modes: [],
      sourceIds: [],
      coverWorkIds: [],
      createdAt: now,
    };
    const universe: Universe = {
      id: universeId,
      franchiseId: id,
      name: 'Main Continuity',
      shortName: 'Primary',
      kind: 'primary',
      description: 'Default primary continuity created with the franchise. Rename or expand it in Lore & crossovers.',
      color: fForm.accent,
      certainty: 'editorial',
      evidence: ['Created as a structural default when the franchise was added in Admin.'],
      sourceRefs: [],
      orbit: { x: 0, y: 0, z: 0 },
    };
    const rootContinuity: Continuity = {
      id: continuityRootId,
      franchiseId: id,
      name: `${name} ChronoFlock`,
      branchType: 'root',
      description: 'Root of this franchise’s continuity tree.',
      certainty: 'editorial',
      evidence: ['Created with the franchise in Admin.'],
      sourceRefs: [],
    };
    const mainContinuity: Continuity = {
      id: continuityMainId,
      franchiseId: id,
      name: 'Main Continuity',
      universeId,
      parentId: continuityRootId,
      branchType: 'main',
      description: 'Default main continuity branch linked to the primary universe.',
      certainty: 'editorial',
      evidence: ['Created with the franchise in Admin.'],
      sourceRefs: [],
    };
    mutateDraft((next) => {
      next.franchises.push(franchise);
      next.universes.push(universe);
      next.continuities.push(rootContinuity, mainContinuity);
    });
    resetFranchiseForm();
    notify(`Franchise “${name}” created as a draft with a default primary universe. Add orders in Orders & entries or import rows. Publish from the Publish tab when ready.`, 'success');
  };

  const deleteFranchise = (franchise: Franchise) => {
    if (!window.confirm(`Delete franchise “${franchise.name}” and all of its universes, works, episodes, orders, events, characters, eras and anomalies from the draft? Published data stays unchanged until you publish.`)) return;
    mutateDraft((next) => {
      const fid = franchise.id;
      next.franchises = next.franchises.filter((item) => item.id !== fid);
      next.universes = next.universes.filter((item) => item.franchiseId !== fid);
      next.continuities = next.continuities.filter((item) => item.franchiseId !== fid);
      next.eras = next.eras.filter((item) => item.franchiseId !== fid);
      next.works = next.works.filter((item) => item.franchiseId !== fid);
      next.episodes = next.episodes.filter((episode) => next.works.some((work) => work.id === episode.workId));
      next.seasons = next.seasons.filter((season) => next.works.some((work) => work.id === season.workId));
      next.characters = next.characters.filter((item) => item.franchiseId !== fid);
      next.events = next.events.filter((item) => item.franchiseId !== fid);
      next.relationships = next.relationships.filter((item) => item.franchiseId !== fid);
      next.fractures = next.fractures.filter((item) => item.franchiseId !== fid);
      next.orders = next.orders.filter((item) => item.franchiseId !== fid);
      next.anomalies = next.anomalies.filter((item) => item.franchiseId !== fid);
      next.importHistory = next.importHistory.filter((item) => item.franchiseId !== fid);
    });
    if (editingFranchiseId === franchise.id) resetFranchiseForm();
    notify(`Franchise “${franchise.name}” removed from draft`, 'info');
  };

  const quickStatus = (franchiseId: string, status: FranchiseStatus) => {
    mutateDraft((next) => {
      const target = next.franchises.find((item) => item.id === franchiseId);
      if (target) target.status = status;
    });
    notify(`Draft status set to ${status}. Publish from the Publish tab to make it live.`, 'info');
  };

  // Audit controls
  const [severityFilter, setSeverityFilter] = useState<'all' | 'error' | 'warning' | 'info'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AnomalyStatus>('open');
  const filteredAnomalies = draft.anomalies.filter((anomaly) => {
    if (severityFilter !== 'all' && anomaly.severity !== severityFilter) return false;
    if (statusFilter !== 'all' && anomaly.status !== statusFilter) return false;
    return true;
  });
  const setAnomalyStatus = (anomalyId: string, status: AnomalyStatus) => {
    const anomaly = draft.anomalies.find((item) => item.id === anomalyId);
    if (!anomaly) return;
    let note = anomaly.resolutionNote ?? '';
    if (status !== 'open') {
      const input = window.prompt(status === 'resolved' ? 'Resolution note (optional)' : 'Reason for ignoring (optional)', anomaly.resolutionNote ?? '');
      if (input === null) return;
      note = input.trim() || `${status === 'resolved' ? 'Resolved' : 'Ignored'} by administrator on ${new Date().toLocaleDateString()}`;
    } else {
      note = '';
    }
    mutateDraft((next) => {
      const target = next.anomalies.find((item) => item.id === anomalyId);
      if (target) {
        target.status = status;
        target.resolutionNote = note || undefined;
      }
    });
    notify(`Audit item ${anomalyId} marked ${status}`, 'success');
  };

  // Publish form
  const [publishMessage, setPublishMessage] = useState('');
  const handlePublish = () => {
    const statuses = draft.franchises.filter((f) => f.status === 'draft' || f.status === 'unpublished').map((f) => f.name);
    if (statuses.length > 0) {
      if (!window.confirm(`These franchises are not published and will stay hidden from visitors after publishing: ${statuses.join(', ')}. Publish anyway?`)) return;
    }
    publishDraft(publishMessage || 'Published draft changes from Admin Dashboard');
    setPreviewDraft(false);
    setPublishMessage('');
    notify('Draft published. The live catalog now matches the draft and a revision snapshot was saved.', 'success');
  };

  const handleRestoreRevision = (revisionId: string) => {
    if (!window.confirm('Restore this revision into the draft? The live catalog stays unchanged until you click Publish.')) return;
    const ok = restoreRevision(revisionId);
    if (ok) notify('Revision restored into the draft. Preview it, then publish when ready.', 'success');
    else notify('Revision not found', 'error');
  };

  const handleRestoreBackupFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await readFileText(file);
      const result = restoreBackup(text);
      if (result.ok) {
        notify('Backup restored: published catalog, draft and user profiles replaced.', 'success');
        setPreviewDraft(false);
      } else {
        notify(result.error ?? 'Could not restore backup', 'error');
      }
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  };

  const previewDraftNow = () => {
    setPreviewDraft(true);
    notify('Preview mode on — browsing the unpublished draft catalog', 'info');
    navigate('/');
  };

  const pendingPublished = draft.franchises.filter((f) => f.status === 'draft').length;

  return (
    <div className="page">
      <div className="page-hero" style={{ padding: '24px 26px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ minWidth: 0, flex: '1 1 520px' }}>
            <div className="chip-row" style={{ marginBottom: 7 }}>
              <span className="tag tag-accent"><LayoutDashboard size={11} /> Admin Dashboard</span>
              <span className="tag">Local-first · IndexedDB</span>
              {previewDraft ? <span className="tag tag-warm">Previewing draft</span> : <span className="tag">Editing draft</span>}
              {hasDraftChanges ? <span className="tag tag-warm">Unpublished draft changes</span> : <span className="tag tag-accent">Draft matches live</span>}
            </div>
            <h1 style={{ fontSize: 'clamp(38px, 5vw, 64px)' }}>Chronology control room</h1>
            <p className="lede">
              Every change here edits the <strong>draft catalog</strong>. Preview it on the real site before publishing. Publishing copies draft → live and saves a revision snapshot. Admin state is local to this browser; use backups to move it.
            </p>
            <div className="page-hero-actions">
              {previewDraft ? (
                <button type="button" className="btn btn-warm btn-sm" onClick={() => setPreviewDraft(false)}><X size={14} /> Exit preview mode</button>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" onClick={previewDraftNow}><Eye size={14} /> Preview draft on site</button>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setTab('publish')}><Rocket size={14} /> Publish &amp; backups</button>
              <Link to="/admin?tab=imports" className="btn btn-ghost btn-sm">Import data</Link>
            </div>
          </div>
          <div className="chip-row admin-hero-stats">
            <span className="tag tag-accent">{stats.publishedFranchises} published</span>
            <span className="tag">{stats.orders} orders</span>
            <span className="tag">{stats.episodes} episodes</span>
            <span className="tag tag-warm">{stats.anomalies.open} open flags</span>
          </div>
        </div>
      </div>

      <div className="admin-shell" style={{ marginTop: 16 }}>
        <aside className="admin-side" aria-label="Admin sections">
          {TABS.map((item) => (
            <button key={item.key} type="button" className={`admin-tab ${tab === item.key ? 'active' : ''}`} onClick={() => setTab(item.key)} aria-current={tab === item.key ? 'page' : undefined}>
              <item.icon size={16} aria-hidden="true" />
              <span style={{ flex: 1 }}>{item.label}</span>
              {item.key === 'audit' && stats.anomalies.open > 0 && <span className="tag tag-warm">{stats.anomalies.open}</span>}
              {item.key === 'publish' && hasDraftChanges && <span className="tag tag-accent">•</span>}
            </button>
          ))}
          <hr className="hairline" style={{ margin: '8px 0' }} />
          <div className="faint" style={{ fontSize: 11.5, padding: '0 8px 6px', lineHeight: 1.5 }}>
            Draft and published catalogs are saved automatically in IndexedDB. No server is required.
          </div>
        </aside>

        <div className="admin-content">
          {tab === 'overview' && (
            <>
              <div className="card-grid-4">
                <KpiCard label="Franchises" value={stats.franchises} note={`${stats.publishedFranchises} published · ${stats.upcomingFranchises} upcoming`} icon={Building2} accent="#28d58a" />
                <KpiCard label="Orders" value={stats.orders} note="across all franchises" icon={ListOrdered} accent="#6ea8ff" />
                <KpiCard label="Works / episodes" value={`${stats.works}/${stats.episodes}`} note="canonical records in draft" icon={Film} accent="#ffb454" />
                <KpiCard label="Open audit flags" value={stats.anomalies.open} note={`${stats.anomalies.resolved} resolved · ${stats.anomalies.ignored} ignored`} icon={AlertTriangle} accent="#ff6b6b" />
              </div>

              <div className="admin-split">
                <div className="admin-panel">
                  <h3>Workflow checklist</h3>
                  <p className="muted" style={{ fontSize: 12.5, marginTop: 5, lineHeight: 1.55 }}>No code changes are needed to add a franchise.</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                    {[
                      { n: 1, title: 'Create or edit a franchise', desc: 'Add name, theme, era labels and continuity note. A default primary universe is created.', tab: 'franchises', action: 'Open Franchises' },
                      { n: 2, title: 'Import or build timeline data', desc: 'Import Excel, CSV, JSON or Google Sheets with column mapping, or add orders and entries manually.', tab: 'imports', action: 'Open Imports' },
                      { n: 3, title: 'Add lore and crossovers', desc: 'Define universes, eras, relationships and crossover events; configure chart layouts and posters.', tab: 'lore', action: 'Open Lore & crossovers' },
                      { n: 4, title: 'Review continuity flags', desc: 'Resolve, ignore or reopen flagged metadata gaps, duplicates and derived items.', tab: 'audit', action: 'Open Continuity review' },
                      { n: 5, title: 'Preview, publish and back up', desc: 'Preview the draft on the real site, publish with a revision message, restore revisions and export backups.', tab: 'publish', action: 'Open Publish & backups' },
                    ].map((step) => (
                      <div key={step.n} className="result-row workflow-step" style={{ padding: '10px 12px' }}>
                        <span className="icon-badge" style={{ width: 32, height: 32, borderRadius: 10, fontWeight: 800 }}>{step.n}</span>
                        <div className="result-body">
                          <h3>{step.title}</h3>
                          <p>{step.desc}</p>
                        </div>
                        <button type="button" className="btn btn-outline btn-xs" onClick={() => setTab(step.tab as AdminTab)}>{step.action} <ArrowRight size={12} /></button>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="admin-panel">
                    <h3>Draft vs published</h3>
                    <div className="table-wrap" style={{ marginTop: 10 }}>
                      <table className="audit-table">
                        <thead><tr><th>Metric</th><th>Published (live)</th><th>Draft</th></tr></thead>
                        <tbody>
                          {[
                            ['Franchises', published.franchises.length, draft.franchises.length],
                            ['Published franchises', published.franchises.filter((f) => f.status === 'published').length, draft.franchises.filter((f) => f.status === 'published').length],
                            ['Orders', published.orders.length, draft.orders.length],
                            ['Works', published.works.length, draft.works.length],
                            ['Canonical episodes', published.episodes.length, draft.episodes.length],
                            ['Events', published.events.length, draft.events.length],
                            ['Anomalies', published.anomalies.length, draft.anomalies.length],
                            ['Sources', published.sources.length, draft.sources.length],
                          ].map(([label, live, staged]) => (
                            <tr key={String(label)}>
                              <td>{label}</td>
                              <td className="tabular">{live}</td>
                              <td className="tabular" style={{ color: live !== staged ? 'var(--accent-2)' : undefined, fontWeight: 800 }}>{staged}{live !== staged ? ' *' : ''}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12, alignItems: 'center' }}>
                      <span className={`tag ${hasDraftChanges ? 'tag-warm' : 'tag-accent'}`}>{hasDraftChanges ? 'Draft differs from live catalog' : 'No unpublished changes'}</span>
                      {pendingPublished > 0 && <span className="tag tag-warm">{pendingPublished} franchise(s) still in draft status</span>}
                      <button type="button" className="btn btn-outline btn-xs" style={{ marginLeft: 'auto' }} onClick={() => setTab('publish')}>Review &amp; publish <ArrowRight size={12} /></button>
                    </div>
                  </div>

                  <div className="admin-panel">
                    <h3>Recent activity</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                      {draft.revisions.slice(0, 3).map((revision) => (
                        <div key={revision.id} className="inset" style={{ padding: '9px 11px' }}>
                          <strong style={{ fontSize: 12.5 }}>{revision.message}</strong>
                          <div className="faint" style={{ fontSize: 11.5 }}>{new Date(revision.at).toLocaleString()} · {revision.stats}</div>
                        </div>
                      ))}
                      {draft.revisions.length === 0 && <div className="faint" style={{ fontSize: 12.5 }}>No revisions yet. A revision snapshot is created every time you publish.</div>}
                      {draft.importHistory.slice(0, 3).map((record) => (
                        <div key={record.id} className="inset" style={{ padding: '9px 11px' }}>
                          <strong style={{ fontSize: 12.5 }}>Import · {record.sourceName}</strong>
                          <div className="faint" style={{ fontSize: 11.5 }}>{new Date(record.at).toLocaleString()} · {record.summary}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="admin-panel">
                <h3>Catalog summary</h3>
                <p className="muted" style={{ marginTop: 6, fontSize: 12.5 }}>Draft: {summarizeCatalog(draft)} · Published: {summarizeCatalog(published)}</p>
                <div className="chip-row" style={{ marginTop: 10 }}>
                  <span className="tag">World-building: {draft.universes.length} universes · {draft.continuities.length} continuity nodes · {draft.eras.length} eras · {draft.events.length} events · {draft.relationships.length} relationships</span>
                  <span className="tag">User data is separate from catalog backups · {stats.revisions} saved revisions</span>
                </div>
              </div>
            </>
          )}

          {tab === 'franchises' && (
            <>
              <div className="admin-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div>
                    <div className="eyebrow">Franchise management</div>
                    <h2>Create and manage franchises</h2>
                    <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, maxWidth: '80ch' }}>
                      A franchise is pure data: name, theme, status, era labels and mode links. Creating one here adds it to the draft with a default primary universe and continuity root. No application code changes are required.
                    </p>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => resetFranchiseForm()}><Plus size={14} /> New franchise form</button>
                </div>

                <div className="admin-list" style={{ marginTop: 14, maxHeight: 430 }}>
                  {draft.franchises.map((franchise) => (
                    <div key={franchise.id} className={`admin-list-item ${editingFranchiseId === franchise.id ? 'selected' : ''}`} style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      <span className="dot" style={{ color: franchise.accent, marginTop: 6 }} />
                      <div style={{ minWidth: 180, flex: '1 1 240px' }}>
                        <div style={{ fontWeight: 800, fontSize: 13 }}>{franchise.name} <span className="faint mono" style={{ fontWeight: 600 }}>· {franchise.slug}</span></div>
                        <div className="faint" style={{ fontSize: 11.5 }}>
                          {franchise.id} · {draft.orders.filter((o) => o.franchiseId === franchise.id).length} orders · {draft.works.filter((w) => w.franchiseId === franchise.id).length} works · {draft.episodes.filter((e) => draft.works.some((w) => w.id === e.workId && w.franchiseId === franchise.id)).length} episodes
                        </div>
                      </div>
                      <div className="chip-row" style={{ flex: 'none' }}>
                        <span className={`tag ${franchise.status === 'published' ? 'tag-accent' : franchise.status === 'upcoming' ? '' : 'tag-warm'}`}>{franchise.status}</span>
                        <button type="button" className="btn btn-xs btn-outline" onClick={() => quickStatus(franchise.id, 'published')} disabled={franchise.status === 'published'}>Publish</button>
                        <button type="button" className="btn btn-xs btn-outline" onClick={() => quickStatus(franchise.id, 'unpublished')} disabled={franchise.status === 'unpublished'}>Unpublish</button>
                        <button type="button" className="btn btn-xs btn-ghost" onClick={() => quickStatus(franchise.id, 'upcoming')} disabled={franchise.status === 'upcoming'}>Upcoming</button>
                        <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => startEditFranchise(franchise)} aria-label={`Edit ${franchise.name}`}><Save size={13} /></button>
                        <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => deleteFranchise(franchise)} aria-label={`Delete ${franchise.name}`}><Trash2 size={13} /></button>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="faint" style={{ fontSize: 11.5, marginTop: 8 }}>Status changes here are staged in the draft. They go live when you publish from the Publish tab. New franchises start as drafts until then.</p>
              </div>

              <div className="admin-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div>
                    <div className="eyebrow">{editingFranchiseId ? `Editing ${editingFranchiseId}` : 'New franchise'}</div>
                    <h3>{editingFranchiseId ? `Edit ${draft.franchises.find((f) => f.id === editingFranchiseId)?.name ?? 'franchise'}` : 'Create a franchise'}</h3>
                  </div>
                  {editingFranchiseId && <button type="button" className="btn btn-ghost btn-sm" onClick={resetFranchiseForm}><X size={14} /> Cancel edit / new</button>}
                </div>
                <div className="form-grid" style={{ marginTop: 14 }}>
                  <div><label className="field-label" htmlFor="ff-name">Franchise name *</label><input id="ff-name" className="field" value={fForm.name} onChange={(event) => updateFForm({ name: event.target.value })} placeholder="e.g. Marvel Cinematic Universe" /></div>
                  <div><label className="field-label" htmlFor="ff-slug">URL slug (optional)</label><input id="ff-slug" className="field" value={fForm.slug} onChange={(event) => updateFForm({ slug: event.target.value })} placeholder="Generated from name if blank" /></div>
                  <div><label className="field-label" htmlFor="ff-short">Short name</label><input id="ff-short" className="field" value={fForm.shortName} onChange={(event) => updateFForm({ shortName: event.target.value })} placeholder="Shown on cards and nodes" /></div>
                  <div><label className="field-label" htmlFor="ff-tag">Tagline</label><input id="ff-tag" className="field" value={fForm.tagline} onChange={(event) => updateFForm({ tagline: event.target.value })} /></div>
                  <div className="span-2"><label className="field-label" htmlFor="ff-desc">Description</label><textarea id="ff-desc" className="field" rows={3} value={fForm.description} onChange={(event) => updateFForm({ description: event.target.value })} /></div>
                  <div><label className="field-label" htmlFor="ff-accent">Primary accent</label><input id="ff-accent" className="field" type="color" value={fForm.accent} onChange={(event) => updateFForm({ accent: event.target.value })} style={{ padding: 4, height: 42 }} /></div>
                  <div><label className="field-label" htmlFor="ff-accent2">Secondary accent</label><input id="ff-accent2" className="field" type="color" value={fForm.accent2} onChange={(event) => updateFForm({ accent2: event.target.value })} style={{ padding: 4, height: 42 }} /></div>
                  <div><label className="field-label" htmlFor="ff-tint">Card background tint</label><input id="ff-tint" className="field" type="color" value={fForm.tint} onChange={(event) => updateFForm({ tint: event.target.value })} style={{ padding: 4, height: 42 }} /></div>
                  <div>
                    <label className="field-label" htmlFor="ff-status">Status</label>
                    <select id="ff-status" className="field" value={fForm.status} onChange={(event) => updateFForm({ status: event.target.value as FranchiseStatus })} disabled={!editingFranchiseId}>
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="unpublished">Unpublished</option>
                      <option value="upcoming">Upcoming</option>
                    </select>
                    {!editingFranchiseId && <div className="field-hint">New franchises start as drafts. Use the list above to publish/unpublish after creating.</div>}
                  </div>
                  <div><label className="field-label" htmlFor="ff-era">Era label</label><input id="ff-era" className="field" value={fForm.eraLabel} onChange={(event) => updateFForm({ eraLabel: event.target.value })} placeholder="E.g. Phases, Sagas, Historical eras, Year bands" /></div>
                  <div><label className="field-label" htmlFor="ff-universe">Universe label</label><input id="ff-universe" className="field" value={fForm.universeLabel} onChange={(event) => updateFForm({ universeLabel: event.target.value })} placeholder="E.g. Earths, Timelines, Universes" /></div>
                  <div className="span-2"><label className="field-label" htmlFor="ff-note">Continuity note</label><textarea id="ff-note" className="field" rows={2} value={fForm.continuityNote} onChange={(event) => updateFForm({ continuityNote: event.target.value })} placeholder="Explain how orders and continuities are handled for this franchise." /></div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                    <input type="checkbox" checked={fForm.featured} onChange={(event) => updateFForm({ featured: event.target.checked })} style={{ accentColor: 'var(--accent)' }} /> Feature on homepage
                  </label>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                  <button type="button" className="btn btn-primary" onClick={saveFranchise}><Save size={15} /> {editingFranchiseId ? 'Save franchise changes to draft' : 'Create franchise in draft'}</button>
                  {editingFranchiseId && <button type="button" className="btn btn-ghost btn-sm" onClick={resetFranchiseForm}>Cancel</button>}
                </div>
              </div>
            </>
          )}

          {tab === 'orders' && <AdminOrders />}
          {tab === 'imports' && <AdminImport />}
          {tab === 'lore' && <AdminLore />}
          {tab === 'content' && <AdminContent />}

          {tab === 'audit' && (
            <>
              <div className="admin-panel">
                <div className="eyebrow">Continuity &amp; data review</div>
                <h2>Audit queue</h2>
                <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, maxWidth: '86ch' }}>
                  Review missing metadata, malformed episode codes, duplicate candidates, editorial note rows, sequence gaps and continuity gaps. Marking an item resolved or ignored records your decision in the draft; it does not rewrite source rows.
                </p>
                <div className="chip-row" style={{ marginTop: 12 }}>
                  <span className="tag tag-warm">{stats.anomalies.open} open</span>
                  <span className="tag tag-accent">{stats.anomalies.resolved} resolved</span>
                  <span className="tag">{stats.anomalies.ignored} ignored</span>
                  <span className="tag">Total {draft.anomalies.length}</span>
                </div>
                <div className="explorer-toolbar" style={{ marginTop: 12 }}>
                  <div className="toolbar-group" role="group" aria-label="Filter by severity">
                    <span className="toolbar-label">Severity</span>
                    {(['all', 'error', 'warning', 'info'] as const).map((value) => (
                      <button key={value} type="button" className={`chip ${severityFilter === value ? 'active' : ''}`} onClick={() => setSeverityFilter(value)} aria-pressed={severityFilter === value}>{value}</button>
                    ))}
                  </div>
                  <div className="toolbar-group" role="group" aria-label="Filter by status">
                    <span className="toolbar-label">Status</span>
                    {(['all', 'open', 'resolved', 'ignored'] as const).map((value) => (
                      <button key={value} type="button" className={`chip ${statusFilter === value ? 'active' : ''}`} onClick={() => setStatusFilter(value)} aria-pressed={statusFilter === value}>{value}</button>
                    ))}
                  </div>
                  <div className="toolbar-spacer" />
                  <span className="faint" style={{ fontSize: 12 }}>{filteredAnomalies.length} shown</span>
                </div>
              </div>

              <div className="admin-panel">
                {filteredAnomalies.length === 0 ? (
                  <div className="chart-empty">No audit items match these filters.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="audit-table">
                      <thead><tr><th>ID</th><th>Severity</th><th>Code &amp; finding</th><th>Source</th><th>Status</th><th>Actions</th></tr></thead>
                      <tbody>
                        {filteredAnomalies.map((anomaly) => (
                          <tr key={anomaly.id}>
                            <td className="mono faint">{anomaly.id}</td>
                            <td><SeverityTag severity={anomaly.severity} /></td>
                            <td>
                              <span className="tag">{anomaly.code.replaceAll('_', ' ').toLowerCase()}</span>
                              <strong style={{ display: 'block', marginTop: 5, fontSize: 12.5 }}>{anomaly.message}</strong>
                              {anomaly.detail && <span className="muted" style={{ display: 'block', marginTop: 3, fontSize: 12, lineHeight: 1.5 }}>{anomaly.detail}</span>}
                              {anomaly.resolutionNote && <span className="faint" style={{ display: 'block', marginTop: 4, fontSize: 11.5 }}>Admin note: {anomaly.resolutionNote}</span>}
                            </td>
                            <td>
                              {anomaly.sourceSheet ? <span className="tag">{anomaly.sourceSheet}{anomaly.sourceRow ? ` · row ${anomaly.sourceRow}` : ''}</span> : <span className="faint">—</span>}
                              {anomaly.workId && <div className="faint" style={{ fontSize: 11, marginTop: 3 }}>{anomaly.workId}{anomaly.episodeId ? ` · ${anomaly.episodeId}` : ''}</div>}
                            </td>
                            <td><StatusTag status={anomaly.status} /></td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 136 }}>
                                {anomaly.status !== 'resolved' && <button type="button" className="btn btn-xs btn-outline" onClick={() => setAnomalyStatus(anomaly.id, 'resolved')}><CheckCircle2 size={12} /> Mark resolved</button>}
                                {anomaly.status !== 'ignored' && <button type="button" className="btn btn-xs btn-ghost" onClick={() => setAnomalyStatus(anomaly.id, 'ignored')}>Ignore</button>}
                                {anomaly.status !== 'open' && <button type="button" className="btn btn-xs btn-ghost" onClick={() => setAnomalyStatus(anomaly.id, 'open')}><RotateCcw size={12} /> Reopen</button>}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'publish' && (
            <>
              <div className="admin-split">
                <div className="admin-panel">
                  <div className="eyebrow">Step 5</div>
                  <h3><Rocket size={17} style={{ display: 'inline', marginRight: 6 }} /> Publish draft</h3>
                  <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6 }}>
                    Publishing replaces the live catalog with this draft and saves a revision snapshot. Visitors immediately see the new data. {hasDraftChanges ? 'You have unpublished draft changes.' : 'The draft currently matches the live catalog.'}
                  </p>
                  <div style={{ marginTop: 12 }}>
                    <label className="field-label" htmlFor="publish-message">Revision message</label>
                    <input id="publish-message" className="field" value={publishMessage} onChange={(event) => setPublishMessage(event.target.value)} placeholder="Describe what changed (stored in revision history)" />
                  </div>
                  <div className="chip-row" style={{ marginTop: 10 }}>
                    <span className="tag">{draft.franchises.filter((f) => f.status === 'published').length} franchise(s) marked published</span>
                    <span className="tag tag-warm">{draft.franchises.filter((f) => f.status === 'draft' || f.status === 'unpublished').length} not published</span>
                  </div>
                  {draft.franchises.filter((f) => f.status === 'draft' || f.status === 'unpublished').length > 0 && (
                    <div className="inset" style={{ padding: '9px 11px', marginTop: 10, fontSize: 12.5, color: 'var(--warning)' }}>
                      Not yet public: {draft.franchises.filter((f) => f.status === 'draft' || f.status === 'unpublished').map((f) => f.name).join(', ')}. Change status in the Franchises tab before publishing if they should go live.
                    </div>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    <button type="button" className="btn btn-primary" onClick={handlePublish}><Rocket size={15} /> Publish draft to live catalog</button>
                    {previewDraft ? (
                      <button type="button" className="btn btn-outline" onClick={() => setPreviewDraft(false)}><X size={15} /> Exit preview mode</button>
                    ) : (
                      <button type="button" className="btn btn-outline" onClick={previewDraftNow}><Eye size={15} /> Preview draft on site</button>
                    )}
                  </div>
                </div>

                <div className="admin-panel">
                  <div className="eyebrow">Safety</div>
                  <h3>Backups &amp; restore</h3>
                  <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6 }}>
                    Backups include the published catalog, draft catalog and user profiles. Keep them somewhere safe; restoring replaces all three in this browser.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        downloadTextFile(`flocksaga-backup-${new Date().toISOString().slice(0, 10)}.json`, exportBackup());
                        notify('Full backup downloaded as JSON', 'success');
                      }}
                    >
                      <Download size={14} /> Export full backup
                    </button>
                    <input ref={backupInputRef} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={(event) => { void handleRestoreBackupFile(event.target.files?.[0]); event.target.value = ''; }} />
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => backupInputRef.current?.click()}><Upload size={14} /> Restore backup file</button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        if (window.confirm('Reset the DRAFT catalog to the shipped Arrowverse seed? Uploaded posters, admin-created data and draft-only edits are lost. The live catalog stays unchanged until you publish.')) {
                          resetDraftFromSeed();
                          notify('Draft reset to shipped seed. Publish to replace the live catalog.', 'info');
                        }
                      }}
                    >
                      <RotateCcw size={14} /> Reset draft to shipped seed
                    </button>
                  </div>
                  <div className="inset" style={{ padding: '9px 11px', marginTop: 12, fontSize: 12, color: 'var(--muted)', lineHeight: 1.55 }}>
                    Backup format: <span className="mono">flocksaga-backup</span> v1. It includes IndexedDB-stored user progress and preferences. Progress-only exports are available on My Progress.
                  </div>
                </div>
              </div>

              <div className="admin-panel">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div className="eyebrow">History</div>
                    <h3><History size={17} style={{ display: 'inline', marginRight: 6 }} /> Revision history ({draft.revisions.length})</h3>
                  </div>
                  <span className="faint" style={{ fontSize: 12 }}>Up to 8 snapshots are kept in the draft.</span>
                </div>
                {draft.revisions.length === 0 ? (
                  <div className="chart-empty">No revisions yet. Publish the draft once to create the first snapshot; later publishes and restores appear here.</div>
                ) : (
                  <div className="table-wrap" style={{ marginTop: 10 }}>
                    <table className="audit-table">
                      <thead><tr><th>When</th><th>Message</th><th>Stats</th><th>Actions</th></tr></thead>
                      <tbody>
                        {draft.revisions.map((revision) => (
                          <tr key={revision.id}>
                            <td className="faint">{new Date(revision.at).toLocaleString()}</td>
                            <td><strong style={{ fontSize: 12.5 }}>{revision.message}</strong></td>
                            <td>{revision.stats}</td>
                            <td>
                              <div className="chip-row">
                                <button type="button" className="btn btn-xs btn-outline" onClick={() => handleRestoreRevision(revision.id)}>Restore to draft</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="admin-panel">
                <div className="eyebrow">Published catalog</div>
                <h3>Live snapshot</h3>
                <p className="muted" style={{ marginTop: 6, fontSize: 12.5, lineHeight: 1.55 }}>Published at {new Date(published.generatedAt).toLocaleString()} with {published.franchises.filter((f) => f.status === 'published').length} live franchise(s), {published.orders.length} orders and {published.episodes.length} episodes. Unpublishing a franchise is staged in the Franchises tab and takes effect on the next publish.</p>
              </div>
            </>
          )}

          <div className="faint" style={{ fontSize: 11.5, padding: '4px 2px 12px', display: 'flex', gap: 8, alignItems: 'center' }}>
            <Database size={13} /> Admin Dashboard · FlockSaga ChronoFlock · All edits remain in this browser until exported.
          </div>
        </div>
      </div>
    </div>
  );
}
