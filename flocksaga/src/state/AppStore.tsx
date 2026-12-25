import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  Catalog,
  CustomTimeline,
  CustomTimelineItem,
  CustomTimelineItemDraft,
  Franchise,
  FranchiseStatus,
  OrderEntry,
  Preferences,
  Profile,
  ProfileProgress,
  Revision,
  UserState,
  WatchOrder,
  Work,
} from '../types';
import { SEED_CATALOG, cloneCatalog } from '../data/seed';
import { emptyProfileProgress, emptyUserState, formatEpisodeCode, getCatalogIndex, getUserProgressForWork, summarizeCatalog } from '../lib/catalog';
import type { CatalogIndex } from '../lib/catalog';
import { loadPersistedState, saveDraft, savePublished, saveUser } from '../lib/storage';

export interface ToastMessage {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'error';
}

interface AppContextValue {
  ready: boolean;
  published: Catalog;
  draft: Catalog;
  user: UserState;
  progress: ProfileProgress;
  activeProfile: Profile;
  previewDraft: boolean;
  activeCatalog: Catalog;
  activeIndex: CatalogIndex;
  toast: ToastMessage | null;
  notify: (message: string, kind?: ToastMessage['kind']) => void;
  clearToast: () => void;

  // Watch state
  markEpisodes: (episodeIds: string[], watched?: boolean) => void;
  toggleEpisode: (episodeId: string) => void;
  setWorkWatched: (workId: string, watched: boolean) => void;
  toggleWorkWatched: (workId: string) => void;
  toggleSeasonWatched: (workId: string, seasonNumber: number) => void;
  toggleEvent: (episodeIds: string[], workIds: string[], watched: boolean) => void;

  // Watchlist
  toggleWatchlist: (kind: 'work' | 'episode', refId: string) => void;
  isInWatchlist: (kind: 'work' | 'episode', refId: string) => boolean;

  // Preferences & profiles
  updatePreferences: (patch: Partial<Preferences>) => void;
  createProfile: (name: string) => void;
  switchProfile: (profileId: string) => void;
  resetProgress: () => void;
  exportUserData: () => string;
  importUserData: (json: string) => { ok: boolean; error?: string };

