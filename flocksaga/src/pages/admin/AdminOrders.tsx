import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Edit3, ListPlus, Plus, Save, Trash2, X } from 'lucide-react';
import { useApp } from '../../state/AppStore';
import { formatEntryTitle, getCatalogIndex, pad2 } from '../../lib/catalog';
import type { EntryKind, OrderEntry, TimelineLevel, TimelineModeKey, WatchOrder } from '../../types';

const MODE_KEYS: Array<{ key: TimelineModeKey; label: string }> = [
  { key: 'release', label: 'Release Order' },
  { key: 'chronological', label: 'Chronological Order' },
  { key: 'recommended', label: 'Recommended Watch Order' },
  { key: 'complete-multiverse', label: 'Complete Multiverse Order' },
  { key: 'main-canon', label: 'Main Canon Order' },
  { key: 'episodic', label: 'Episodic Order' },
  { key: 'essential', label: 'Essential Watch Order' },
  { key: 'crossover', label: 'Crossover Order' },
  { key: 'character', label: 'Character Order' },
  { key: 'custom', label: 'Custom User Order' },
  { key: 'alternate', label: 'Alternate Universe Order' },
  { key: 'era', label: 'Phase / Saga / Era Order' },
];

const ENTRY_KINDS: Array<{ value: EntryKind; label: string }> = [
  { value: 'episode-range', label: 'Episode range' },
  { value: 'single-episode', label: 'Single episode' },
  { value: 'season-range', label: 'Season range' },
  { value: 'season', label: 'Whole season' },
  { value: 'work', label: 'Whole work' },
  { value: 'comic-issue-range', label: 'Comic issue range' },
  { value: 'note', label: 'Editorial note (not watchable)' },
];

const LEVELS: Array<{ value: TimelineLevel; label: string }> = [
  { value: 'beginner', label: 'Beginner path' },
  { value: 'complete', label: 'Complete path' },
  { value: 'reference', label: 'Reference' },
];

const CERTAINTIES = ['editorial', 'release', 'confirmed', 'derived', 'unconfirmed'] as const;
const PAGE_SIZE = 50;

function makeSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'order';
}

