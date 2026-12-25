import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUp, Check, Download, ExternalLink, GitBranch, ListPlus, Plus, Share2, Trash2, X } from 'lucide-react';
import { useApp } from '../state/AppStore';
import { useSeo } from '../components/Layout';
import { Breadcrumbs, CopyButton, EmptyState, ProgressBar } from '../components/ui';
import {
  formatCustomTimelineItem,
  formatEpisodeCode,
  getCustomTimelineEpisodes,
  isCustomItemComplete,
  resolveEntryEpisodes,
} from '../lib/catalog';
import { buildShareUrl, decodeSharePayload, encodeSharePayload } from '../lib/share';
import type { CustomTimelineItem, CustomTimelineItemDraft } from '../types';

interface SharedTimelinePayload {
  kind: 'custom-timeline';
  name: string;
  description: string;
  franchiseId: string;
  items: CustomTimelineItem[];
}

function cloneOrderItems(orderId: string, index: ReturnType<typeof import('../state/AppStore').useApp>['activeIndex']): CustomTimelineItem[] {
  const order = index.orderById.get(orderId);
  if (!order) return [];
  const items: CustomTimelineItem[] = [];
  const seen = new Set<string>();
  let counter = 0;
  for (const entry of order.entries) {
    if (!entry.workId) continue;
    const work = index.workById.get(entry.workId);
    if (!work) continue;
    const episodes = resolveEntryEpisodes(entry, index);
    if (episodes.length > 0) {
      for (const episode of episodes) {
        const key = `ep:${episode.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        counter += 1;
        items.push({ id: `seed-${counter}`, kind: 'episode', workId: work.id, seasonNumber: episode.seasonNumber, episodeNumber: episode.episodeNumber });
      }
    } else {
      const key = `work:${work.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      counter += 1;
      items.push({ id: `seed-${counter}`, kind: 'work', workId: work.id });
    }
  }
  return items;
}

function itemKey(item: CustomTimelineItemDraft): string {
  if (item.kind === 'episode') return `ep:${item.workId}:${item.seasonNumber}:${item.episodeNumber}`;
  return `work:${item.workId}:${item.seasonNumber ?? ''}:${item.seasonEndNumber ?? ''}`;
}

export function CustomTimelinesPage({ shared = false }: { shared?: boolean }) {
  useSeo(shared ? 'Shared Custom Timeline' : 'Custom Timelines', 'Build, reorder and share your own FlockSaga viewing timelines.');
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    activeIndex,
    activeCatalog,
    progress,
    user,
    createCustomTimeline,
    updateCustomTimeline,
    deleteCustomTimeline,
    addCustomTimelineItem,
    removeCustomTimelineItem,
    moveCustomTimelineItem,
    importSharedTimeline,
    markEpisodes,
    setWorkWatched,
    notify,
  } = useApp();
  const publishedFranchises = activeCatalog.franchises.filter((franchise) => franchise.status === 'published');
  const timelines = progress.customTimelines;
  const idParam = searchParams.get('id');
  const activeTimeline = timelines.find((timeline) => timeline.id === idParam) ?? timelines[0];
  const [newName, setNewName] = useState('');
  const [newFranchiseId, setNewFranchiseId] = useState(publishedFranchises[0]?.id ?? '');
  const [newDescription, setNewDescription] = useState('');
  const [startFrom, setStartFrom] = useState('blank');
  const [addWorkId, setAddWorkId] = useState('');
  const [addMode, setAddMode] = useState<'work' | 'season' | 'episode'>('episode');
  const [addSeason, setAddSeason] = useState('');
  const [addEpisodeId, setAddEpisodeId] = useState('');

  const sharedPayload = useMemo(() => {
    if (!shared) return null;
    const data = searchParams.get('data');
    if (!data) return { error: 'No timeline data was found in this link.' } as const;
    const decoded = decodeSharePayload<SharedTimelinePayload>(data);
    if (!decoded || decoded.kind !== 'custom-timeline' || !Array.isArray(decoded.items)) return { error: 'This shared timeline link is invalid or was truncated.' } as const;
    return { payload: decoded } as const;
  }, [shared, searchParams]);

  if (shared) {
    if (!sharedPayload || 'error' in sharedPayload) {
      return (
        <div className="page page-narrow">
          <div className="glass">
            <EmptyState icon={Share2} title="Shared timeline unavailable" action={<Link to="/custom-timelines" className="btn btn-primary btn-sm">Open Custom Timelines</Link>}>
              {sharedPayload?.error ?? 'This shared timeline link could not be read.'}
            </EmptyState>
          </div>
        </div>
      );
    }
    const payload = sharedPayload.payload;
    const franchise = activeIndex.franchiseById.get(payload.franchiseId);
    const episodes = payload.items.flatMap((item) => getCustomTimelineEpisodes(item, activeIndex));
    return (
      <div className="page page-narrow">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Custom Timelines', to: '/custom-timelines' }, { label: 'Shared' }]} />
        <div className="page-hero">
          <div className="chip-row" style={{ marginBottom: 7 }}>
            <span className="tag tag-accent"><Share2 size={11} /> Shared custom timeline</span>
            <span className="tag">{payload.items.length} items</span>
            {franchise && <span className="tag">{franchise.name}</span>}
          </div>
          <h1>{payload.name}</h1>
          <p className="lede">{payload.description || 'A custom viewing order built in FlockSaga and packed into this link. Import it to edit, reorder and track your own progress.'}</p>
          <div className="page-hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const newId = importSharedTimeline({ name: payload.name, description: payload.description, franchiseId: payload.franchiseId, items: payload.items });
                notify('Shared timeline imported into your profile', 'success');
                navigate(`/custom-timelines?id=${newId}`);
              }}
            >
              <Download size={15} /> Import to my custom timelines
            </button>
            <CopyButton text={window.location.href} label="Copy share link" className="btn btn-outline btn-sm" />
            <Link to="/custom-timelines" className="btn btn-ghost btn-sm">My custom timelines</Link>
          </div>
        </div>
        <div className="glass" style={{ padding: 18, marginTop: 14 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Timeline preview · {episodes.length} episodes</div>
          <ol style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {payload.items.map((item, index) => {
              const info = formatCustomTimelineItem(item, activeIndex);
              return (
                <li key={item.id ?? index} className="result-row" style={{ padding: '8px 10px' }}>
                  <span className="mono faint" style={{ minWidth: 32, textAlign: 'right' }}>{index + 1}</span>
                  <div className="result-body">
                    <h3>{info.title}</h3>
                    <p>{info.subtitle}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    );
  }

  const createTimeline = () => {
    if (!newFranchiseId) {
      notify('Create or publish a franchise before building a custom timeline', 'warning');
      return;
    }
    const items = startFrom !== 'blank' ? cloneOrderItems(startFrom, activeIndex) : [];
    const newId = createCustomTimeline(newFranchiseId, newName.trim() || 'Untitled timeline');
    updateCustomTimeline(newId, { description: newDescription.trim(), items });
    const next = new URLSearchParams(searchParams);
    next.set('id', newId);
    setSearchParams(next, { replace: true });
    setNewName('');
    setNewDescription('');
    setStartFrom('blank');
    notify(items.length > 0 ? `Custom timeline created from order with ${items.length} items` : 'Empty custom timeline created', 'success');
  };

  const handleAddItem = () => {
    if (!activeTimeline) return;
    const work = addWorkId ? activeIndex.workById.get(addWorkId) : undefined;
    if (!work) {
      notify('Choose a title to add', 'warning');
      return;
    }
    const workEpisodes = activeIndex.episodesByWork.get(work.id) ?? [];
    let item: CustomTimelineItemDraft;
    if (addMode === 'episode') {
      const episode = workEpisodes.find((ep) => ep.id === addEpisodeId);
      if (!episode) {
        notify('Choose an episode to add', 'warning');
        return;
      }
      item = { kind: 'episode', workId: work.id, seasonNumber: episode.seasonNumber, episodeNumber: episode.episodeNumber };
    } else if (addMode === 'season' && addSeason) {
      const seasonNumber = Number(addSeason);
      const hasSeason = workEpisodes.some((ep) => ep.seasonNumber === seasonNumber);
      if (!hasSeason) {
        notify('This title has no canonical episodes in that season', 'warning');
        return;
      }
      item = { kind: 'work', workId: work.id, seasonNumber, seasonEndNumber: seasonNumber };
    } else {
      item = { kind: 'work', workId: work.id };
    }
    const key = itemKey(item);
    const duplicate = activeTimeline.items.some((existing) => itemKey(existing) === key);
    if (duplicate) {
      notify('That item is already in this timeline', 'info');
      return;
    }
    addCustomTimelineItem(activeTimeline.id, item);
    notify('Added to custom timeline', 'success');
  };

  const workOptions = activeTimeline ? activeIndex.worksByFranchise.get(activeTimeline.franchiseId) ?? [] : [];
  const selectedWork = addWorkId ? activeIndex.workById.get(addWorkId) : undefined;
  const selectedWorkEpisodes = selectedWork ? activeIndex.episodesByWork.get(selectedWork.id) ?? [] : [];
  const selectedWorkSeasons = selectedWork ? activeIndex.seasonsByWork.get(selectedWork.id) ?? [] : [];
  const orderOptions = activeTimeline ? (activeIndex.ordersByFranchise.get(activeTimeline.franchiseId) ?? []) : [];

  const timelineStats = useMemo(() => {
    if (!activeTimeline) return null;
    const episodeItems = activeTimeline.items.flatMap((item) => getCustomTimelineEpisodes(item, activeIndex));
    const watchedEpisodes = episodeItems.filter((episode) => Boolean(progress.watchedEpisodes[episode.id])).length;
    const standalone = activeTimeline.items.filter((item) => getCustomTimelineEpisodes(item, activeIndex).length === 0);
    const watchedStandalone = standalone.filter((item) => Boolean(progress.watchedWorks[item.workId])).length;
    const total = episodeItems.length + standalone.length;
    const watched = watchedEpisodes + watchedStandalone;
    const firstIncomplete = activeTimeline.items.find((item) => !isCustomItemComplete(item, progress.watchedEpisodes, progress.watchedWorks, activeIndex));
    return { episodeItems, total, watched, percent: total ? Math.round((watched / total) * 100) : 0, firstIncomplete };
  }, [activeTimeline, progress, activeIndex]);

  return (
    <div className="page">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Custom Timelines' }]} />
      <div className="page-hero">
        <div className="chip-row" style={{ marginBottom: 7 }}>
          <span className="tag tag-accent"><GitBranch size={11} /> Custom timelines</span>
          <span className="tag">{timelines.length} saved</span>
          <span className="tag">Shareable by link</span>
        </div>
        <h1>Build your own order</h1>
        <p className="lede">
          Create a personal watch order from any published franchise, add whole titles, seasons or single episodes, reorder them freely and share the result as a self-contained link. Custom orders never modify the curated catalog or other profiles.
        </p>
      </div>

      <div className="card-grid-2" style={{ marginTop: 16, alignItems: 'start' }}>
        <div className="glass" style={{ padding: 20 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Create a timeline</div>
          <h2 className="display" style={{ fontSize: 28, marginBottom: 10 }}>New custom order</h2>
          <div className="form-grid">
            <div className="span-2">
              <label className="field-label" htmlFor="ct-name">Timeline name</label>
              <input id="ct-name" className="field" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. Arrowverse essentials with Oliver" maxLength={80} />
            </div>
            <div>
              <label className="field-label" htmlFor="ct-franchise">Franchise</label>
              <select id="ct-franchise" className="field" value={newFranchiseId} onChange={(event) => { setNewFranchiseId(event.target.value); setStartFrom('blank'); }}>
                {publishedFranchises.map((franchise) => (
                  <option key={franchise.id} value={franchise.id}>{franchise.name}</option>
                ))}
                {publishedFranchises.length === 0 && <option value="">No published franchise</option>}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="ct-start">Start from</label>
              <select id="ct-start" className="field" value={startFrom} onChange={(event) => setStartFrom(event.target.value)}>
                <option value="blank">Blank timeline</option>
                {(activeIndex.ordersByFranchise.get(newFranchiseId) ?? []).map((order) => (
                  <option key={order.id} value={order.id}>Copy {order.name} ({order.entries.length} entries)</option>
                ))}
              </select>
            </div>
            <div className="span-2">
              <label className="field-label" htmlFor="ct-desc">Description (optional)</label>
              <input id="ct-desc" className="field" value={newDescription} onChange={(event) => setNewDescription(event.target.value)} placeholder="What is this order for?" maxLength={200} />
            </div>
          </div>
          <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={createTimeline}><Plus size={15} /> Create timeline</button>
            <span className="faint" style={{ fontSize: 12 }}>
              {startFrom === 'blank' ? 'Starts empty — add items below.' : `Copies ${cloneOrderItems(startFrom, activeIndex).length} items from the chosen order into your custom timeline.`}
            </span>
          </div>
        </div>

        <div className="glass" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 10 }}>
            <div>
              <div className="eyebrow" style={{ marginBottom: 4 }}>Your timelines</div>
              <h2 className="display" style={{ fontSize: 28 }}>Saved custom orders</h2>
            </div>
          </div>
          {timelines.length === 0 ? (
            <EmptyState icon={ListPlus} title="No custom timelines yet">
              Create one on the left, or start from a copy of an existing Arrowverse order. Nothing here affects the official orders.
            </EmptyState>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {timelines.map((timeline) => {
                const franchise = activeIndex.franchiseById.get(timeline.franchiseId);
                const active = activeTimeline?.id === timeline.id;
                return (
                  <button
                    key={timeline.id}
                    type="button"
                    className="result-row"
                    style={{ textAlign: 'left', borderColor: active ? 'color-mix(in srgb, var(--accent) 55%, transparent)' : undefined, background: active ? 'var(--accent-soft)' : undefined }}
                    onClick={() => {
                      const next = new URLSearchParams(searchParams);
                      next.set('id', timeline.id);
                      setSearchParams(next, { replace: true });
                    }}
                    aria-pressed={active}
                  >
                    <span className="icon-badge" style={{ width: 32, height: 32, borderRadius: 10 }}><GitBranch size={15} /></span>
                    <div className="result-body">
                      <h3>{timeline.name}</h3>
                      <p>{franchise?.name ?? 'Unknown franchise'} · {timeline.items.length} items · updated {new Date(timeline.updatedAt).toLocaleDateString()}</p>
                    </div>
                    {active && <span className="tag tag-accent">Editing</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {activeTimeline && (
        <div className="glass" style={{ padding: 20, marginTop: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 360px', minWidth: 0 }}>
              <div className="eyebrow" style={{ marginBottom: 6 }}>Timeline builder</div>
              <div className="form-grid">
                <div>
                  <label className="field-label" htmlFor="edit-name">Name</label>
                  <input id="edit-name" className="field" value={activeTimeline.name} onChange={(event) => updateCustomTimeline(activeTimeline.id, { name: event.target.value })} maxLength={80} />
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-franchise">Franchise</label>
                  <select id="edit-franchise" className="field" value={activeTimeline.franchiseId} onChange={(event) => updateCustomTimeline(activeTimeline.id, { franchiseId: event.target.value })}>
                    {publishedFranchises.map((franchise) => (
                      <option key={franchise.id} value={franchise.id}>{franchise.name}</option>
                    ))}
                  </select>
                </div>
                <div className="span-2">
                  <label className="field-label" htmlFor="edit-desc">Description</label>
                  <input id="edit-desc" className="field" value={activeTimeline.description} onChange={(event) => updateCustomTimeline(activeTimeline.id, { description: event.target.value })} placeholder="Optional description" maxLength={200} />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <CopyButton
                text={buildShareUrl(
                  `/custom-timelines/shared?data=${encodeSharePayload({
                    kind: 'custom-timeline',
                    name: activeTimeline.name,
                    description: activeTimeline.description,
                    franchiseId: activeTimeline.franchiseId,
                    items: activeTimeline.items,
                  } satisfies SharedTimelinePayload)}`,
                )}
                label="Copy share link"
                className="btn btn-primary btn-sm"
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  if (window.confirm(`Delete custom timeline “${activeTimeline.name}”?`)) {
                    deleteCustomTimeline(activeTimeline.id);
                    notify('Custom timeline deleted', 'info');
                  }
                }}
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>

          {timelineStats && (
            <div className="inset" style={{ padding: 14, marginTop: 14 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <strong style={{ fontSize: 13.5 }}>Timeline progress</strong>
                  <div className="muted" style={{ fontSize: 12 }}>{timelineStats.watched} of {timelineStats.total} units watched · {timelineStats.episodeItems.length} episodes · {activeTimeline.items.length} items</div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {timelineStats.firstIncomplete && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        const el = document.getElementById(`ct-item-${timelineStats.firstIncomplete!.id}`);
                        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                    >
                      Jump to next unwatched
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={activeTimeline.items.length === 0}
                    onClick={() => {
                      for (const item of activeTimeline.items) {
                        const eps = getCustomTimelineEpisodes(item, activeIndex);
                        if (eps.length > 0) markEpisodes(eps.map((ep) => ep.id), true);
                        else setWorkWatched(item.workId, true);
                      }
                      notify('All custom timeline items marked watched', 'success');
                    }}
                  >
                    <Check size={14} /> Mark timeline complete
                  </button>
                </div>
              </div>
              <ProgressBar value={timelineStats.percent} label="Custom timeline completion" />
            </div>
          )}

          <div className="card-grid-2" style={{ marginTop: 14, alignItems: 'start' }}>
            <div className="inset" style={{ padding: 16 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>Add an item</div>
              <div className="form-grid">
                <div className="span-2">
                  <label className="field-label" htmlFor="add-work">Title</label>
                  <select
                    id="add-work"
                    className="field"
                    value={addWorkId}
                    onChange={(event) => {
                      setAddWorkId(event.target.value);
                      setAddSeason('');
                      setAddEpisodeId('');
                      const work = activeIndex.workById.get(event.target.value);
                      setAddMode(work && (activeIndex.episodesByWork.get(work.id)?.length ?? 0) > 0 ? 'episode' : 'work');
                    }}
                  >
                    <option value="">Choose a title…</option>
                    {workOptions.map((work) => (
                      <option key={work.id} value={work.id}>{work.title} ({work.kind})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="add-mode">Granularity</label>
                  <select id="add-mode" className="field" value={addMode} onChange={(event) => setAddMode(event.target.value as 'work' | 'season' | 'episode')} disabled={!selectedWork}>
                    <option value="work">Whole title{selectedWork?.kind === 'series' ? ' (all episodes)' : ''}</option>
                    {selectedWorkSeasons.length > 0 && <option value="season">One season</option>}
                    {selectedWorkEpisodes.length > 0 && <option value="episode">Single episode</option>}
                  </select>
                </div>
                {addMode === 'season' && selectedWorkSeasons.length > 0 && (
                  <div>
                    <label className="field-label" htmlFor="add-season">Season</label>
                    <select id="add-season" className="field" value={addSeason} onChange={(event) => setAddSeason(event.target.value)}>
                      <option value="">Choose season…</option>
                      {selectedWorkSeasons.map((season) => (
                        <option key={season.id} value={String(season.number)}>Season {season.number} ({season.episodeCount} episodes)</option>
                      ))}
                    </select>
                  </div>
                )}
                {addMode === 'episode' && selectedWorkEpisodes.length > 0 && (
                  <div className="span-2">
                    <label className="field-label" htmlFor="add-episode">Episode</label>
                    <select id="add-episode" className="field" value={addEpisodeId} onChange={(event) => setAddEpisodeId(event.target.value)}>
                      <option value="">Choose episode…</option>
                      {selectedWorkEpisodes.map((episode) => (
                        <option key={episode.id} value={episode.id}>
                          {formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)} · {episode.title ?? 'Title not in source'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleAddItem} disabled={!selectedWork}><Plus size={14} /> Add to timeline</button>
                <span className="faint" style={{ fontSize: 11.5 }}>{orderOptions.length} source orders available for copying when creating a timeline.</span>
              </div>
            </div>

            <div className="inset" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                <div className="eyebrow">Timeline items ({activeTimeline.items.length})</div>
                {activeTimeline.items.length > 0 && (
                  <span className="faint" style={{ fontSize: 11.5 }}>Use arrows to reorder</span>
                )}
              </div>
              {activeTimeline.items.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  <div className="empty-icon"><ListPlus size={20} /></div>
                  <h3>No items yet</h3>
                  <div>Add a title, season or episode on the left, or create a new timeline by copying an existing order.</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 430, overflowY: 'auto', paddingRight: 3 }} role="list" aria-label="Custom timeline items">
                  {activeTimeline.items.map((item, index) => {
                    const info = formatCustomTimelineItem(item, activeIndex);
                    const done = isCustomItemComplete(item, progress.watchedEpisodes, progress.watchedWorks, activeIndex);
                    const franchise = activeIndex.franchiseById.get(activeTimeline.franchiseId);
                    const slug = franchise?.slug ?? 'arrowverse';
                    const route = item.kind === 'episode'
                      ? `/franchise/${slug}/series/${item.workId}/season/${item.seasonNumber}/episode/${item.episodeNumber}`
                      : activeIndex.workById.get(item.workId)?.kind === 'series'
                        ? `/franchise/${slug}/series/${item.workId}`
                        : `/franchise/${slug}/movie/${item.workId}`;
                    return (
                      <div key={item.id} id={`ct-item-${item.id}`} className="entry-row ct-item-row" role="listitem">
                        <button
                          type="button"
                          className={`entry-check ${done ? 'checked' : ''}`}
                          style={{ width: 26, height: 26, borderRadius: 8 }}
                          aria-pressed={done}
                          aria-label={`${done ? 'Mark unwatched' : 'Mark watched'}: ${info.title}`}
                          onClick={() => {
                            const eps = getCustomTimelineEpisodes(item, activeIndex);
                            if (eps.length > 0) markEpisodes(eps.map((ep) => ep.id), !done);
                            else setWorkWatched(item.workId, !done);
                          }}
                        >
                          {done && <Check size={14} />}
                        </button>
                        <span className="entry-pos" style={{ fontSize: 16 }}>{index + 1}</span>
                        <div style={{ minWidth: 0 }}>
                          <Link to={route} style={{ fontSize: 13, fontWeight: 800, display: 'block' }} className="clamp-1">{info.title}</Link>
                          <span className="faint clamp-1" style={{ fontSize: 11.5, display: 'block' }}>{info.subtitle}</span>
                        </div>
                        <div className="entry-actions">
                          <button type="button" className="btn btn-icon btn-xs btn-ghost" disabled={index === 0} onClick={() => moveCustomTimelineItem(activeTimeline.id, item.id, -1)} aria-label={`Move ${info.title} up`}><ArrowUp size={13} /></button>
                          <button type="button" className="btn btn-icon btn-xs btn-ghost" disabled={index === activeTimeline.items.length - 1} onClick={() => moveCustomTimelineItem(activeTimeline.id, item.id, 1)} aria-label={`Move ${info.title} down`}><ArrowDown size={13} /></button>
                          <Link to={route} className="btn btn-icon btn-xs btn-ghost ct-open-link" aria-label={`Open ${info.title}`}><ExternalLink size={13} /></Link>
                          <button type="button" className="btn btn-icon btn-xs btn-ghost" onClick={() => removeCustomTimelineItem(activeTimeline.id, item.id)} aria-label={`Remove ${info.title}`}><X size={13} /></button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