  // Custom timelines
  createCustomTimeline: (franchiseId: string, name?: string) => string;
  updateCustomTimeline: (id: string, patch: Partial<Pick<CustomTimeline, 'name' | 'description' | 'franchiseId' | 'items'>>) => void;
  deleteCustomTimeline: (id: string) => void;
  addCustomTimelineItem: (timelineId: string, item: CustomTimelineItemDraft) => void;
  removeCustomTimelineItem: (timelineId: string, itemId: string) => void;
  moveCustomTimelineItem: (timelineId: string, itemId: string, direction: -1 | 1) => void;
  importSharedTimeline: (timeline: Omit<CustomTimeline, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => string;

  // Admin
  setPreviewDraft: (value: boolean) => void;
  mutateDraft: (mutator: (draft: Catalog) => void) => void;
  publishDraft: (message: string) => void;
  restoreRevision: (revisionId: string) => boolean;
  resetDraftFromSeed: () => void;
  setFranchiseStatus: (franchiseId: string, status: FranchiseStatus) => void;
  exportBackup: () => string;
  restoreBackup: (json: string) => { ok: boolean; error?: string };
  importCatalogFromBackup: (json: string, target: 'draft' | 'published') => { ok: boolean; error?: string };
}

const AppContext = createContext<AppContextValue | null>(null);

const PROFILE_COLORS = ['#28d58a', '#5aa7ff', '#ffb454', '#ff6b6b', '#b388ff', '#31d7d0', '#ff8fc8'];

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeUser(user: UserState | null, now: string): UserState {
  const fallback = emptyUserState(now);
  if (!user || !Array.isArray(user.profiles) || user.profiles.length === 0) return fallback;
  const profiles = user.profiles.some((profile) => profile.id === 'guest')
    ? user.profiles
    : [fallback.profiles[0], ...user.profiles];
  const progress: Record<string, ProfileProgress> = {};
  for (const profile of profiles) {
    const existing = user.progress?.[profile.id];
    progress[profile.id] = {
      watchedEpisodes: { ...(existing?.watchedEpisodes ?? {}) },
      watchedWorks: { ...(existing?.watchedWorks ?? {}) },
      watchlist: Array.isArray(existing?.watchlist) ? existing.watchlist : [],
      watchHistory: Array.isArray(existing?.watchHistory) ? existing.watchHistory.slice(0, 250) : [],
      customTimelines: Array.isArray(existing?.customTimelines) ? existing.customTimelines : [],
    };
  }
  const activeProfileId = profiles.some((profile) => profile.id === user.activeProfileId)
    ? user.activeProfileId
    : profiles[0].id;
  return {
    activeProfileId,
    profiles,
    progress,
    preferences: {
      theme: user.preferences?.theme === 'light' ? 'light' : 'dark',
      hideSpoilers: Boolean(user.preferences?.hideSpoilers),
      viewingLevel: user.preferences?.viewingLevel === 'complete' ? 'complete' : 'beginner',
      reducedMotion:
        user.preferences?.reducedMotion === true || user.preferences?.reducedMotion === false
          ? user.preferences.reducedMotion
          : null,
    },
  };
}

function normalizeCatalog(catalog: Catalog | null): Catalog | null {
  if (!catalog || catalog.schemaVersion !== 1 || !Array.isArray(catalog.franchises) || !Array.isArray(catalog.works)) return null;
  return catalog;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [published, setPublished] = useState<Catalog>(() => cloneCatalog(SEED_CATALOG));
  const [draft, setDraft] = useState<Catalog>(() => cloneCatalog(SEED_CATALOG));
  const [user, setUser] = useState<UserState>(() => emptyUserState(new Date().toISOString()));
  const [ready, setReady] = useState(false);
  const [previewDraft, setPreviewDraftState] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimer = useRef<number | null>(null);
  const toastCounter = useRef(0);

  useEffect(() => {
    let alive = true;
    loadPersistedState()
      .then((persisted) => {
        if (!alive) return;
        const now = new Date().toISOString();
        const storedPublished = normalizeCatalog(persisted.published);
        const storedDraft = normalizeCatalog(persisted.draft);
        if (storedPublished) setPublished(storedPublished);
        if (storedDraft) setDraft(storedDraft);
        else if (storedPublished) setDraft(clone(storedPublished));
        setUser(normalizeUser(persisted.user, now));
        setReady(true);
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void savePublished(published);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [published, ready]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      void saveDraft(draft);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draft, ready]);

  useEffect(() => {
    if (!ready) return;
    // Save immediately: progress actions should survive an instant reload or tab close.
    void saveUser(user);
  }, [user, ready]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = user.preferences.theme;
    if (user.preferences.reducedMotion === true) root.dataset.motion = 'reduce';
    else if (user.preferences.reducedMotion === false) root.dataset.motion = 'full';
    else delete root.dataset.motion;
  }, [user.preferences.theme, user.preferences.reducedMotion]);

  const activeProfile = useMemo(() => {
    return user.profiles.find((profile) => profile.id === user.activeProfileId) ?? user.profiles[0] ?? emptyUserState(new Date().toISOString()).profiles[0];
  }, [user.profiles, user.activeProfileId]);

  const progress = useMemo<ProfileProgress>(() => {
    return user.progress[activeProfile.id] ?? emptyProfileProgress();
  }, [user.progress, activeProfile.id]);

  const activeCatalog = previewDraft ? draft : published;
  const activeIndex = useMemo(() => getCatalogIndex(activeCatalog), [activeCatalog]);

  const notify = useCallback((message: string, kind: ToastMessage['kind'] = 'info') => {
    toastCounter.current += 1;
    setToast({ id: toastCounter.current, message, kind });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const updateActiveProgress = useCallback(
    (updater: (bucket: ProfileProgress) => ProfileProgress) => {
      setUser((prev) => {
        const profileId = prev.profiles.some((profile) => profile.id === prev.activeProfileId) ? prev.activeProfileId : prev.profiles[0]?.id ?? 'guest';
        const current = prev.progress[profileId] ?? emptyProfileProgress();
        return {
          ...prev,
          progress: {
            ...prev.progress,
            [profileId]: updater(current),
          },
        };
      });
    },
    [],
  );

  const makeEvent = useCallback(
    (itemType: 'episode' | 'work', itemId: string, title: string, worked: boolean) => ({
      id: `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      at: new Date().toISOString(),
      itemType,
      itemId,
      title,
      worked,
    }),
    [],
  );

  const markEpisodes = useCallback(
    (episodeIds: string[], watched = true) => {
      const uniqueIds = Array.from(new Set(episodeIds));
      if (uniqueIds.length === 0) return;
      const at = new Date().toISOString();
      const events = uniqueIds
        .map((episodeId) => {
          const episode = activeIndex.episodeById.get(episodeId);
          if (!episode) return null;
          const work = activeIndex.workById.get(episode.workId);
          const title = `${work?.title ?? episode.workId} ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}${episode.title ? ` · ${episode.title}` : ''}`;
          return { ...makeEvent('episode', episodeId, title, watched), at };
        })
        .filter((event): event is NonNullable<typeof event> => Boolean(event));
      updateActiveProgress((bucket) => {
        const nextWatched = { ...bucket.watchedEpisodes };
        for (const id of uniqueIds) {
          if (watched) nextWatched[id] = at;
          else delete nextWatched[id];
        }
        return {
          ...bucket,
          watchedEpisodes: nextWatched,
          watchHistory: events.length ? [...events.reverse(), ...bucket.watchHistory].slice(0, 250) : bucket.watchHistory,
        };
      });
    },
    [activeIndex, makeEvent, updateActiveProgress],
  );

  const toggleEpisode = useCallback(
    (episodeId: string) => {
      const currentlyWatched = Boolean(progress.watchedEpisodes[episodeId]);
      markEpisodes([episodeId], !currentlyWatched);
    },
    [markEpisodes, progress.watchedEpisodes],
  );

  const setWorkWatched = useCallback(
    (workId: string, watched: boolean) => {
      const work = activeIndex.workById.get(workId);
      if (!work) return;
      const episodes = activeIndex.episodesByWork.get(workId) ?? [];
      if (episodes.length > 0) {
        markEpisodes(
          episodes.map((episode) => episode.id),
          watched,
        );
        return;
      }
      const at = new Date().toISOString();
      const event = makeEvent('work', workId, work.title, watched);
      updateActiveProgress((bucket) => {
        const nextWorks = { ...bucket.watchedWorks };
        if (watched) nextWorks[workId] = at;
        else delete nextWorks[workId];
        return {
          ...bucket,
          watchedWorks: nextWorks,
          watchHistory: [event, ...bucket.watchHistory].slice(0, 250),
        };
      });
    },
    [activeIndex, makeEvent, markEpisodes, updateActiveProgress],
  );

  const toggleWorkWatched = useCallback(
    (workId: string) => {
      const status = getUserProgressForWork(workId, progress, activeIndex);
      setWorkWatched(workId, !status.complete);
    },
    [activeIndex, progress, setWorkWatched],
  );

  const toggleSeasonWatched = useCallback(
    (workId: string, seasonNumber: number) => {
      const seasonEpisodes = (activeIndex.episodesByWork.get(workId) ?? []).filter((episode) => episode.seasonNumber === seasonNumber);
      if (seasonEpisodes.length === 0) return;
      const allWatched = seasonEpisodes.every((episode) => Boolean(progress.watchedEpisodes[episode.id]));
      markEpisodes(
        seasonEpisodes.map((episode) => episode.id),
        !allWatched,
      );
    },
    [activeIndex, markEpisodes, progress.watchedEpisodes],
  );

  const toggleEvent = useCallback(
    (episodeIds: string[], workIds: string[], watched: boolean) => {
      if (episodeIds.length > 0) markEpisodes(episodeIds, watched);
      for (const workId of workIds) {
        const work = activeIndex.workById.get(workId);
        if (!work) continue;
        const episodes = activeIndex.episodesByWork.get(workId) ?? [];
        if (episodes.length === 0) setWorkWatched(workId, watched);
      }
    },
    [activeIndex, markEpisodes, setWorkWatched],
  );

  const toggleWatchlist = useCallback(
    (kind: 'work' | 'episode', refId: string) => {
      const id = `${kind}:${refId}`;
      updateActiveProgress((bucket) => {
        const exists = bucket.watchlist.some((item) => item.id === id);
        if (exists) {
          return { ...bucket, watchlist: bucket.watchlist.filter((item) => item.id !== id) };
        }
        return {
          ...bucket,
          watchlist: [{ id, kind, refId, addedAt: new Date().toISOString() }, ...bucket.watchlist],
        };
      });
    },
    [updateActiveProgress],
  );

  const isInWatchlist = useCallback(
    (kind: 'work' | 'episode', refId: string) => progress.watchlist.some((item) => item.kind === kind && item.refId === refId),
    [progress.watchlist],
  );

  const updatePreferences = useCallback((patch: Partial<Preferences>) => {
    setUser((prev) => ({ ...prev, preferences: { ...prev.preferences, ...patch } }));
  }, []);

  const createProfile = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setUser((prev) => {
      const id = `profile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const profile: Profile = {
        id,
        name: trimmed.slice(0, 40),
        createdAt: new Date().toISOString(),
        color: PROFILE_COLORS[prev.profiles.length % PROFILE_COLORS.length],
        isGuest: false,
      };
      return {
        ...prev,
        activeProfileId: id,
        profiles: [...prev.profiles, profile],
        progress: { ...prev.progress, [id]: emptyProfileProgress() },
      };
    });
  }, []);

  const switchProfile = useCallback((profileId: string) => {
    setUser((prev) => {
      if (!prev.profiles.some((profile) => profile.id === profileId)) return prev;
      const bucket = prev.progress[profileId] ?? emptyProfileProgress();
      return { ...prev, activeProfileId: profileId, progress: { ...prev.progress, [profileId]: bucket } };
    });
  }, []);

  const resetProgress = useCallback(() => {
    updateActiveProgress((bucket) => ({
      ...bucket,
      watchedEpisodes: {},
      watchedWorks: {},
      watchHistory: [],
    }));
  }, [updateActiveProgress]);

  const exportUserData = useCallback(() => {
    return JSON.stringify(
      {
        format: 'flocksaga-progress',
        version: 1,
        exportedAt: new Date().toISOString(),
        app: 'FlockSaga · ChronoFlock',
        user,
      },
      null,
      2,
    );
  }, [user]);

  const importUserData = useCallback((json: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(json) as { format?: string; user?: UserState };
      if (parsed.format !== 'flocksaga-progress' || !parsed.user) {
        return { ok: false, error: 'This is not a FlockSaga progress export.' };
      }
      const normalized = normalizeUser(parsed.user, new Date().toISOString());
      setUser(normalized);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  }, []);

  const createCustomTimeline = useCallback(
    (franchiseId: string, name?: string) => {
      const now = new Date().toISOString();
      const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const timeline: CustomTimeline = {
        id,
        name: name?.trim() || 'Untitled timeline',
        description: '',
        franchiseId,
        createdAt: now,
        updatedAt: now,
        items: [],
      };
      updateActiveProgress((bucket) => ({
        ...bucket,
        customTimelines: [timeline, ...bucket.customTimelines],
      }));
      return id;
    },
    [updateActiveProgress],
  );

  const updateCustomTimeline = useCallback(
    (id: string, patch: Partial<Pick<CustomTimeline, 'name' | 'description' | 'franchiseId' | 'items'>>) => {
      updateActiveProgress((bucket) => ({
        ...bucket,
        customTimelines: bucket.customTimelines.map((timeline) =>
          timeline.id === id ? { ...timeline, ...patch, updatedAt: new Date().toISOString() } : timeline,
        ),
      }));
    },
    [updateActiveProgress],
  );

  const deleteCustomTimeline = useCallback(
    (id: string) => {
      updateActiveProgress((bucket) => ({
        ...bucket,
        customTimelines: bucket.customTimelines.filter((timeline) => timeline.id !== id),
      }));
    },
    [updateActiveProgress],
  );

  const addCustomTimelineItem = useCallback(
    (timelineId: string, item: CustomTimelineItemDraft) => {
      const newItem = { ...item, id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` } as CustomTimelineItem;
      updateActiveProgress((bucket) => ({
        ...bucket,
        customTimelines: bucket.customTimelines.map((timeline) =>
          timeline.id === timelineId
            ? { ...timeline, items: [...timeline.items, newItem], updatedAt: new Date().toISOString() }
            : timeline,
        ),
      }));
    },
    [updateActiveProgress],
  );

  const removeCustomTimelineItem = useCallback(
    (timelineId: string, itemId: string) => {
      updateActiveProgress((bucket) => ({
        ...bucket,
        customTimelines: bucket.customTimelines.map((timeline) =>
          timeline.id === timelineId
            ? { ...timeline, items: timeline.items.filter((item) => item.id !== itemId), updatedAt: new Date().toISOString() }
            : timeline,
        ),
      }));
    },
    [updateActiveProgress],
  );

  const moveCustomTimelineItem = useCallback(
    (timelineId: string, itemId: string, direction: -1 | 1) => {
      updateActiveProgress((bucket) => ({
        ...bucket,
        customTimelines: bucket.customTimelines.map((timeline) => {
          if (timeline.id !== timelineId) return timeline;
          const index = timeline.items.findIndex((item) => item.id === itemId);
          const target = index + direction;
          if (index < 0 || target < 0 || target >= timeline.items.length) return timeline;
          const items = [...timeline.items];
          [items[index], items[target]] = [items[target], items[index]];
          return { ...timeline, items, updatedAt: new Date().toISOString() };
        }),
      }));
    },
    [updateActiveProgress],
  );

  const importSharedTimeline = useCallback(
    (timeline: Omit<CustomTimeline, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const imported: CustomTimeline = {
        ...timeline,
        id,
        createdAt: now,
        updatedAt: now,
        items: timeline.items.map((item) => ({ ...item, id: item.id || `item-${Math.random().toString(36).slice(2, 9)}` })),
      };
      updateActiveProgress((bucket) => ({
        ...bucket,
        customTimelines: [imported, ...bucket.customTimelines],
      }));
      return id;
    },
    [updateActiveProgress],
  );

  const setPreviewDraft = useCallback((value: boolean) => setPreviewDraftState(value), []);

  const mutateDraft = useCallback((mutator: (draft: Catalog) => void) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      mutator(next);
      return next;
    });
  }, []);

  const publishDraft = useCallback(
    (message: string) => {
      const now = new Date().toISOString();
      const nextPublished = structuredClone(draft);
      nextPublished.generatedAt = now;
      nextPublished.franchises = nextPublished.franchises.map((franchise) =>
        franchise.status === 'published' ? { ...franchise, updatedAt: now } : franchise,
      );
      nextPublished.revisions = [];
      const revision: Revision = {
        id: `rev-${Date.now().toString(36)}`,
        at: now,
        message: message.trim() || 'Published draft changes',
        stats: summarizeCatalog(nextPublished),
        snapshot: structuredClone(nextPublished),
      };
      const nextDraft: Catalog = {
        ...structuredClone(nextPublished),
        revisions: [revision, ...draft.revisions].slice(0, 8),
      };
      setPublished(nextPublished);
      setDraft(nextDraft);
    },
    [draft],
  );

  const restoreRevision = useCallback(
    (revisionId: string): boolean => {
      const revision = draft.revisions.find((item) => item.id === revisionId);
      if (!revision) return false;
      const restored = { ...structuredClone(revision.snapshot), revisions: draft.revisions };
      setDraft(restored);
      return true;
    },
    [draft.revisions],
  );

  const resetDraftFromSeed = useCallback(() => {
    setDraft((prev) => ({ ...cloneCatalog(SEED_CATALOG), revisions: prev.revisions }));
  }, []);

  const setFranchiseStatus = useCallback(
    (franchiseId: string, status: FranchiseStatus) => {
      mutateDraft((next) => {
        const franchise = next.franchises.find((item) => item.id === franchiseId);
        if (franchise) franchise.status = status;
      });
    },
    [mutateDraft],
  );

  const exportBackup = useCallback(() => {
    return JSON.stringify(
      {
        format: 'flocksaga-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        app: 'FlockSaga · ChronoFlock',
        published,
        draft,
        user,
      },
      null,
      2,
    );
  }, [published, draft, user]);

  const restoreBackup = useCallback((json: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(json) as { format?: string; published?: Catalog; draft?: Catalog; user?: UserState };
      if (parsed.format !== 'flocksaga-backup' || !parsed.published || !parsed.draft) {
        return { ok: false, error: 'This is not a FlockSaga backup file.' };
      }
      const nextPublished = normalizeCatalog(parsed.published);
      const nextDraft = normalizeCatalog(parsed.draft);
      if (!nextPublished || !nextDraft) return { ok: false, error: 'The backup catalog is missing required fields.' };
      setPublished(nextPublished);
      setDraft({ ...nextDraft, revisions: Array.isArray(nextDraft.revisions) ? nextDraft.revisions : [] });
      if (parsed.user) setUser(normalizeUser(parsed.user, new Date().toISOString()));
      return { ok: true };
    } catch (error) {
      return { ok: false, error: (error as Error).message };
    }
  }, []);

  const importCatalogFromBackup = useCallback(
    (json: string, target: 'draft' | 'published'): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(json) as Catalog | { draft?: Catalog; published?: Catalog; format?: string };
        const candidate = 'format' in parsed && parsed.format === 'flocksaga-backup'
          ? target === 'published'
            ? (parsed as { published?: Catalog }).published
            : (parsed as { draft?: Catalog }).draft
          : (parsed as Catalog);
        const normalized = normalizeCatalog(candidate ?? null);
        if (!normalized) return { ok: false, error: 'The file is not a FlockSaga catalog or backup.' };
        if (target === 'published') {
          setPublished({ ...normalized, revisions: [] });
          setDraft((prev) => ({ ...clone(normalized!), revisions: prev.revisions }));
        } else {
          setDraft({ ...normalized, revisions: Array.isArray(normalized.revisions) ? normalized.revisions : [] });
        }
        return { ok: true };
      } catch (error) {
        return { ok: false, error: (error as Error).message };
      }
    },
    [],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      published,
      draft,
      user,
      progress,
      activeProfile,
      previewDraft,
      activeCatalog,
      activeIndex,
      toast,
      notify,
      clearToast,
      markEpisodes,
      toggleEpisode,
      setWorkWatched,
      toggleWorkWatched,
      toggleSeasonWatched,
      toggleEvent,
      toggleWatchlist,
      isInWatchlist,
      updatePreferences,
      createProfile,
      switchProfile,
      resetProgress,
      exportUserData,
      importUserData,
      createCustomTimeline,
      updateCustomTimeline,
      deleteCustomTimeline,
      addCustomTimelineItem,
      removeCustomTimelineItem,
      moveCustomTimelineItem,
      importSharedTimeline,
      setPreviewDraft,
      mutateDraft,
      publishDraft,
      restoreRevision,
      resetDraftFromSeed,
      setFranchiseStatus,
      exportBackup,
      restoreBackup,
      importCatalogFromBackup,
    }),
    [
      ready,
      published,
      draft,
      user,
      progress,
      activeProfile,
      previewDraft,
      activeCatalog,
      activeIndex,
      toast,
      notify,
      clearToast,
      markEpisodes,
      toggleEpisode,
      setWorkWatched,
      toggleWorkWatched,
      toggleSeasonWatched,
      toggleEvent,
      toggleWatchlist,
      isInWatchlist,
      updatePreferences,
      createProfile,
      switchProfile,
      resetProgress,
      exportUserData,
      importUserData,
      createCustomTimeline,
      updateCustomTimeline,
      deleteCustomTimeline,
      addCustomTimelineItem,
      removeCustomTimelineItem,
      moveCustomTimelineItem,
      importSharedTimeline,
      setPreviewDraft,
      mutateDraft,
      publishDraft,
      restoreRevision,
      resetDraftFromSeed,
      setFranchiseStatus,
      exportBackup,
      restoreBackup,
      importCatalogFromBackup,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useFranchiseBySlug(slug: string | undefined): { franchise?: Franchise; index: CatalogIndex; previewDraft: boolean } {
  const { activeIndex, previewDraft } = useApp();
  const franchise = slug ? activeIndex.franchiseBySlug.get(slug) : undefined;
  return { franchise, index: activeIndex, previewDraft };
}