function EntryEditor({
  franchiseId,
  initial,
  order,
  onCancel,
  onSave,
}: {
  franchiseId: string;
  initial?: OrderEntry;
  order: WatchOrder;
  onCancel: () => void;
  onSave: (entry: Omit<OrderEntry, 'id' | 'position'>) => void;
}) {
  const { draft } = useApp();
  const works = draft.works.filter((work) => work.franchiseId === franchiseId).sort((a, b) => a.title.localeCompare(b.title));
  const eras = draft.eras.filter((era) => era.franchiseId === franchiseId).sort((a, b) => a.order - b.order);
  const universes = draft.universes.filter((universe) => universe.franchiseId === franchiseId);
  const initialWork = initial?.workId ? draft.works.find((work) => work.id === initial.workId) : undefined;
  const [entryKind, setEntryKind] = useState<EntryKind>(initial?.entryKind ?? 'episode-range');
  const [workId, setWorkId] = useState(initial?.workId ?? (works[0]?.id ?? ''));
  const [workTitleRaw, setWorkTitleRaw] = useState(initial?.workTitleRaw ?? initialWork?.title ?? works[0]?.title ?? '');
  const [productionTypeRaw, setProductionTypeRaw] = useState(initial?.productionTypeRaw ?? '');
  const [yearLabel, setYearLabel] = useState(initial?.yearLabel ?? order.entries[0]?.yearLabel ?? eras[0]?.name ?? 'Year One');
  const [eraId, setEraId] = useState(initial?.eraId ?? '');
  const [seasonNumber, setSeasonNumber] = useState(initial?.seasonNumber !== undefined ? String(initial.seasonNumber) : '');
  const [seasonEndNumber, setSeasonEndNumber] = useState(initial?.seasonEndNumber !== undefined ? String(initial.seasonEndNumber) : '');
  const [episodeStart, setEpisodeStart] = useState(initial?.episodeStart !== undefined ? String(initial.episodeStart) : '');
  const [episodeEnd, setEpisodeEnd] = useState(initial?.episodeEnd !== undefined ? String(initial.episodeEnd) : '');
  const [episodeLabelRaw, setEpisodeLabelRaw] = useState(initial?.episodeLabelRaw ?? '');
  const [issueStart, setIssueStart] = useState(initial?.issueStart !== undefined ? String(initial.issueStart) : '');
  const [issueEnd, setIssueEnd] = useState(initial?.issueEnd !== undefined ? String(initial.issueEnd) : '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [universeId, setUniverseId] = useState(initial?.universeId ?? '');
  const [certainty, setCertainty] = useState(initial?.certainty ?? 'editorial');
  const [error, setError] = useState<string | null>(null);

  const selectWork = (nextWorkId: string) => {
    setWorkId(nextWorkId);
    const work = draft.works.find((item) => item.id === nextWorkId);
    if (work) {
      setWorkTitleRaw(work.title);
      const hasEpisodes = draft.episodes.some((episode) => episode.workId === work.id);
      if (work.kind === 'comic' && entryKind !== 'note') setEntryKind(issueStart || issueEnd ? 'comic-issue-range' : 'work');
      else if (hasEpisodes && (entryKind === 'work' || entryKind === 'note')) setEntryKind('episode-range');
      else if (!hasEpisodes && entryKind !== 'note' && entryKind !== 'work' && entryKind !== 'comic-issue-range') setEntryKind('work');
    }
  };

  const save = () => {
    const work = workId ? draft.works.find((item) => item.id === workId) : undefined;
    if (entryKind === 'note') {
      if (!workTitleRaw.trim() && !note.trim()) {
        setError('A note entry needs a title or note text.');
        return;
      }
    } else if (!work && !workTitleRaw.trim()) {
      setError('Choose a work or enter a raw title.');
      return;
    }
    const season = seasonNumber === '' ? undefined : Number(seasonNumber);
    const seasonEnd = seasonEndNumber === '' ? undefined : Number(seasonEndNumber);
    const epStart = episodeStart === '' ? undefined : Number(episodeStart);
    const epEnd = episodeEnd === '' ? undefined : Number(episodeEnd);
    if (season !== undefined && (!Number.isFinite(season) || season < 0)) {
      setError('Season number must be zero or a positive integer.');
      return;
    }
    if (epStart !== undefined && epEnd !== undefined && epEnd < epStart) {
      setError('Episode range end must be greater than or equal to the start.');
      return;
    }
    const issueS = issueStart === '' ? undefined : Number(issueStart);
    const issueE = issueEnd === '' ? undefined : Number(issueEnd);
    let label = episodeLabelRaw.trim();
    if (!label && entryKind !== 'note') {
      if (epStart !== undefined) label = epEnd !== undefined && epEnd !== epStart ? `Ep ${epStart} - ${epEnd}` : `Ep ${epStart}`;
      else if (season !== undefined) label = seasonEnd !== undefined && seasonEnd !== season ? `Season ${season} - ${seasonEnd}` : `Season ${season}`;
      else if (issueS !== undefined) label = `Issue #${issueS}${issueE !== undefined && issueE !== issueS ? ` - #${issueE}` : ''}`;
    }
    const targetEraId = eraId || eras.find((era) => era.name.toLowerCase() === yearLabel.trim().toLowerCase())?.id;
    const episodeId =
      entryKind === 'single-episode' && work && season !== undefined && epStart !== undefined
        ? `${work.id}-s${pad2(season)}e${pad2(epStart)}`
        : undefined;
    const entry: Omit<OrderEntry, 'id' | 'position'> = {
      entryKind,
      yearLabel: yearLabel.trim() || 'Era not stated',
      yearInherited: false,
      eraId: targetEraId,
      workId: entryKind === 'note' ? undefined : work?.id ?? workId ?? undefined,
      workTitleRaw: workTitleRaw.trim() || work?.title || note.trim().slice(0, 80) || 'Note',
      productionTypeRaw: productionTypeRaw.trim() || undefined,
      seasonNumber: season,
      seasonEndNumber: seasonEnd,
      episodeStart: epStart,
      episodeEnd: entryKind === 'single-episode' ? epStart : epEnd,
      episodeId: episodeId && draft.episodes.some((episode) => episode.id === episodeId) ? episodeId : entryKind === 'single-episode' ? episodeId : undefined,
      episodeTitleRaw: initial?.episodeTitleRaw,
      airDateRaw: initial?.airDateRaw,
      episodeLabelRaw: label || undefined,
      issueStart: issueS,
      issueEnd: issueE,
      note: note.trim() || undefined,
      universeId: universeId || undefined,
      sourceSheet: initial?.sourceSheet ?? 'Admin edit',
      sourceRow: initial?.sourceRow ?? 0,
      certainty,
      flags: initial?.flags ?? (initial?.sourceSheet ? [] : ['ADMIN_ADDED']),
    };
    onSave(entry);
  };

  return (
    <div className="inset" style={{ padding: 16, marginTop: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginBottom: 10 }}>
        <strong style={{ fontSize: 13.5 }}>{initial ? `Edit entry #${initial.position}` : 'Add timeline entry'}</strong>
        <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={onCancel} aria-label="Close entry editor"><X size={14} /></button>
      </div>
      <div className="form-grid">
        <div>
          <label className="field-label" htmlFor="ee-kind">Entry kind</label>
          <select id="ee-kind" className="field" value={entryKind} onChange={(event) => setEntryKind(event.target.value as EntryKind)}>
            {ENTRY_KINDS.map((kind) => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="ee-work">Work</label>
          <select id="ee-work" className="field" value={workId} onChange={(event) => selectWork(event.target.value)} disabled={entryKind === 'note'}>
            <option value="">— No work / raw title —</option>
            {works.map((work) => <option key={work.id} value={work.id}>{work.title} ({work.kind})</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="ee-title">Raw title (preserved)</label>
          <input id="ee-title" className="field" value={workTitleRaw} onChange={(event) => setWorkTitleRaw(event.target.value)} placeholder="Workbook title or label" />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-type">Series / Film label</label>
          <input id="ee-type" className="field" value={productionTypeRaw} onChange={(event) => setProductionTypeRaw(event.target.value)} placeholder="Series, Film, Comic Book…" />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-year">Year / era label</label>
          <input id="ee-year" className="field" value={yearLabel} onChange={(event) => setYearLabel(event.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-era">Era link</label>
          <select id="ee-era" className="field" value={eraId} onChange={(event) => setEraId(event.target.value)}>
            <option value="">Auto-match era by label (or none)</option>
            {eras.map((era) => <option key={era.id} value={era.id}>{era.name}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="ee-season">Season number</label>
          <input id="ee-season" className="field" type="number" min={0} value={seasonNumber} onChange={(event) => setSeasonNumber(event.target.value)} placeholder="e.g. 3" />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-season-end">Season end (for season ranges)</label>
          <input id="ee-season-end" className="field" type="number" min={0} value={seasonEndNumber} onChange={(event) => setSeasonEndNumber(event.target.value)} placeholder="optional" />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-ep-start">Episode start</label>
          <input id="ee-ep-start" className="field" type="number" min={0} value={episodeStart} onChange={(event) => setEpisodeStart(event.target.value)} placeholder="e.g. 1" />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-ep-end">Episode end</label>
          <input id="ee-ep-end" className="field" type="number" min={0} value={episodeEnd} onChange={(event) => setEpisodeEnd(event.target.value)} placeholder="e.g. 23" />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-issue-start">Issue start (comics)</label>
          <input id="ee-issue-start" className="field" type="number" min={0} value={issueStart} onChange={(event) => setIssueStart(event.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-issue-end">Issue end (comics)</label>
          <input id="ee-issue-end" className="field" type="number" min={0} value={issueEnd} onChange={(event) => setIssueEnd(event.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-label">Raw episode / range label</label>
          <input id="ee-label" className="field" value={episodeLabelRaw} onChange={(event) => setEpisodeLabelRaw(event.target.value)} placeholder="Auto-generated from numbers when left blank" />
        </div>
        <div>
          <label className="field-label" htmlFor="ee-certainty">Certainty</label>
          <select id="ee-certainty" className="field" value={certainty} onChange={(event) => setCertainty(event.target.value as OrderEntry['certainty'])}>
            {CERTAINTIES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="ee-universe">Universe override</label>
          <select id="ee-universe" className="field" value={universeId} onChange={(event) => setUniverseId(event.target.value)}>
            <option value="">Use work's universe</option>
            {universes.map((universe) => <option key={universe.id} value={universe.id}>{universe.shortName || universe.name}</option>)}
          </select>
        </div>
        <div className="span-2">
          <label className="field-label" htmlFor="ee-note">Note (preserved / spoiler-free description)</label>
          <textarea id="ee-note" className="field" rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      </div>
      {error && <div style={{ color: 'var(--danger)', fontSize: 12.5, marginTop: 8 }}>{error}</div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <button type="button" className="btn btn-primary btn-sm" onClick={save}><Save size={14} /> {initial ? 'Save entry changes' : 'Add entry to order'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
        {initial && (
          <span className="faint" style={{ fontSize: 11.5, alignSelf: 'center' }}>
            Source reference preserved: {initial.sourceSheet}{initial.sourceRow ? ` row ${initial.sourceRow}` : ''}
          </span>
        )}
      </div>
    </div>
  );
}

export function AdminOrders() {
  const { draft, mutateDraft, notify } = useApp();
  const draftIndex = useMemo(() => getCatalogIndex(draft), [draft]);
  const [franchiseId, setFranchiseId] = useState<string>(draft.franchises[0]?.id ?? '');
  const franchise = draft.franchises.find((item) => item.id === franchiseId);
  const orders = useMemo(() => draft.orders.filter((order) => order.franchiseId === franchiseId), [draft.orders, franchiseId]);
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? '');
  const order = orders.find((item) => item.id === selectedOrderId);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<{ mode: 'add' | 'edit'; entry?: OrderEntry } | null>(null);

  const [newName, setNewName] = useState('');
  const [newModeKey, setNewModeKey] = useState<TimelineModeKey>('custom');
  const [newDescription, setNewDescription] = useState('');
  const [newLevel, setNewLevel] = useState<TimelineLevel>('complete');
  const [newKind, setNewKind] = useState<WatchOrder['orderKind']>('custom');

  useEffect(() => {
    if (!draft.franchises.some((item) => item.id === franchiseId)) setFranchiseId(draft.franchises[0]?.id ?? '');
  }, [draft.franchises, franchiseId]);

  useEffect(() => {
    if (!orders.some((item) => item.id === selectedOrderId)) {
      setSelectedOrderId(orders[0]?.id ?? '');
      setEditor(null);
    }
  }, [orders, selectedOrderId]);

  useEffect(() => {
    setPage(0);
    setEditor(null);
  }, [selectedOrderId, search, franchiseId]);

  const filteredEntries = useMemo(() => {
    if (!order) return [];
    const q = search.trim().toLowerCase();
    if (!q) return order.entries;
    return order.entries.filter((entry) => {
      const idx = formatEntryTitle(entry, draftIndex);
      return `${entry.position} ${idx} ${entry.workTitleRaw} ${entry.episodeLabelRaw ?? ''} ${entry.note ?? ''} ${entry.sourceRow}`.toLowerCase().includes(q);
    });
  }, [order, search, draftIndex]);
  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageEntries = filteredEntries.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const createOrder = () => {
    if (!franchise) return;
    if (!newName.trim()) {
      notify('Give the new order a name', 'warning');
      return;
    }
    const now = new Date().toISOString();
    const id = `order-${makeSlug(franchise.id)}-${makeSlug(newModeKey)}-${Date.now().toString(36)}`;
    const existingMode = franchise.modes.find((mode) => mode.key === newModeKey);
    if (existingMode && existingMode.orderId && !window.confirm(`Mode “${newModeKey}” is already linked to another order. Creating this order will re-link that mode to the new order. Continue?`)) return;
    mutateDraft((next) => {
      const target = next.franchises.find((item) => item.id === franchiseId);
      if (!target) return;
      const newOrder: WatchOrder = {
        id,
        franchiseId,
        modeKey: newModeKey,
        name: newName.trim(),
        description: newDescription.trim() || 'Custom watch order created in the Admin Dashboard.',
        orderKind: newKind,
        level: newLevel,
        createdAt: now,
        updatedAt: now,
        certainty: newKind === 'derived' ? 'derived' : newKind === 'episodic' ? 'release' : 'editorial',
        note: 'Created in Admin Dashboard. Add entries and publish when ready.',
        entries: [],
      };
      next.orders.push(newOrder);
      const config = {
        key: newModeKey,
        label: newName.trim(),
        description: newOrder.description,
        enabled: true,
        level: newLevel,
        orderId: id,
        note: undefined,
      };
      const index = target.modes.findIndex((mode) => mode.key === newModeKey);
      if (index >= 0) target.modes[index] = config;
      else target.modes.push(config);
      target.updatedAt = now;
    });
    setSelectedOrderId(id);
    setNewName('');
    setNewDescription('');
    notify(`Order “${newName.trim()}” created with mode “${newModeKey}”. Add entries below.`, 'success');
  };

  const deleteOrder = () => {
    if (!order) return;
    if (!window.confirm(`Delete order “${order.name}” and remove its mode link? This only changes the draft until you publish.`)) return;
    mutateDraft((next) => {
      next.orders = next.orders.filter((item) => item.id !== order.id);
      const target = next.franchises.find((item) => item.id === order.franchiseId);
      if (target) {
        target.modes = target.modes.filter((mode) => mode.orderId !== order.id);
        target.updatedAt = new Date().toISOString();
      }
    });
    notify('Order removed from draft', 'info');
  };

  const updateOrderField = (patch: Partial<Pick<WatchOrder, 'name' | 'description' | 'level' | 'orderKind' | 'certainty' | 'note'>>) => {
    if (!order) return;
    mutateDraft((next) => {
      const target = next.orders.find((item) => item.id === order.id);
      if (!target) return;
      Object.assign(target, patch, { updatedAt: new Date().toISOString() });
      const franchiseTarget = next.franchises.find((item) => item.id === target.franchiseId);
      const mode = franchiseTarget?.modes.find((item) => item.orderId === target.id);
      if (mode) {
        if (patch.name) mode.label = patch.name;
        if (patch.description) mode.description = patch.description;
        if (patch.level) mode.level = patch.level;
      }
    });
  };

  const moveEntry = (entryId: string, direction: -1 | 1) => {
    if (!order) return;
    mutateDraft((next) => {
      const target = next.orders.find((item) => item.id === order.id);
      if (!target) return;
      const index = target.entries.findIndex((entry) => entry.id === entryId);
      const swapWith = index + direction;
      if (index < 0 || swapWith < 0 || swapWith >= target.entries.length) return;
      [target.entries[index], target.entries[swapWith]] = [target.entries[swapWith], target.entries[index]];
      target.entries.forEach((entry, entryIndex) => {
        entry.position = entryIndex + 1;
      });
      target.updatedAt = new Date().toISOString();
    });
  };

  const deleteEntry = (entry: OrderEntry) => {
    if (!order) return;
    if (!window.confirm(`Delete entry #${entry.position} “${entry.workTitleRaw || entry.workId}” from this order?`)) return;
    mutateDraft((next) => {
      const target = next.orders.find((item) => item.id === order.id);
      if (!target) return;
      target.entries = target.entries.filter((item) => item.id !== entry.id);
      target.entries.forEach((item, index) => {
        item.position = index + 1;
      });
      target.updatedAt = new Date().toISOString();
    });
    setEditor(null);
    notify('Entry removed from order', 'info');
  };

  const saveEntry = (fields: Omit<OrderEntry, 'id' | 'position'>) => {
    if (!order) return;
    const now = new Date().toISOString();
    mutateDraft((next) => {
      const target = next.orders.find((item) => item.id === order.id);
      if (!target) return;
      if (editor?.mode === 'edit' && editor.entry) {
        const index = target.entries.findIndex((item) => item.id === editor.entry!.id);
        if (index >= 0) target.entries[index] = { ...target.entries[index], ...fields };
      } else {
        const id = `entry-admin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
        target.entries.push({ ...fields, id, position: target.entries.length + 1 });
      }
      target.entries.forEach((item, idx) => {
        item.position = idx + 1;
      });
      target.updatedAt = now;
    });
    notify(editor?.mode === 'edit' ? 'Entry updated in draft' : 'Entry added to order', 'success');
    setEditor(null);
  };

  // Default mode key suggestion when franchise changes.
  useEffect(() => {
    const used = new Set(franchise?.modes.map((mode) => mode.key) ?? []);
    const firstUnused = MODE_KEYS.find((mode) => !used.has(mode.key));
    setNewModeKey(firstUnused?.key ?? 'custom');
  }, [franchiseId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="admin-content">
      <div className="admin-panel">
        <div className="eyebrow">Franchise management</div>
        <h2>Watch orders &amp; timeline entries</h2>
        <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, maxWidth: '86ch' }}>
          Create custom watch orders, add episode ranges, edit preserved notes and certainty, reorder entries and keep source sheet rows untouched. Changes go to the draft catalog and are visible in preview immediately.
        </p>
        <div className="form-grid" style={{ marginTop: 14 }}>
          <div>
            <label className="field-label" htmlFor="ord-franchise">Franchise</label>
            <select id="ord-franchise" className="field" value={franchiseId} onChange={(event) => { setFranchiseId(event.target.value); setSelectedOrderId(''); }}>
              {draft.franchises.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.status})</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="ord-existing">Existing order ({orders.length})</label>
            <select id="ord-existing" className="field" value={selectedOrderId} onChange={(event) => setSelectedOrderId(event.target.value)}>
              {orders.length === 0 && <option value="">No orders yet</option>}
              {orders.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.modeKey} · {item.entries.length} entries</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="admin-panel">
        <h3><Plus size={16} style={{ display: 'inline', marginRight: 6 }} /> Create a custom watch order</h3>
        <div className="form-grid" style={{ marginTop: 12 }}>
          <div>
            <label className="field-label" htmlFor="new-order-name">Order name</label>
            <input id="new-order-name" className="field" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. Arrowverse Essentials" />
          </div>
          <div>
            <label className="field-label" htmlFor="new-order-mode">Mode key</label>
            <select id="new-order-mode" className="field" value={newModeKey} onChange={(event) => setNewModeKey(event.target.value as TimelineModeKey)}>
              {MODE_KEYS.map((mode) => {
                const used = franchise?.modes.some((item) => item.key === mode.key);
                return <option key={mode.key} value={mode.key}>{mode.label} ({mode.key}){used ? ' — in use, will re-link' : ''}</option>;
              })}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="new-order-kind">Order kind</label>
            <select id="new-order-kind" className="field" value={newKind} onChange={(event) => setNewKind(event.target.value as WatchOrder['orderKind'])}>
              <option value="custom">Custom</option>
              <option value="curated">Curated (editorial)</option>
              <option value="derived">Derived</option>
              <option value="reference">Reference</option>
              <option value="episodic">Episodic</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="new-order-level">Viewing level</label>
            <select id="new-order-level" className="field" value={newLevel} onChange={(event) => setNewLevel(event.target.value as TimelineLevel)}>
              {LEVELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>
          <div className="span-2">
            <label className="field-label" htmlFor="new-order-desc">Description</label>
            <input id="new-order-desc" className="field" value={newDescription} onChange={(event) => setNewDescription(event.target.value)} placeholder="What is this order for? Who should use it?" />
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button type="button" className="btn btn-primary" onClick={createOrder} disabled={!franchise}><Plus size={15} /> Create order in draft</button>
        </div>
      </div>

      {order && (
        <div className="admin-panel">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 420px', minWidth: 0 }}>
              <div className="eyebrow">Editing order · {order.id}</div>
              <div className="form-grid" style={{ marginTop: 8 }}>
                <div className="span-2">
                  <label className="field-label" htmlFor="edit-order-name">Order name</label>
                  <input id="edit-order-name" className="field" value={order.name} onChange={(event) => updateOrderField({ name: event.target.value })} />
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-order-level">Viewing level</label>
                  <select id="edit-order-level" className="field" value={order.level} onChange={(event) => updateOrderField({ level: event.target.value as TimelineLevel })}>
                    {LEVELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-order-kind">Order kind</label>
                  <select id="edit-order-kind" className="field" value={order.orderKind} onChange={(event) => updateOrderField({ orderKind: event.target.value as WatchOrder['orderKind'] })}>
                    <option value="custom">Custom</option>
                    <option value="curated">Curated</option>
                    <option value="derived">Derived</option>
                    <option value="reference">Reference</option>
                    <option value="episodic">Episodic</option>
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-order-certainty">Certainty</label>
                  <select id="edit-order-certainty" className="field" value={order.certainty} onChange={(event) => updateOrderField({ certainty: event.target.value as WatchOrder['certainty'] })}>
                    {CERTAINTIES.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">Mode key</label>
                  <div className="field mono" style={{ display: 'flex', alignItems: 'center' }}>{order.modeKey}</div>
                </div>
                <div className="span-2">
                  <label className="field-label" htmlFor="edit-order-desc">Description</label>
                  <input id="edit-order-desc" className="field" value={order.description} onChange={(event) => updateOrderField({ description: event.target.value })} />
                </div>
                <div className="span-2">
                  <label className="field-label" htmlFor="edit-order-note">Order note</label>
                  <input id="edit-order-note" className="field" value={order.note ?? ''} onChange={(event) => updateOrderField({ note: event.target.value || undefined })} placeholder="Shown in Watch Orders and Explorer" />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 'none' }}>
              <span className="tag tag-accent">{order.entries.length} entries</span>
              <span className="tag">{order.sourceSheet ?? 'No source sheet'}</span>
              <span className="tag">{order.orderKind} order</span>
              <button type="button" className="btn btn-danger btn-sm" onClick={deleteOrder}><Trash2 size={14} /> Delete order</button>
            </div>
          </div>

          <hr className="hairline" style={{ margin: '16px 0' }} />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3>Entries ({filteredEntries.length}{search ? ` of ${order.entries.length}` : ''})</h3>
              <div className="field-hint">Position numbers are renumbered automatically after adding, deleting or reordering.</div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <input className="field" style={{ width: 220, minHeight: 36 }} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter entries…" aria-label="Filter order entries" />
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ mode: 'add' })}><ListPlus size={14} /> Add entry / episode range</button>
            </div>
          </div>

          {editor && (
            <EntryEditor
              key={editor.entry?.id ?? 'new'}
              franchiseId={franchiseId}
              order={order}
              initial={editor.entry}
              onCancel={() => setEditor(null)}
              onSave={saveEntry}
            />
          )}

          {filteredEntries.length === 0 ? (
            <div className="chart-empty">{order.entries.length === 0 ? 'This order has no entries yet. Use “Add entry / episode range” to build it, or import rows in the Imports tab.' : 'No entries match that filter.'}</div>
          ) : (
            <>
              <div className="admin-list" style={{ marginTop: 12, maxHeight: 520 }}>
                {pageEntries.map((entry) => {
                  const idx = order.entries.findIndex((item) => item.id === entry.id);
                  return (
                    <div key={entry.id} className={`admin-list-item ${editor?.entry?.id === entry.id ? 'selected' : ''}`} style={{ alignItems: 'flex-start' }}>
                      <span className="mono faint" style={{ minWidth: 30, textAlign: 'right', paddingTop: 2 }}>{entry.position}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: 12.5 }} className="clamp-2">{formatEntryTitle(entry, draftIndex)}</div>
                        <div className="faint" style={{ fontSize: 11.5, marginTop: 2 }}>
                          {entry.yearLabel}{entry.yearInherited ? ' (inherited)' : ''} · {entry.entryKind.replaceAll('-', ' ')} · {entry.sourceSheet}{entry.sourceRow ? ` r${entry.sourceRow}` : ''} · {entry.certainty}
                        </div>
                      </div>
                      <div className="admin-row-actions">
                        <button type="button" className="btn btn-icon btn-xs btn-ghost" disabled={idx <= 0} onClick={() => moveEntry(entry.id, -1)} aria-label={`Move entry ${entry.position} up`}><ArrowUp size={13} /></button>
                        <button type="button" className="btn btn-icon btn-xs btn-ghost" disabled={idx >= order.entries.length - 1} onClick={() => moveEntry(entry.id, 1)} aria-label={`Move entry ${entry.position} down`}><ArrowDown size={13} /></button>
                        <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => setEditor({ mode: 'edit', entry })} aria-label={`Edit entry ${entry.position}`}><Edit3 size={13} /></button>
                        <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => deleteEntry(entry)} aria-label={`Delete entry ${entry.position}`}><Trash2 size={13} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
                <span className="faint" style={{ fontSize: 11.5 }}>
                  Page {safePage + 1} of {pageCount} · showing {pageEntries.length} of {filteredEntries.length} filtered entries
                </span>
                <div className="chip-row">
                  <button type="button" className="chip" disabled={safePage === 0} onClick={() => setPage((prev) => Math.max(0, prev - 1))}>Previous</button>
                  <button type="button" className="chip" disabled={safePage >= pageCount - 1} onClick={() => setPage((prev) => Math.min(pageCount - 1, prev + 1))}>Next</button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
