import { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Edit3, Globe2, Link2, Plus, Save, Trash2, X, Zap } from 'lucide-react';
import { useApp } from '../../state/AppStore';
import { formatEpisodeCode, pad2 } from '../../lib/catalog';
import type { Continuity, CrossoverEvent, Era, EventEpisodeRef, Relationship, TimelineLevel, Universe } from '../../types';

const UNIVERSE_KINDS: Universe['kind'][] = ['primary', 'alternate', 'adjacent', 'legacy', 'unclassified'];
const CERTAINTIES = ['editorial', 'release', 'confirmed', 'derived', 'unconfirmed'] as const;
const REL_TYPES: Relationship['type'][] = ['bridge', 'split', 'alternate', 'legacy', 'disputed', 'crossover'];

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

function uniqueId(base: string, ids: Set<string>): string {
  let result = base;
  let n = 2;
  while (ids.has(result)) {
    result = `${base}-${n}`;
    n += 1;
  }
  return result;
}

export function AdminLore() {
  const { draft, mutateDraft, notify } = useApp();
  const [franchiseId, setFranchiseId] = useState(draft.franchises[0]?.id ?? '');
  const franchise = draft.franchises.find((item) => item.id === franchiseId);
  useEffect(() => {
    if (!draft.franchises.some((item) => item.id === franchiseId)) setFranchiseId(draft.franchises[0]?.id ?? '');
  }, [draft.franchises, franchiseId]);

  const universes = useMemo(() => draft.universes.filter((item) => item.franchiseId === franchiseId), [draft.universes, franchiseId]);
  const eras = useMemo(() => draft.eras.filter((item) => item.franchiseId === franchiseId).sort((a, b) => a.order - b.order), [draft.eras, franchiseId]);
  const relationships = useMemo(() => draft.relationships.filter((item) => item.franchiseId === franchiseId), [draft.relationships, franchiseId]);
  const events = useMemo(() => draft.events.filter((item) => item.franchiseId === franchiseId).sort((a, b) => a.order - b.order), [draft.events, franchiseId]);
  const works = useMemo(() => draft.works.filter((item) => item.franchiseId === franchiseId).sort((a, b) => a.title.localeCompare(b.title)), [draft.works, franchiseId]);
  const continuities = useMemo(() => draft.continuities.filter((item) => item.franchiseId === franchiseId), [draft.continuities, franchiseId]);

  // Universe form
  const [universeEditId, setUniverseEditId] = useState<string | null>(null);
  const [uName, setUName] = useState('');
  const [uShort, setUShort] = useState('');
  const [uKind, setUKind] = useState<Universe['kind']>('alternate');
  const [uColor, setUColor] = useState('#5aa7ff');
  const [uCertainty, setUCertainty] = useState<Universe['certainty']>('editorial');
  const [uDescription, setUDescription] = useState('');
  const [uEvidence, setUEvidence] = useState('');
  const [uOrbit, setUOrbit] = useState('0, 0, 0');

  useEffect(() => {
    setUniverseEditId(null);
    setEventEditId(null);
  }, [franchiseId]);

  const resetUniverseForm = () => {
    setUniverseEditId(null);
    setUName('');
    setUShort('');
    setUKind('alternate');
    setUColor('#5aa7ff');
    setUCertainty('editorial');
    setUDescription('');
    setUEvidence('');
    setUOrbit('0, 0, 0');
  };

  const startEditUniverse = (universe: Universe) => {
    setUniverseEditId(universe.id);
    setUName(universe.name);
    setUShort(universe.shortName);
    setUKind(universe.kind);
    setUColor(universe.color);
    setUCertainty(universe.certainty);
    setUDescription(universe.description);
    setUEvidence(universe.evidence.join('\n'));
    setUOrbit(`${universe.orbit.x}, ${universe.orbit.y}, ${universe.orbit.z}`);
  };

  const saveUniverse = () => {
    if (!franchise) return;
    if (!uName.trim()) {
      notify('Universe name is required', 'warning');
      return;
    }
    const [ox, oy, oz] = uOrbit.split(',').map((part) => Number(part.trim()));
    const orbit = { x: Number.isFinite(ox) ? ox : 0, y: Number.isFinite(oy) ? oy : 0, z: Number.isFinite(oz) ? oz : 0 };
    const evidence = uEvidence.split('\n').map((line) => line.trim()).filter(Boolean);
    mutateDraft((next) => {
      if (universeEditId) {
        const target = next.universes.find((item) => item.id === universeEditId);
        if (target) {
          Object.assign(target, {
            name: uName.trim(),
            shortName: uShort.trim() || uName.trim(),
            kind: uKind,
            color: uColor,
            certainty: uCertainty,
            description: uDescription.trim() || 'Administrator-defined universe.',
            evidence: evidence.length ? evidence : ['Defined by an administrator.'],
            orbit,
          });
        }
      } else {
        const newId = uniqueId(`universe-${slug(franchise.id)}-${slug(uName)}`, new Set(next.universes.map((item) => item.id)));
        const universe: Universe = {
          id: newId,
          franchiseId,
          name: uName.trim(),
          shortName: uShort.trim() || uName.trim(),
          kind: uKind,
          color: uColor,
          certainty: uCertainty,
          description: uDescription.trim() || 'Administrator-defined universe.',
          evidence: evidence.length ? evidence : ['Defined by an administrator.'],
          sourceRefs: [],
          orbit,
        };
        next.universes.push(universe);
      }
    });
    notify(universeEditId ? 'Universe updated in draft' : 'Universe added to draft', 'success');
    resetUniverseForm();
  };

  const deleteUniverse = (universe: Universe) => {
    const used = works.filter((work) => work.universeId === universe.id).length;
    if (!window.confirm(`Delete universe “${universe.name}”?${used ? ` ${used} work(s) currently reference it and will fall back to the first available universe in some views.` : ''} Relationships using it will also be removed.`)) return;
    mutateDraft((next) => {
      next.universes = next.universes.filter((item) => item.id !== universe.id);
      next.relationships = next.relationships.filter((item) => item.fromUniverseId !== universe.id && item.toUniverseId !== universe.id);
      next.fractures = next.fractures.filter((item) => item.fromUniverseId !== universe.id && item.toUniverseId !== universe.id);
      for (const work of next.works) {
        if (work.universeId === universe.id) {
          const fallback = next.universes.find((item) => item.franchiseId === work.franchiseId);
          if (fallback) work.universeId = fallback.id;
        }
      }
    });
    notify('Universe removed from draft', 'info');
  };

  // Era form
  const [eraName, setEraName] = useState('');
  const [eraDescription, setEraDescription] = useState('');
  const addEra = () => {
    if (!eraName.trim() || !franchise) return;
    const id = uniqueId(`era-${slug(franchise.id)}-${slug(eraName)}`, new Set(draft.eras.map((era) => era.id)));
    const maxOrder = eras.reduce((max, era) => Math.max(max, era.order), -1);
    const era: Era = { id, franchiseId, name: eraName.trim(), order: maxOrder + 1, description: eraDescription.trim() || undefined, sourceRefs: [] };
    mutateDraft((next) => {
      next.eras.push(era);
    });
    setEraName('');
    setEraDescription('');
    notify('Era added to draft', 'success');
  };
  const deleteEra = (era: Era) => {
    if (!window.confirm(`Delete era “${era.name}”? Entries keep their year label but lose the era grouping link.`)) return;
    mutateDraft((next) => {
      next.eras = next.eras.filter((item) => item.id !== era.id);
    });
  };

  // Relationship form
  const [rFrom, setRFrom] = useState('');
  const [rTo, setRTo] = useState('');
  const [rType, setRType] = useState<Relationship['type']>('alternate');
  const [rLabel, setRLabel] = useState('');
  const [rDescription, setRDescription] = useState('');
  const [rCertainty, setRCertainty] = useState<Relationship['certainty']>('editorial');
  const addRelationship = () => {
    if (!franchise) return;
    if (!rFrom || !rTo || rFrom === rTo) {
      notify('Choose two different universes for a relationship', 'warning');
      return;
    }
    if (!rLabel.trim()) {
      notify('Give the relationship a label', 'warning');
      return;
    }
    const id = uniqueId(`rel-${slug(franchise.id)}-${slug(rLabel)}`, new Set(draft.relationships.map((item) => item.id)));
    const relationship: Relationship = {
      id,
      franchiseId,
      fromUniverseId: rFrom,
      toUniverseId: rTo,
      type: rType,
      label: rLabel.trim(),
      description: rDescription.trim() || 'Administrator-defined relationship.',
      certainty: rCertainty,
      sourceRefs: [],
    };
    mutateDraft((next) => {
      next.relationships.push(relationship);
    });
    setRLabel('');
    setRDescription('');
    notify('Relationship added to draft', 'success');
  };
  const deleteRelationship = (relationship: Relationship) => {
    if (!window.confirm(`Delete relationship “${relationship.label}”?`)) return;
    mutateDraft((next) => {
      next.relationships = next.relationships.filter((item) => item.id !== relationship.id);
    });
  };

  // Events
  const [eventEditId, setEventEditId] = useState<string | null>(null);
  const [newEventName, setNewEventName] = useState('');
  const [newEventEra, setNewEventEra] = useState('');
  const [newEventDescription, setNewEventDescription] = useState('');
  const selectedEvent = events.find((event) => event.id === eventEditId) ?? null;
  const [itemWorkId, setItemWorkId] = useState('');
  const [itemKind, setItemKind] = useState<'episode' | 'work'>('episode');
  const [itemEpisodeId, setItemEpisodeId] = useState('');
  const [itemCertainty, setItemCertainty] = useState<'explicit' | 'derived'>('explicit');
  const [itemOptional, setItemOptional] = useState(false);
  const selectedItemWork = works.find((work) => work.id === itemWorkId);
  const itemEpisodes = selectedItemWork ? draft.episodes.filter((episode) => episode.workId === selectedItemWork.id).sort((a, b) => a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber) : [];

  const createEvent = () => {
    if (!franchise || !newEventName.trim()) {
      notify('Event name is required', 'warning');
      return;
    }
    const id = uniqueId(`event-${slug(newEventName)}`, new Set(draft.events.map((item) => item.id)));
    const nextOrder = draft.events.filter((item) => item.franchiseId === franchiseId).reduce((max, item) => Math.max(max, item.order), 0) + 1;
    const event: CrossoverEvent = {
      id,
      franchiseId,
      name: newEventName.trim(),
      order: nextOrder,
      spoilerFreeDescription: newEventDescription.trim() || 'Crossover event connected by an administrator. Add a spoiler-free description and viewing-order items below.',
      prerequisites: ['Complete the earlier entries in your chosen watch order before this event.'],
      certainty: 'editorial',
      evidence: [],
      items: [],
      eraLabel: newEventEra.trim() || undefined,
      note: 'Created in Admin Dashboard.',
    };
    mutateDraft((next) => {
      next.events.push(event);
    });
    setNewEventName('');
    setNewEventEra('');
    setNewEventDescription('');
    setEventEditId(id);
    notify('Crossover event created — add viewing-order items below', 'success');
  };

  const updateEvent = (patch: Partial<CrossoverEvent>) => {
    if (!selectedEvent) return;
    mutateDraft((next) => {
      const target = next.events.find((item) => item.id === selectedEvent.id);
      if (target) Object.assign(target, patch);
    });
  };

  const deleteEvent = (event: CrossoverEvent) => {
    if (!window.confirm(`Delete crossover event “${event.name}” and its ${event.items.length} viewing-order items?`)) return;
    mutateDraft((next) => {
      next.events = next.events.filter((item) => item.id !== event.id);
    });
    if (eventEditId === event.id) setEventEditId(null);
    notify('Crossover event deleted from draft', 'info');
  };

  const addEventItem = () => {
    if (!selectedEvent || !selectedItemWork) {
      notify('Choose a work to connect', 'warning');
      return;
    }
    let ref: EventEpisodeRef;
    if (itemKind === 'episode') {
      const episode = draft.episodes.find((item) => item.id === itemEpisodeId);
      if (!episode || episode.workId !== selectedItemWork.id) {
        notify('Choose an episode to connect', 'warning');
        return;
      }
      ref = {
        kind: 'episode',
        workId: selectedItemWork.id,
        seasonNumber: episode.seasonNumber,
        episodeNumber: episode.episodeNumber,
        label: `${selectedItemWork.title} ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}`,
        certainty: itemCertainty,
        optional: itemOptional || undefined,
        sourceRefs: [{ sourceId: 'src-admin-import', note: 'Connected in Admin Dashboard.' }],
      };
    } else {
      ref = {
        kind: 'work',
        workId: selectedItemWork.id,
        label: selectedItemWork.title,
        certainty: itemCertainty,
        optional: itemOptional || undefined,
        sourceRefs: [{ sourceId: 'src-admin-import', note: 'Connected in Admin Dashboard.' }],
      };
    }
    const duplicate = selectedEvent.items.some((item) => item.kind === ref.kind && item.workId === ref.workId && item.seasonNumber === ref.seasonNumber && item.episodeNumber === ref.episodeNumber);
    if (duplicate) {
      notify('That item is already connected to this event', 'info');
      return;
    }
    updateEvent({ items: [...selectedEvent.items, ref] });
    notify('Viewing-order item connected to event', 'success');
  };

  const removeEventItem = (index: number) => {
    if (!selectedEvent) return;
    updateEvent({ items: selectedEvent.items.filter((_, itemIndex) => itemIndex !== index) });
  };

  return (
    <div className="admin-content">
      <div className="admin-panel">
        <div className="eyebrow">Lore &amp; continuity</div>
        <h2>Universes, eras, relationships &amp; crossover events</h2>
        <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, maxWidth: '86ch' }}>
          Define franchise-specific universes, era bands, EarthMatrix relationships and EventChain crossover events. All changes target the draft catalog; existing seed data stays attributed to its source rows.
        </p>
        <div style={{ marginTop: 12, maxWidth: 360 }}>
          <label className="field-label" htmlFor="lore-franchise">Franchise</label>
          <select id="lore-franchise" className="field" value={franchiseId} onChange={(event) => setFranchiseId(event.target.value)}>
            {draft.franchises.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.status})</option>)}
          </select>
        </div>
      </div>

      {/* Universes */}
      <div className="admin-panel">
        <h3><Globe2 size={16} style={{ display: 'inline', marginRight: 6 }} /> Universes ({universes.length})</h3>
        <div className="admin-split" style={{ marginTop: 12 }}>
          <div className="admin-list" style={{ maxHeight: 360 }}>
            {universes.map((universe) => (
              <div key={universe.id} className={`admin-list-item ${universeEditId === universe.id ? 'selected' : ''}`} style={{ alignItems: 'flex-start' }}>
                <span className="dot" style={{ color: universe.color, marginTop: 5 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 12.5 }}>{universe.name}</div>
                  <div className="faint" style={{ fontSize: 11.5 }}>{universe.kind} · {universe.certainty} · orbit {universe.orbit.x}, {universe.orbit.y}, {universe.orbit.z}</div>
                </div>
                <div className="admin-row-actions">
                  <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => startEditUniverse(universe)} aria-label={`Edit ${universe.name}`}><Edit3 size={13} /></button>
                  <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => deleteUniverse(universe)} aria-label={`Delete ${universe.name}`}><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
            {universes.length === 0 && <div className="muted" style={{ fontSize: 12.5 }}>No universes defined for this franchise yet.</div>}
          </div>
          <div className="inset" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>{universeEditId ? 'Edit universe' : 'Add universe'}</strong>
              {universeEditId && <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={resetUniverseForm} aria-label="Cancel universe edit"><X size={13} /></button>}
            </div>
            <div className="form-grid">
              <div><label className="field-label" htmlFor="u-name">Name</label><input id="u-name" className="field" value={uName} onChange={(event) => setUName(event.target.value)} placeholder="e.g. Earth-Prime" /></div>
              <div><label className="field-label" htmlFor="u-short">Short name</label><input id="u-short" className="field" value={uShort} onChange={(event) => setUShort(event.target.value)} placeholder="Shown on nodes" /></div>
              <div>
                <label className="field-label" htmlFor="u-kind">Kind</label>
                <select id="u-kind" className="field" value={uKind} onChange={(event) => setUKind(event.target.value as Universe['kind'])}>
                  {UNIVERSE_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="u-certainty">Certainty</label>
                <select id="u-certainty" className="field" value={uCertainty} onChange={(event) => setUCertainty(event.target.value as Universe['certainty'])}>
                  {CERTAINTIES.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div><label className="field-label" htmlFor="u-color">Accent colour</label><input id="u-color" className="field" type="color" value={uColor} onChange={(event) => setUColor(event.target.value)} style={{ padding: 4, height: 42 }} /></div>
              <div><label className="field-label" htmlFor="u-orbit">Orbit x, y, z</label><input id="u-orbit" className="field" value={uOrbit} onChange={(event) => setUOrbit(event.target.value)} placeholder="0, 0, 0" /></div>
              <div className="span-2"><label className="field-label" htmlFor="u-desc">Description</label><textarea id="u-desc" className="field" rows={2} value={uDescription} onChange={(event) => setUDescription(event.target.value)} /></div>
              <div className="span-2"><label className="field-label" htmlFor="u-evidence">Evidence (one per line)</label><textarea id="u-evidence" className="field" rows={2} value={uEvidence} onChange={(event) => setUEvidence(event.target.value)} placeholder="Why does this universe exist in the data?" /></div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={saveUniverse}><Save size={14} /> {universeEditId ? 'Save universe' : 'Add universe'}</button>
          </div>
        </div>
      </div>

      {/* Eras */}
      <div className="admin-panel">
        <h3><CalendarRange size={16} style={{ display: 'inline', marginRight: 6 }} /> Eras ({eras.length})</h3>
        <div className="chip-row" style={{ marginTop: 10 }}>
          {eras.map((era) => (
            <span key={era.id} className="chip" title={era.description}>
              {era.order + 1}. {era.name}
              <button type="button" onClick={() => deleteEra(era)} aria-label={`Delete era ${era.name}`} style={{ background: 'transparent', border: 0, color: 'var(--faint)', display: 'grid', placeItems: 'center' }}><X size={12} /></button>
            </span>
          ))}
          {eras.length === 0 && <span className="muted" style={{ fontSize: 12.5 }}>No eras defined. Imported order rows create eras automatically; you can also add one here.</span>}
        </div>
        <div className="form-grid" style={{ marginTop: 12 }}>
          <div><label className="field-label" htmlFor="era-name">New era name</label><input id="era-name" className="field" value={eraName} onChange={(event) => setEraName(event.target.value)} placeholder="e.g. Phase One, Chapter 1, Year Twelve" /></div>
          <div><label className="field-label" htmlFor="era-desc">Description (optional)</label><input id="era-desc" className="field" value={eraDescription} onChange={(event) => setEraDescription(event.target.value)} /></div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={addEra} disabled={!eraName.trim()}><Plus size={14} /> Add era</button>
      </div>

      {/* Relationships */}
      <div className="admin-panel">
        <h3><Link2 size={16} style={{ display: 'inline', marginRight: 6 }} /> EarthMatrix relationships ({relationships.length})</h3>
        <div className="admin-list" style={{ marginTop: 10, maxHeight: 260 }}>
          {relationships.map((relationship) => (
            <div key={relationship.id} className="admin-list-item">
              <span className="tag tag-accent">{relationship.type}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong style={{ fontSize: 12.5 }}>{relationship.label}</strong>
                <div className="faint" style={{ fontSize: 11.5 }}>
                  {universes.find((u) => u.id === relationship.fromUniverseId)?.shortName ?? relationship.fromUniverseId} → {universes.find((u) => u.id === relationship.toUniverseId)?.shortName ?? relationship.toUniverseId} · {relationship.certainty}
                </div>
              </div>
              <div className="admin-row-actions">
                <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => deleteRelationship(relationship)} aria-label={`Delete relationship ${relationship.label}`}><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
          {relationships.length === 0 && <div className="muted" style={{ fontSize: 12.5 }}>No relationships defined. EarthMatrix will show universe nodes without edges.</div>}
        </div>
        <div className="form-grid" style={{ marginTop: 12 }}>
          <div>
            <label className="field-label" htmlFor="rel-from">From universe</label>
            <select id="rel-from" className="field" value={rFrom} onChange={(event) => setRFrom(event.target.value)}>
              <option value="">Choose…</option>
              {universes.map((u) => <option key={u.id} value={u.id}>{u.shortName || u.name}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="rel-to">To universe</label>
            <select id="rel-to" className="field" value={rTo} onChange={(event) => setRTo(event.target.value)}>
              <option value="">Choose…</option>
              {universes.map((u) => <option key={u.id} value={u.id}>{u.shortName || u.name}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="rel-type">Type</label>
            <select id="rel-type" className="field" value={rType} onChange={(event) => setRType(event.target.value as Relationship['type'])}>
              {REL_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="rel-cert">Certainty</label>
            <select id="rel-cert" className="field" value={rCertainty} onChange={(event) => setRCertainty(event.target.value as Relationship['certainty'])}>
              {CERTAINTIES.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
          <div><label className="field-label" htmlFor="rel-label">Label</label><input id="rel-label" className="field" value={rLabel} onChange={(event) => setRLabel(event.target.value)} placeholder="e.g. Crisis bridge" /></div>
          <div><label className="field-label" htmlFor="rel-desc">Description</label><input id="rel-desc" className="field" value={rDescription} onChange={(event) => setRDescription(event.target.value)} /></div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={addRelationship}><Plus size={14} /> Add relationship</button>
      </div>

      {/* Crossover events */}
      <div className="admin-panel">
        <h3><Zap size={16} style={{ display: 'inline', marginRight: 6 }} /> Crossover events ({events.length})</h3>
        <div className="admin-split" style={{ marginTop: 12 }}>
          <div>
            <div className="admin-list" style={{ maxHeight: 280 }}>
              {events.map((event) => (
                <div key={event.id} className={`admin-list-item ${eventEditId === event.id ? 'selected' : ''}`} style={{ alignItems: 'flex-start' }}>
                  <span className="mono faint" style={{ minWidth: 20 }}>{event.order}</span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: 12.5 }}>{event.name}</div>
                    <div className="faint" style={{ fontSize: 11.5 }}>{event.eraLabel ?? 'No era'} · {event.items.length} items</div>
                  </div>
                  <div className="admin-row-actions">
                    <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => setEventEditId(event.id)} aria-label={`Edit event ${event.name}`}><Edit3 size={13} /></button>
                    <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => deleteEvent(event)} aria-label={`Delete event ${event.name}`}><Trash2 size={13} /></button>
                  </div>
                </div>
              ))}
              {events.length === 0 && <div className="muted" style={{ fontSize: 12.5 }}>No crossover events yet.</div>}
            </div>
            <div className="inset" style={{ padding: 14, marginTop: 12 }}>
              <strong style={{ fontSize: 13 }}>Create event</strong>
              <div className="form-grid" style={{ marginTop: 8 }}>
                <div className="span-2"><label className="field-label" htmlFor="ev-name">Name</label><input id="ev-name" className="field" value={newEventName} onChange={(event) => setNewEventName(event.target.value)} placeholder="e.g. Crisis on Earth-Prime" /></div>
                <div><label className="field-label" htmlFor="ev-era">Era label</label><input id="ev-era" className="field" value={newEventEra} onChange={(event) => setNewEventEra(event.target.value)} placeholder="e.g. Year Twelve" /></div>
                <div className="span-2"><label className="field-label" htmlFor="ev-desc">Spoiler-free description</label><textarea id="ev-desc" className="field" rows={2} value={newEventDescription} onChange={(event) => setNewEventDescription(event.target.value)} /></div>
              </div>
              <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={createEvent} disabled={!newEventName.trim()}><Plus size={14} /> Create event in draft</button>
            </div>
          </div>

          <div className="inset" style={{ padding: 14 }}>
            {!selectedEvent ? (
              <div className="muted" style={{ fontSize: 13 }}>Select an event on the left to edit its description and connect episodes, works or optional tie-ins.</div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>Editing event #{selectedEvent.order}</strong>
                  <span className="tag">{selectedEvent.items.length} items</span>
                </div>
                <div className="form-grid">
                  <div className="span-2"><label className="field-label" htmlFor="ev-edit-name">Name</label><input id="ev-edit-name" className="field" value={selectedEvent.name} onChange={(event) => updateEvent({ name: event.target.value })} /></div>
                  <div><label className="field-label" htmlFor="ev-edit-era">Era label</label><input id="ev-edit-era" className="field" value={selectedEvent.eraLabel ?? ''} onChange={(event) => updateEvent({ eraLabel: event.target.value || undefined })} /></div>
                  <div>
                    <label className="field-label" htmlFor="ev-edit-cert">Certainty</label>
                    <select id="ev-edit-cert" className="field" value={selectedEvent.certainty} onChange={(event) => updateEvent({ certainty: event.target.value as CrossoverEvent['certainty'] })}>
                      {CERTAINTIES.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </div>
                  <div className="span-2"><label className="field-label" htmlFor="ev-edit-desc">Spoiler-free description</label><textarea id="ev-edit-desc" className="field" rows={2} value={selectedEvent.spoilerFreeDescription} onChange={(event) => updateEvent({ spoilerFreeDescription: event.target.value })} /></div>
                  <div className="span-2"><label className="field-label" htmlFor="ev-edit-note">Source / editor note</label><input id="ev-edit-note" className="field" value={selectedEvent.note ?? ''} onChange={(event) => updateEvent({ note: event.target.value || undefined })} /></div>
                </div>

                <div className="eyebrow" style={{ margin: '14px 0 6px' }}>Connected viewing-order items</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {selectedEvent.items.map((item, index) => (
                    <div key={`${item.workId}-${item.seasonNumber}-${item.episodeNumber}-${index}`} className="admin-list-item">
                      <span className={`tag ${item.certainty === 'explicit' ? 'tag-accent' : 'tag-purple'}`}>{item.certainty}</span>
                      {item.optional && <span className="tag">optional</span>}
                      <span style={{ minWidth: 0, flex: 1, fontSize: 12.5, fontWeight: 700 }}>{item.label}</span>
                      <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => removeEventItem(index)} aria-label={`Remove ${item.label}`}><X size={13} /></button>
                    </div>
                  ))}
                  {selectedEvent.items.length === 0 && <div className="faint" style={{ fontSize: 12 }}>No items connected. Add an episode, work or optional tie-in below.</div>}
                </div>

                <div className="inset" style={{ padding: 12, marginTop: 10 }}>
                  <strong style={{ fontSize: 12.5 }}>Connect an item</strong>
                  <div className="form-grid" style={{ marginTop: 8 }}>
                    <div className="span-2">
                      <label className="field-label" htmlFor="ev-item-work">Work</label>
                      <select
                        id="ev-item-work"
                        className="field"
                        value={itemWorkId}
                        onChange={(event) => {
                          setItemWorkId(event.target.value);
                          setItemEpisodeId('');
                          const work = works.find((w) => w.id === event.target.value);
                          setItemKind(work && draft.episodes.some((ep) => ep.workId === work.id) ? 'episode' : 'work');
                        }}
                      >
                        <option value="">Choose work…</option>
                        {works.map((work) => <option key={work.id} value={work.id}>{work.title} ({work.kind})</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="ev-item-kind">Item kind</label>
                      <select id="ev-item-kind" className="field" value={itemKind} onChange={(event) => setItemKind(event.target.value as 'episode' | 'work')}>
                        <option value="episode" disabled={itemEpisodes.length === 0}>Single episode</option>
                        <option value="work">Whole work / tie-in</option>
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="ev-item-cert">Evidence status</label>
                      <select id="ev-item-cert" className="field" value={itemCertainty} onChange={(event) => setItemCertainty(event.target.value as 'explicit' | 'derived')}>
                        <option value="explicit">Explicit</option>
                        <option value="derived">Derived</option>
                      </select>
                    </div>
                    {itemKind === 'episode' && (
                      <div className="span-2">
                        <label className="field-label" htmlFor="ev-item-ep">Episode</label>
                        <select id="ev-item-ep" className="field" value={itemEpisodeId} onChange={(event) => setItemEpisodeId(event.target.value)}>
                          <option value="">Choose episode…</option>
                          {itemEpisodes.map((episode) => (
                            <option key={episode.id} value={episode.id}>{formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} · {episode.title ?? 'Title not in source'}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700 }}>
                      <input type="checkbox" checked={itemOptional} onChange={(event) => setItemOptional(event.target.checked)} style={{ accentColor: 'var(--accent)' }} /> Optional tie-in (does not block completion)
                    </label>
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={addEventItem}><Plus size={14} /> Connect item</button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
