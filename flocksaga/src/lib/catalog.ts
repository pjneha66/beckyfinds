import type {
  AuditAnomaly,
  Catalog,
  Character,
  Continuity,
  CrossoverEvent,
  CustomTimeline,
  CustomTimelineItem,
  Episode,
  Era,
  Franchise,
  OrderEntry,
  ProfileProgress,
  Season,
  Source,
  SourceRef,
  TimelineModeConfig,
  Universe,
  UserState,
  WatchOrder,
  Work,
} from '../types';

export interface EpisodeOrderPosition {
  orderId: string;
  orderName: string;
  modeKey: string;
  entryId: string;
  position: number;
  yearLabel: string;
  certainty: string;
}

export interface CatalogIndex {
  catalog: Catalog;
  franchiseById: Map<string, Franchise>;
  franchiseBySlug: Map<string, Franchise>;
  universeById: Map<string, Universe>;
  continuityById: Map<string, Continuity>;
  eraById: Map<string, Era>;
  workById: Map<string, Work>;
  seasonById: Map<string, Season>;
  episodeById: Map<string, Episode>;
  characterById: Map<string, Character>;
  eventById: Map<string, CrossoverEvent>;
  orderById: Map<string, WatchOrder>;
  sourceById: Map<string, Source>;
  anomalyById: Map<string, AuditAnomaly>;
  episodesByWork: Map<string, Episode[]>;
  seasonsByWork: Map<string, Season[]>;
  worksByFranchise: Map<string, Work[]>;
  ordersByFranchise: Map<string, WatchOrder[]>;
  universePositionsByEpisode: Map<string, EpisodeOrderPosition[]>;
  universePositionsByWork: Map<string, EpisodeOrderPosition[]>;
}

const indexCache = new WeakMap<Catalog, CatalogIndex>();

export function getCatalogIndex(catalog: Catalog): CatalogIndex {
  const cached = indexCache.get(catalog);
  if (cached) return cached;

  const franchiseById = new Map(catalog.franchises.map((item) => [item.id, item]));
  const franchiseBySlug = new Map(catalog.franchises.map((item) => [item.slug, item]));
  const universeById = new Map(catalog.universes.map((item) => [item.id, item]));
  const continuityById = new Map(catalog.continuities.map((item) => [item.id, item]));
  const eraById = new Map(catalog.eras.map((item) => [item.id, item]));
  const workById = new Map(catalog.works.map((item) => [item.id, item]));
  const seasonById = new Map(catalog.seasons.map((item) => [item.id, item]));
  const episodeById = new Map(catalog.episodes.map((item) => [item.id, item]));
  const characterById = new Map(catalog.characters.map((item) => [item.id, item]));
  const eventById = new Map(catalog.events.map((item) => [item.id, item]));
  const orderById = new Map(catalog.orders.map((item) => [item.id, item]));
  const sourceById = new Map(catalog.sources.map((item) => [item.id, item]));
  const anomalyById = new Map(catalog.anomalies.map((item) => [item.id, item]));

  const episodesByWork = new Map<string, Episode[]>();
  for (const episode of catalog.episodes) {
    const list = episodesByWork.get(episode.workId) ?? [];
    list.push(episode);
    episodesByWork.set(episode.workId, list);
  }
  for (const list of episodesByWork.values()) {
    list.sort((a, b) => (a.seasonNumber - b.seasonNumber) || (a.episodeNumber - b.episodeNumber));
  }

  const seasonsByWork = new Map<string, Season[]>();
  for (const season of catalog.seasons) {
    const list = seasonsByWork.get(season.workId) ?? [];
    list.push(season);
    seasonsByWork.set(season.workId, list);
  }
  for (const list of seasonsByWork.values()) list.sort((a, b) => a.number - b.number);

  const worksByFranchise = new Map<string, Work[]>();
  for (const work of catalog.works) {
    const list = worksByFranchise.get(work.franchiseId) ?? [];
    list.push(work);
    worksByFranchise.set(work.franchiseId, list);
  }
  const ordersByFranchise = new Map<string, WatchOrder[]>();
  for (const order of catalog.orders) {
    const list = ordersByFranchise.get(order.franchiseId) ?? [];
    list.push(order);
    ordersByFranchise.set(order.franchiseId, list);
  }

  const index: CatalogIndex = {
    catalog,
    franchiseById,
    franchiseBySlug,
    universeById,
    continuityById,
    eraById,
    workById,
    seasonById,
    episodeById,
    characterById,
    eventById,
    orderById,
    sourceById,
    anomalyById,
    episodesByWork,
    seasonsByWork,
    worksByFranchise,
    ordersByFranchise,
    universePositionsByEpisode: new Map(),
    universePositionsByWork: new Map(),
  };

  // Build entry -> episode/work coverage maps for order-position lookups and progress by era.
  for (const order of catalog.orders) {
    const franchise = franchiseById.get(order.franchiseId);
    if (!franchise) continue;
    for (const entry of order.entries) {
      if (!entry.workId) continue;
      const episodes = resolveEntryEpisodes(entry, index);
      const position: EpisodeOrderPosition = {
        orderId: order.id,
        orderName: order.name,
        modeKey: order.modeKey,
        entryId: entry.id,
        position: entry.position,
        yearLabel: entry.yearLabel,
        certainty: entry.certainty,
      };
      if (episodes.length > 0) {
        for (const episode of episodes) {
          const list = index.universePositionsByEpisode.get(episode.id) ?? [];
          if (!list.some((item) => item.orderId === order.id && item.entryId === entry.id)) list.push(position);
          index.universePositionsByEpisode.set(episode.id, list);
        }
      } else {
        const list = index.universePositionsByWork.get(entry.workId) ?? [];
        if (!list.some((item) => item.orderId === order.id && item.entryId === entry.id)) list.push(position);
        index.universePositionsByWork.set(entry.workId, list);
      }
    }
  }

  indexCache.set(catalog, index);
  return index;
}

export function resolveEntryEpisodes(entry: OrderEntry, index: CatalogIndex): Episode[] {
  if (!entry.workId || entry.entryKind === 'note') return [];
  const work = index.workById.get(entry.workId);
  if (!work) return [];
  const episodes = index.episodesByWork.get(work.id) ?? [];
  if (episodes.length === 0) return [];
  if (entry.episodeId) {
    const found = episodes.find((episode) => episode.id === entry.episodeId);
    return found ? [found] : [];
  }
  if (entry.seasonNumber !== undefined) {
    const seasonEnd = entry.seasonEndNumber ?? entry.seasonNumber;
    let result = episodes.filter((episode) => episode.seasonNumber >= entry.seasonNumber! && episode.seasonNumber <= seasonEnd);
    if (entry.episodeStart !== undefined) {
      const start = entry.episodeStart;
      const end = entry.episodeEnd ?? start;
      result = result.filter(
        (episode) =>
          episode.seasonNumber === entry.seasonNumber && episode.episodeNumber >= start && episode.episodeNumber <= end,
      );
    }
    return result;
  }
  return episodes;
}

export function isEntryWatchable(entry: OrderEntry, index: CatalogIndex): boolean {
  if (entry.entryKind === 'note') return false;
  if (!entry.workId) return false;
  const work = index.workById.get(entry.workId as string);
  return Boolean(work);
}

export function isEntryComplete(
  entry: OrderEntry,
  watchedEpisodes: Record<string, string>,
  watchedWorks: Record<string, string>,
  index: CatalogIndex,
): boolean {
  if (!isEntryWatchable(entry, index)) return false;
  const episodes = resolveEntryEpisodes(entry, index);
  if (episodes.length > 0) return episodes.every((episode) => Boolean(watchedEpisodes[episode.id]));
  return Boolean(entry.workId && watchedWorks[entry.workId]);
}

export function getEntryCoverage(entry: OrderEntry, index: CatalogIndex): number {
  const episodes = resolveEntryEpisodes(entry, index);
  if (episodes.length > 0) return episodes.length;
  return entry.workId ? 1 : 0;
}

export function getEntryCompletedCount(
  entry: OrderEntry,
  watchedEpisodes: Record<string, string>,
  watchedWorks: Record<string, string>,
  index: CatalogIndex,
): number {
  const episodes = resolveEntryEpisodes(entry, index);
  if (episodes.length > 0) return episodes.filter((episode) => Boolean(watchedEpisodes[episode.id])).length;
  return entry.workId && watchedWorks[entry.workId] ? 1 : 0;
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatEpisodeCode(seasonNumber: number, episodeNumber: number): string {
  return `S${pad2(seasonNumber)}E${pad2(episodeNumber)}`;
}

export function formatAirDate(iso: string | null | undefined): string {
  if (!iso) return 'Air date not in source';
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date);
}

export function formatYearRange(work: Work): string {
  if (work.yearStart && work.yearEnd && work.yearEnd !== work.yearStart) return `${work.yearStart}–${work.yearEnd}`;
  if (work.yearStart) return String(work.yearStart);
  return 'Year not stated in source';
}

export function formatEntryTitle(
  entry: OrderEntry,
  index: CatalogIndex,
  options: { hideSpoilers?: boolean; watchedEpisodes?: Record<string, string> } = {},
): string {
  if (entry.entryKind === 'note') return entry.workTitleRaw;
  const work = entry.workId ? index.workById.get(entry.workId) : undefined;
  const workTitle = work?.title ?? entry.workTitleRaw ?? 'Unknown production';
  if (entry.entryKind === 'comic-issue-range' && entry.issueStart !== undefined) {
    return `${workTitle} · Issues #${entry.issueStart}${entry.issueEnd && entry.issueEnd !== entry.issueStart ? `–#${entry.issueEnd}` : ''}`;
  }
  if (entry.entryKind === 'episode-range') {
    const season = entry.seasonNumber !== undefined ? `Season ${entry.seasonNumber}` : '';
    const episodes = entry.episodeStart !== undefined ? `Episodes ${entry.episodeStart}–${entry.episodeEnd ?? entry.episodeStart}` : '';
    return [workTitle, season, episodes].filter(Boolean).join(' · ');
  }
  if (entry.entryKind === 'single-episode') {
    const code = entry.seasonNumber !== undefined && entry.episodeStart !== undefined
      ? formatEpisodeCode(entry.seasonNumber, entry.episodeStart)
      : entry.episodeLabelRaw ?? '';
    const episode =
      (entry.episodeId ? index.episodeById.get(entry.episodeId) : undefined) ??
      (entry.workId && entry.seasonNumber !== undefined && entry.episodeStart !== undefined
        ? index.episodeById.get(`${entry.workId}-s${pad2(entry.seasonNumber)}e${pad2(entry.episodeStart)}`)
        : undefined);
    const episodeTitle = episode?.title ?? entry.episodeTitleRaw ?? null;
    const watched = episode ? Boolean(options.watchedEpisodes?.[episode.id]) : false;
    if (episodeTitle && !(options.hideSpoilers && !watched)) return `${workTitle} ${code} · ${episodeTitle}`;
    return `${workTitle} ${code}`.trim();
  }
  if (entry.entryKind === 'season-range') {
    const from = entry.seasonNumber ?? 1;
    const to = entry.seasonEndNumber ?? from;
    return `${workTitle} · Seasons ${from}–${to}`;
  }
  if (entry.entryKind === 'season') {
    return `${workTitle} · Season ${entry.seasonNumber ?? '?'}`;
  }
  if (work?.kind === 'comic') return workTitle;
  return workTitle;
}

export function formatEntryShort(entry: OrderEntry, index: CatalogIndex): string {
  const work = entry.workId ? index.workById.get(entry.workId) : undefined;
  const workTitle = work?.title ?? entry.workTitleRaw;
  if (entry.entryKind === 'single-episode' && entry.seasonNumber !== undefined && entry.episodeStart !== undefined) {
    return `${workTitle} ${formatEpisodeCode(entry.seasonNumber, entry.episodeStart)}`;
  }
  if (entry.entryKind === 'episode-range' && entry.seasonNumber !== undefined) {
    return `${workTitle} S${pad2(entry.seasonNumber)}E${pad2(entry.episodeStart ?? 0)}–E${pad2(entry.episodeEnd ?? entry.episodeStart ?? 0)}`;
  }
  if (entry.entryKind === 'season-range') return `${workTitle} S${entry.seasonNumber}–S${entry.seasonEndNumber}`;
  if (entry.entryKind === 'season') return `${workTitle} S${entry.seasonNumber}`;
  return formatEntryTitle(entry, index);
}

export function formatSourceRef(ref: SourceRef, index: CatalogIndex): string {
  const source = index.sourceById.get(ref.sourceId);
  const parts: string[] = [];
  if (source) parts.push(source.title);
  if (ref.sheet) parts.push(ref.sheet);
  if (ref.row !== undefined && ref.row !== null) parts.push(`row ${ref.row}`);
  if (ref.note) parts.push(ref.note);
  return parts.join(' · ');
}

export function getWorkUniverseId(work: Work, seasonNumber: number | undefined, index: CatalogIndex): string {
  if (seasonNumber !== undefined) {
    const season = index.seasonById.get(`${work.id}-s${pad2(seasonNumber)}`);
    if (season?.universeId) return season.universeId;
  }
  return work.universeId;
}

export function getEpisodeUniverseId(episode: Episode, index: CatalogIndex): string {
  const work = index.workById.get(episode.workId);
  if (!work) return '';
  return getWorkUniverseId(work, episode.seasonNumber, index);
}

export function getModeOrder(franchise: Franchise, modeKey: string, index: CatalogIndex): WatchOrder | undefined {
  const mode = franchise.modes.find((item) => item.key === modeKey && item.enabled);
  if (!mode?.orderId) return undefined;
  const order = index.orderById.get(mode.orderId);
  return order?.franchiseId === franchise.id ? order : undefined;
}

export function getDefaultOrder(franchise: Franchise, index: CatalogIndex, level: 'beginner' | 'complete' = 'beginner'): WatchOrder | undefined {
  const enabledModes = franchise.modes.filter((mode) => mode.enabled && mode.orderId && index.orderById.has(mode.orderId));
  const preferred = enabledModes.find((mode) => mode.level === level) ?? enabledModes.find((mode) => mode.key === 'recommended') ?? enabledModes[0];
  return preferred?.orderId ? index.orderById.get(preferred.orderId) : undefined;
}

export function getEnabledModes(franchise: Franchise, index: CatalogIndex, level?: 'beginner' | 'complete'): TimelineModeConfig[] {
  return franchise.modes.filter((mode) => {
    if (!mode.enabled || !mode.orderId || !index.orderById.has(mode.orderId)) return false;
    if (level === 'beginner') return mode.level === 'beginner' || mode.level === 'reference';
    return true;
  });
}

export interface ProgressByWork {
  workId: string;
  title: string;
  poster?: string;
  watched: number;
  total: number;
  percent: number;
  complete: boolean;
}

export interface ProgressBySeason {
  seasonId: string;
  workId: string;
  workTitle: string;
  seasonNumber: number;
  watched: number;
  total: number;
  percent: number;
  complete: boolean;
  universeId?: string;
}

export interface ProgressByEra {
  eraId: string;
  name: string;
  order: number;
  watched: number;
  total: number;
  percent: number;
}

export interface ProgressByUniverse {
  universeId: string;
  name: string;
  color: string;
  watched: number;
  total: number;
  percent: number;
}

export interface ProgressSummary {
  franchiseId?: string;
  totalEpisodes: number;
  watchedEpisodes: number;
  remainingEpisodes: number;
  totalStandaloneWorks: number;
  watchedStandaloneWorks: number;
  totalTitles: number;
  completedTitles: number;
  totalUnits: number;
  watchedUnits: number;
  remainingUnits: number;
  percent: number;
  byWork: ProgressByWork[];
  bySeason: ProgressBySeason[];
  byEra: ProgressByEra[];
  byUniverse: ProgressByUniverse[];
  recentlyWatched: ProfileProgress['watchHistory'];
}

export function computeProgress(
  index: CatalogIndex,
  user: Pick<ProfileProgress, 'watchedEpisodes' | 'watchedWorks' | 'watchHistory'>,
  franchiseId?: string,
): ProgressSummary {
  const works = franchiseId ? index.worksByFranchise.get(franchiseId) ?? [] : index.catalog.works;
  const workIds = new Set(works.map((work) => work.id));
  const episodes = index.catalog.episodes.filter((episode) => workIds.has(episode.workId));
  const episodeWorks = new Set(episodes.map((episode) => episode.workId));
  const standaloneWorks = works.filter((work) => !episodeWorks.has(work.id));

  const watchedEpisodes = episodes.filter((episode) => Boolean(user.watchedEpisodes[episode.id])).length;
  const watchedStandalone = standaloneWorks.filter((work) => Boolean(user.watchedWorks[work.id])).length;
  const totalUnits = episodes.length + standaloneWorks.length;
  const watchedUnits = watchedEpisodes + watchedStandalone;

  const byWork: ProgressByWork[] = works
    .map((work) => {
      const workEpisodes = index.episodesByWork.get(work.id) ?? [];
      if (workEpisodes.length > 0) {
        const watched = workEpisodes.filter((episode) => Boolean(user.watchedEpisodes[episode.id])).length;
        return {
          workId: work.id,
          title: work.title,
          poster: work.poster,
          watched,
          total: workEpisodes.length,
          percent: Math.round((watched / workEpisodes.length) * 100),
          complete: watched === workEpisodes.length,
        };
      }
      const watched = user.watchedWorks[work.id] ? 1 : 0;
      return {
        workId: work.id,
        title: work.title,
        poster: work.poster,
        watched,
        total: 1,
        percent: watched ? 100 : 0,
        complete: Boolean(watched),
      };
    })
    .filter((item) => item.total > 0);

  const bySeason: ProgressBySeason[] = [];
  for (const work of works) {
    const seasons = index.seasonsByWork.get(work.id) ?? [];
    for (const season of seasons) {
      const seasonEpisodes = (index.episodesByWork.get(work.id) ?? []).filter((episode) => episode.seasonNumber === season.number);
      const watched = seasonEpisodes.filter((episode) => Boolean(user.watchedEpisodes[episode.id])).length;
      bySeason.push({
        seasonId: season.id,
        workId: work.id,
        workTitle: work.title,
        seasonNumber: season.number,
        watched,
        total: seasonEpisodes.length,
        percent: seasonEpisodes.length ? Math.round((watched / seasonEpisodes.length) * 100) : 0,
        complete: seasonEpisodes.length > 0 && watched === seasonEpisodes.length,
        universeId: season.universeId ?? work.universeId,
      });
    }
  }

  // Era progress is computed from the primary curated/watch order for the franchise.
  const byEra: ProgressByEra[] = [];
  const franchise = franchiseId ? index.franchiseById.get(franchiseId) : index.catalog.franchises.find((f) => f.status === 'published');
  if (franchise) {
    const order = getDefaultOrder(franchise, index, 'beginner') ?? index.orderById.get(franchise.modes.find((m) => m.orderId)?.orderId ?? '');
    if (order) {
      const eraTotals = new Map<string, { watched: number; total: number }>();
      for (const entry of order.entries) {
        if (!entry.eraId || !isEntryWatchable(entry, index)) continue;
        const current = eraTotals.get(entry.eraId) ?? { watched: 0, total: 0 };
        const isStandalone = resolveEntryEpisodes(entry, index).length === 0 && Boolean(entry.workId);
        const completed = isEntryComplete(entry, user.watchedEpisodes, user.watchedWorks, index) ? 1 : 0;
        const partialEpisodes = resolveEntryEpisodes(entry, index).length;
        if (partialEpisodes > 0) {
          current.total += 1;
          current.watched += completed;
        } else if (isStandalone) {
          current.total += 1;
          current.watched += completed;
        }
        eraTotals.set(entry.eraId, current);
      }
      const eras = index.catalog.eras.filter((era) => era.franchiseId === franchise.id).sort((a, b) => a.order - b.order);
      for (const era of eras) {
        const totals = eraTotals.get(era.id) ?? { watched: 0, total: 0 };
        byEra.push({
          eraId: era.id,
          name: era.name,
          order: era.order,
          watched: totals.watched,
          total: totals.total,
          percent: totals.total ? Math.round((totals.watched / totals.total) * 100) : 0,
        });
      }
    }
  }

  const universeTotals = new Map<string, { watched: number; total: number }>();
  for (const episode of episodes) {
    const universeId = getEpisodeUniverseId(episode, index);
    if (!universeId) continue;
    const current = universeTotals.get(universeId) ?? { watched: 0, total: 0 };
    current.total += 1;
    if (user.watchedEpisodes[episode.id]) current.watched += 1;
    universeTotals.set(universeId, current);
  }
  for (const work of standaloneWorks) {
    const current = universeTotals.get(work.universeId) ?? { watched: 0, total: 0 };
    current.total += 1;
    if (user.watchedWorks[work.id]) current.watched += 1;
    universeTotals.set(work.universeId, current);
  }
  const byUniverse: ProgressByUniverse[] = [];
  for (const [universeId, totals] of universeTotals.entries()) {
    const universe = index.universeById.get(universeId);
    if (!universe) continue;
    byUniverse.push({
      universeId,
      name: universe.name,
      color: universe.color,
      watched: totals.watched,
      total: totals.total,
      percent: totals.total ? Math.round((totals.watched / totals.total) * 100) : 0,
    });
  }
  byUniverse.sort((a, b) => b.total - a.total);

  return {
    franchiseId,
    totalEpisodes: episodes.length,
    watchedEpisodes,
    remainingEpisodes: episodes.length - watchedEpisodes,
    totalStandaloneWorks: standaloneWorks.length,
    watchedStandaloneWorks: watchedStandalone,
    totalTitles: works.length,
    completedTitles: byWork.filter((item) => item.complete).length,
    totalUnits,
    watchedUnits,
    remainingUnits: totalUnits - watchedUnits,
    percent: totalUnits > 0 ? Math.round((watchedUnits / totalUnits) * 100) : 0,
    byWork,
    bySeason,
    byEra,
    byUniverse,
    recentlyWatched: [...user.watchHistory].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 12),
  };
}

export interface NextUpResult {
  order: WatchOrder;
  entry?: OrderEntry;
  resumeEpisode?: Episode;
  lastCompletedEntry?: OrderEntry;
  completedEntries: number;
  totalEntries: number;
}

export function getNextUp(order: WatchOrder, index: CatalogIndex, user: Pick<ProfileProgress, 'watchedEpisodes' | 'watchedWorks'>): NextUpResult {
  let completedEntries = 0;
  let watchableCount = 0;
  let firstIncomplete: OrderEntry | undefined;
  let lastCompleteBeforeIncomplete: OrderEntry | undefined;
  let lastCompleteAny: OrderEntry | undefined;
  for (const entry of order.entries) {
    if (!isEntryWatchable(entry, index)) continue;
    watchableCount += 1;
    if (isEntryComplete(entry, user.watchedEpisodes, user.watchedWorks, index)) {
      completedEntries += 1;
      lastCompleteAny = entry;
      if (!firstIncomplete) lastCompleteBeforeIncomplete = entry;
    } else if (!firstIncomplete) {
      firstIncomplete = entry;
    }
  }
  let resumeEpisode: Episode | undefined;
  if (firstIncomplete) {
    const episodes = resolveEntryEpisodes(firstIncomplete, index);
    resumeEpisode = episodes.find((episode) => !user.watchedEpisodes[episode.id]);
  }
  return {
    order,
    entry: firstIncomplete,
    resumeEpisode,
    lastCompletedEntry: firstIncomplete ? lastCompleteBeforeIncomplete : lastCompleteAny,
    completedEntries,
    totalEntries: watchableCount,
  };
}

export function getWorksForUniverse(universeId: string, index: CatalogIndex): Array<{ work: Work; reason: string }> {
  const results: Array<{ work: Work; reason: string }> = [];
  for (const work of index.catalog.works) {
    if (work.universeId === universeId) {
      results.push({ work, reason: 'Primary universe' });
      continue;
    }
    const seasons = index.seasonsByWork.get(work.id) ?? [];
    const matchingSeasons = seasons.filter((season) => season.universeId === universeId && season.universeId !== work.universeId);
    if (matchingSeasons.length > 0) {
      results.push({ work, reason: `Seasons ${matchingSeasons.map((season) => season.number).join(', ')}` });
    }
  }
  return results;
}

export function countEpisodesForWork(workId: string, index: CatalogIndex): number {
  return index.episodesByWork.get(workId)?.length ?? 0;
}

export function getCanonLabel(canonStatus: Work['canonStatus']): string {
  switch (canonStatus) {
    case 'main':
      return 'Main continuity';
    case 'alternate':
      return 'Alternate continuity';
    case 'adjacent':
      return 'Adjacent / unconfirmed';
    case 'disputed':
      return 'Disputed continuity';
    case 'non-canon':
      return 'Non-canon';
    default:
      return 'Unconfirmed';
  }
}

export function getCertaintyLabel(certainty: string): string {
  switch (certainty) {
    case 'confirmed':
      return 'Officially confirmed';
    case 'release':
      return 'Release order';
    case 'editorial':
      return 'Curated / editorial';
    case 'derived':
      return 'Derived from source';
    case 'unconfirmed':
      return 'Unconfirmed / editorial';
    default:
      return certainty;
  }
}

export function duplicateEpisodeInfo(episode: Episode): string | null {
  if (!episode.flags.includes('DUPLICATE_EPISODE_CANDIDATE')) return null;
  return `Duplicate candidate rows: ${episode.sourceRows.map((row) => `row ${row}`).join(', ')}`;
}

export function getAnomaliesForEpisode(episodeId: string, index: CatalogIndex): AuditAnomaly[] {
  return index.catalog.anomalies.filter((anomaly) => anomaly.episodeId === episodeId);
}

export function getWorksForCharacter(character: Character, index: CatalogIndex): Work[] {
  return character.workIds.map((id) => index.workById.get(id)).filter((work): work is Work => Boolean(work));
}

export function getEventsForEpisode(episodeId: string, index: CatalogIndex): Array<{ event: CrossoverEvent; itemIndex: number }> {
  const episode = index.episodeById.get(episodeId);
  if (!episode) return [];
  const matches: Array<{ event: CrossoverEvent; itemIndex: number }> = [];
  for (const event of index.catalog.events) {
    event.items.forEach((item, itemIndex) => {
      if (item.kind === 'episode' && item.workId === episode.workId && item.seasonNumber === episode.seasonNumber && item.episodeNumber === episode.episodeNumber) {
        matches.push({ event, itemIndex });
      }
    });
  }
  return matches;
}

export function getEventsForWork(workId: string, index: CatalogIndex): Array<{ event: CrossoverEvent; itemIndex: number }> {
  const matches: Array<{ event: CrossoverEvent; itemIndex: number }> = [];
  for (const event of index.catalog.events) {
    event.items.forEach((item, itemIndex) => {
      if (item.workId === workId && (item.kind === 'work' || item.kind === 'episode')) {
        if (item.kind === 'work') matches.push({ event, itemIndex });
      }
    });
  }
  return matches;
}

export function isEventItemComplete(
  item: CrossoverEvent['items'][number],
  watchedEpisodes: Record<string, string>,
  watchedWorks: Record<string, string>,
  index: CatalogIndex,
): boolean {
  if (item.kind === 'work') return Boolean(watchedWorks[item.workId]);
  const id = `${item.workId}-s${pad2(item.seasonNumber ?? 0)}e${pad2(item.episodeNumber ?? 0)}`;
  return Boolean(watchedEpisodes[id]) || Boolean(index.episodeById.get(id) && watchedEpisodes[index.episodeById.get(id)!.id]);
}

export function eventProgress(
  event: CrossoverEvent,
  watchedEpisodes: Record<string, string>,
  watchedWorks: Record<string, string>,
  index: CatalogIndex,
): { requiredTotal: number; requiredWatched: number; optionalTotal: number; optionalWatched: number; percent: number; complete: boolean } {
  let requiredTotal = 0;
  let requiredWatched = 0;
  let optionalTotal = 0;
  let optionalWatched = 0;
  for (const item of event.items) {
    const done = isEventItemComplete(item, watchedEpisodes, watchedWorks, index);
    if (item.optional) {
      optionalTotal += 1;
      if (done) optionalWatched += 1;
    } else {
      requiredTotal += 1;
      if (done) requiredWatched += 1;
    }
  }
  return {
    requiredTotal,
    requiredWatched,
    optionalTotal,
    optionalWatched,
    percent: requiredTotal ? Math.round((requiredWatched / requiredTotal) * 100) : 100,
    complete: requiredTotal > 0 && requiredWatched === requiredTotal,
  };
}

export function getOrderByModeKey(
  modes: TimelineModeConfig[],
  key: string,
  index: CatalogIndex,
  franchiseId?: string,
): WatchOrder | undefined {
  const mode = modes.find((item) => item.key === key);
  if (!mode?.orderId) return undefined;
  const order = index.orderById.get(mode.orderId);
  if (!order) return undefined;
  if (franchiseId && order.franchiseId !== franchiseId) return undefined;
  return order;
}

export interface TimelineEntryFilters {
  type?: 'all' | Work['kind'];
  universeId?: string;
  eraId?: string;
  canonStatus?: string;
  seasonNumber?: number | 'all';
  query?: string;
}

export function entryMatchesFilters(entry: OrderEntry, filters: TimelineEntryFilters, index: CatalogIndex): boolean {
  if (entry.entryKind === 'note' && (filters.type && filters.type !== 'all')) return false;
  const work = entry.workId ? index.workById.get(entry.workId) : undefined;
  const resolvedUniverse = entry.universeId ?? (work ? getWorkUniverseId(work, entry.seasonNumber, index) : undefined);
  if (filters.type && filters.type !== 'all') {
    if (!work) return false;
    if (filters.type === 'series' && work.kind !== 'series') return false;
    if (filters.type === 'film' && work.kind !== 'film') return false;
    if (filters.type === 'comic' && work.kind !== 'comic') return false;
  }
  if (filters.universeId && filters.universeId !== 'all') {
    if (resolvedUniverse !== filters.universeId) return false;
  }
  if (filters.eraId && filters.eraId !== 'all') {
    if (entry.eraId !== filters.eraId) return false;
  }
  if (filters.canonStatus && filters.canonStatus !== 'all') {
    if (!work || work.canonStatus !== filters.canonStatus) return false;
  }
  if (filters.seasonNumber !== undefined && filters.seasonNumber !== 'all') {
    const episodes = resolveEntryEpisodes(entry, index);
    const seasons = new Set<number>();
    if (entry.seasonNumber !== undefined) {
      const end = entry.seasonEndNumber ?? entry.seasonNumber;
      for (let s = entry.seasonNumber; s <= end; s += 1) seasons.add(s);
    }
    episodes.forEach((episode) => seasons.add(episode.seasonNumber));
    if (!seasons.has(filters.seasonNumber)) return false;
  }
  if (filters.query && filters.query.trim()) {
    const q = filters.query.trim().toLowerCase();
    const haystack = [
      entry.workTitleRaw,
      entry.episodeLabelRaw,
      entry.episodeTitleRaw,
      entry.note,
      work?.title,
      work?.titleVariants.join(' '),
      ...resolveEntryEpisodes(entry, index).map((episode) => `${episode.title ?? ''} ${episode.rawCode}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

export interface SeasonOption {
  workId: string;
  workTitle: string;
  seasonNumber: number;
}

export function getSeasonOptions(entries: OrderEntry[], index: CatalogIndex): SeasonOption[] {
  const map = new Map<string, SeasonOption>();
  for (const entry of entries) {
    if (!entry.workId) continue;
    const work = index.workById.get(entry.workId);
    if (!work || work.kind !== 'series') continue;
    const seasons = new Set<number>();
    if (entry.seasonNumber !== undefined) {
      const end = entry.seasonEndNumber ?? entry.seasonNumber;
      for (let s = entry.seasonNumber; s <= end; s += 1) seasons.add(s);
    }
    (index.episodesByWork.get(entry.workId) ?? [])
      .filter((episode) => entry.episodeId === episode.id || (entry.seasonNumber === episode.seasonNumber && entry.episodeStart !== undefined && episode.episodeNumber >= entry.episodeStart && episode.episodeNumber <= (entry.episodeEnd ?? entry.episodeStart)))
      .forEach((episode) => seasons.add(episode.seasonNumber));
    for (const seasonNumber of seasons) {
      map.set(`${entry.workId}:${seasonNumber}`, { workId: entry.workId, workTitle: work.title, seasonNumber });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.workTitle.localeCompare(b.workTitle) || a.seasonNumber - b.seasonNumber);
}

export function formatCustomTimelineItem(item: CustomTimelineItem, index: CatalogIndex): { title: string; subtitle: string; workId: string } {
  const work = index.workById.get(item.workId);
  if (item.kind === 'episode') {
    const episode = index.episodeById.get(`${item.workId}-s${pad2(item.seasonNumber)}e${pad2(item.episodeNumber)}`);
    return {
      title: `${work?.title ?? item.workId} ${formatEpisodeCode(item.seasonNumber, item.episodeNumber)}`,
      subtitle: episode?.title ?? 'Episode title not in source',
      workId: item.workId,
    };
  }
  if (item.seasonNumber !== undefined) {
    const to = item.seasonEndNumber ?? item.seasonNumber;
    return {
      title: `${work?.title ?? item.workId} · ${to !== item.seasonNumber ? `Seasons ${item.seasonNumber}–${to}` : `Season ${item.seasonNumber}`}`,
      subtitle: 'Season selection',
      workId: item.workId,
    };
  }
  return {
    title: work?.title ?? item.workId,
    subtitle: work?.kind === 'comic' ? 'Comic / issues' : work?.kind === 'film' ? 'Film' : 'Series',
    workId: item.workId,
  };
}

export function getCustomTimelineEpisodes(item: CustomTimelineItem, index: CatalogIndex): Episode[] {
  const episodes = index.episodesByWork.get(item.workId) ?? [];
  if (item.kind === 'episode') {
    const id = `${item.workId}-s${pad2(item.seasonNumber)}e${pad2(item.episodeNumber)}`;
    const episode = index.episodeById.get(id);
    return episode ? [episode] : [];
  }
  if (item.seasonNumber !== undefined) {
    const to = item.seasonEndNumber ?? item.seasonNumber;
    return episodes.filter((episode) => episode.seasonNumber >= item.seasonNumber! && episode.seasonNumber <= to);
  }
  return episodes;
}

export function isCustomItemComplete(
  item: CustomTimelineItem,
  watchedEpisodes: Record<string, string>,
  watchedWorks: Record<string, string>,
  index: CatalogIndex,
): boolean {
  const episodes = getCustomTimelineEpisodes(item, index);
  if (episodes.length > 0) return episodes.every((episode) => Boolean(watchedEpisodes[episode.id]));
  return Boolean(watchedWorks[item.workId]);
}

export function markCustomItemWatched(
  item: CustomTimelineItem,
  index: CatalogIndex,
): { episodeIds: string[]; workId?: string } {
  const episodes = getCustomTimelineEpisodes(item, index);
  if (episodes.length > 0) return { episodeIds: episodes.map((episode) => episode.id) };
  return { episodeIds: [], workId: item.workId };
}

export function countAnomalies(catalog: Catalog): { open: number; resolved: number; ignored: number; error: number; warning: number; info: number } {
  const result = { open: 0, resolved: 0, ignored: 0, error: 0, warning: 0, info: 0 };
  for (const anomaly of catalog.anomalies) {
    result[anomaly.status] += 1;
    result[anomaly.severity] += 1;
  }
  return result;
}

export function getAuditForFranchise(catalog: Catalog, franchiseId: string): AuditAnomaly[] {
  return catalog.anomalies.filter((anomaly) => anomaly.franchiseId === franchiseId);
}

export function isFranchisePublic(franchise: Franchise): boolean {
  return franchise.status === 'published';
}

export function isUpcoming(franchise: Franchise): boolean {
  return franchise.status === 'upcoming';
}

export function getPublishedFranchises(catalog: Catalog): Franchise[] {
  return catalog.franchises.filter((franchise) => franchise.status === 'published');
}

export function getVisibleFranchises(catalog: Catalog, includeUnpublishedPreview = false): Franchise[] {
  if (includeUnpublishedPreview) return catalog.franchises;
  return catalog.franchises.filter((franchise) => franchise.status === 'published' || franchise.status === 'upcoming');
}

export function searchCatalog(
  catalog: Catalog,
  query: string,
  options: { includeUnpublished?: boolean; limit?: number } = {},
): Array<{
  type: 'franchise' | 'work' | 'episode' | 'character' | 'event' | 'era' | 'order';
  id: string;
  title: string;
  subtitle: string;
  route: string;
  franchiseId?: string;
  badge?: string;
  score: number;
}> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const index = getCatalogIndex(catalog);
  const tokens = q.split(/\s+/).filter(Boolean);
  const results: Array<{
    type: 'franchise' | 'work' | 'episode' | 'character' | 'event' | 'era' | 'order';
    id: string;
    title: string;
    subtitle: string;
    route: string;
    franchiseId?: string;
    badge?: string;
    score: number;
  }> = [];
  const visible = options.includeUnpublished ? catalog.franchises : catalog.franchises.filter((f) => f.status === 'published' || f.status === 'upcoming');
  const visibleIds = new Set(visible.map((f) => f.id));
  const scoreText = (text: string, boost = 0): number => {
    const lower = text.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (lower === token) score += 120;
      else if (lower.startsWith(token)) score += 70;
      else if (lower.includes(token)) score += 35;
      else return 0;
    }
    return score + boost;
  };
  const allTokensMatch = (text: string): boolean => tokens.every((token) => text.toLowerCase().includes(token));

  for (const franchise of visible) {
    const text = `${franchise.name} ${franchise.shortName} ${franchise.tagline} ${franchise.description}`;
    const score = scoreText(text, 10);
    if (score > 0 && allTokensMatch(franchise.name + ' ' + franchise.description)) {
      results.push({
        type: 'franchise',
        id: franchise.id,
        title: franchise.name,
        subtitle: franchise.status === 'upcoming' ? 'Upcoming franchise' : franchise.tagline,
        route: `/franchise/${franchise.slug}`,
        franchiseId: franchise.id,
        badge: franchise.status === 'upcoming' ? 'Upcoming' : 'Franchise',
        score,
      });
    }
  }

  for (const work of catalog.works) {
    if (!visibleIds.has(work.franchiseId)) continue;
    const franchise = index.franchiseById.get(work.franchiseId);
    if (!franchise) continue;
    const text = `${work.title} ${work.titleVariants.join(' ')} ${work.yearStart ?? ''}`;
    const tokensOk = tokens.every((token) => text.toLowerCase().includes(token));
    if (!tokensOk) continue;
    const score = scoreText(`${work.title} ${work.titleVariants.join(' ')}`, 5);
    results.push({
      type: 'work',
      id: work.id,
      title: work.title,
      subtitle: `${work.kind === 'series' ? 'Series' : work.kind === 'film' ? 'Film' : 'Comic'} · ${franchise.name} · ${formatYearRange(work)}`,
      route:
        work.kind === 'series'
          ? `/franchise/${franchise.slug}/series/${work.id}`
          : `/franchise/${franchise.slug}/movie/${work.id}`,
      franchiseId: work.franchiseId,
      badge: work.kind,
      score,
    });
  }

  for (const episode of catalog.episodes) {
    const work = index.workById.get(episode.workId);
    if (!work || !visibleIds.has(work.franchiseId)) continue;
    const franchise = index.franchiseById.get(work.franchiseId);
    if (!franchise) continue;
    const code = formatEpisodeCode(episode.seasonNumber, episode.episodeNumber);
    const text = `${work.title} ${code} ${episode.title ?? ''} ${episode.rawCode}`;
    if (!allTokensMatch(text)) continue;
    const score = scoreText(`${episode.title ?? ''} ${work.title} ${code}`, 0);
    if (score <= 0) continue;
    results.push({
      type: 'episode',
      id: episode.id,
      title: `${work.title} ${code}${episode.title ? ` · ${episode.title}` : ''}`,
      subtitle: `${formatAirDate(episode.airDate)} · ${franchise.name}`,
      route: `/franchise/${franchise.slug}/series/${work.id}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`,
      franchiseId: work.franchiseId,
      badge: 'Episode',
      score: score - 5,
    });
  }

  for (const character of catalog.characters) {
    if (!visibleIds.has(character.franchiseId)) continue;
    const franchise = index.franchiseById.get(character.franchiseId);
    if (!franchise) continue;
    const text = `${character.name} ${character.alias} ${character.description}`;
    if (!allTokensMatch(text)) continue;
    results.push({
      type: 'character',
      id: character.id,
      title: character.name,
      subtitle: `${character.alias} · ${franchise.name}`,
      route: `/franchise/${franchise.slug}/character/${character.id}`,
      franchiseId: character.franchiseId,
      badge: 'Character',
      score: scoreText(`${character.name} ${character.alias}`, 15),
    });
  }

  for (const event of catalog.events) {
    if (!visibleIds.has(event.franchiseId)) continue;
    const franchise = index.franchiseById.get(event.franchiseId);
    if (!franchise) continue;
    const text = `${event.name} ${event.spoilerFreeDescription} crossover`;
    if (!allTokensMatch(text)) continue;
    results.push({
      type: 'event',
      id: event.id,
      title: event.name,
      subtitle: `Crossover event · ${franchise.name}`,
      route: `/franchise/${franchise.slug}/crossovers?event=${event.id}`,
      franchiseId: event.franchiseId,
      badge: 'Crossover',
      score: scoreText(event.name, 12),
    });
  }

  for (const era of catalog.eras) {
    if (!visibleIds.has(era.franchiseId)) continue;
    const franchise = index.franchiseById.get(era.franchiseId);
    if (!franchise) continue;
    if (!allTokensMatch(era.name)) continue;
    results.push({
      type: 'era',
      id: era.id,
      title: era.name,
      subtitle: `Era · ${franchise.name}`,
      route: `/franchise/${franchise.slug}/explorer?mode=complete-multiverse&chart=eragrid&era=${era.id}`,
      franchiseId: era.franchiseId,
      badge: 'Era',
      score: scoreText(era.name, 4),
    });
  }

  for (const order of catalog.orders) {
    if (!visibleIds.has(order.franchiseId)) continue;
    const franchise = index.franchiseById.get(order.franchiseId);
    if (!franchise) continue;
    const text = `${order.name} ${order.description}`;
    if (!allTokensMatch(text)) continue;
    results.push({
      type: 'order',
      id: order.id,
      title: order.name,
      subtitle: `Watch order · ${order.entries.length} entries · ${franchise.name}`,
      route: `/franchise/${franchise.slug}/watch-orders?order=${order.id}`,
      franchiseId: order.franchiseId,
      badge: 'Order',
      score: scoreText(order.name, 8),
    });
  }

  results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const limit = options.limit ?? 80;
  const seen = new Set<string>();
  const deduped: typeof results = [];
  for (const result of results) {
    const key = `${result.type}:${result.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(result);
    if (deduped.length >= limit) break;
  }
  return deduped;
}

export function emptyProfileProgress(): ProfileProgress {
  return {
    watchedEpisodes: {},
    watchedWorks: {},
    watchlist: [],
    watchHistory: [],
    customTimelines: [],
  };
}

export function emptyUserState(now: string): UserState {
  return {
    activeProfileId: 'guest',
    profiles: [
      {
        id: 'guest',
        name: 'Guest',
        createdAt: now,
        color: '#28d58a',
        isGuest: true,
      },
    ],
    progress: {
      guest: emptyProfileProgress(),
    },
    preferences: {
      theme: 'dark',
      hideSpoilers: false,
      viewingLevel: 'beginner',
      reducedMotion: null,
    },
  };
}

export function getUserProgressForWork(workId: string, user: Pick<ProfileProgress, 'watchedEpisodes' | 'watchedWorks'>, index: CatalogIndex) {
  const episodes = index.episodesByWork.get(workId) ?? [];
  const watchedCount = episodes.filter((episode) => Boolean(user.watchedEpisodes[episode.id])).length;
  if (episodes.length > 0) {
    return { watched: watchedCount, total: episodes.length, percent: Math.round((watchedCount / episodes.length) * 100), complete: watchedCount === episodes.length, isEpisodeWork: true };
  }
  const watched = user.watchedWorks[workId] ? 1 : 0;
  return { watched, total: 1, percent: watched ? 100 : 0, complete: Boolean(watched), isEpisodeWork: false };
}

export function getEventByIdOrSlug(events: CrossoverEvent[], id: string): CrossoverEvent | undefined {
  return events.find((event) => event.id === id || event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === id);
}

export function getAllWatchlistDetails(
  progress: ProfileProgress,
  index: CatalogIndex,
): Array<{ entry: ProfileProgress['watchlist'][number]; title: string; subtitle: string; route: string; poster?: string; watched: boolean; episodeId?: string }> {
  const results: Array<{ entry: ProfileProgress['watchlist'][number]; title: string; subtitle: string; route: string; poster?: string; watched: boolean; episodeId?: string }> = [];
  for (const entry of progress.watchlist) {
    if (entry.kind === 'work') {
      const work = index.workById.get(entry.refId);
      if (!work) continue;
      const franchise = index.franchiseById.get(work.franchiseId);
      const workProgress = getUserProgressForWork(work.id, progress, index);
      results.push({
        entry,
        title: work.title,
        subtitle: `${work.kind === 'series' ? 'Series' : work.kind === 'film' ? 'Film' : 'Comic'} · ${franchise?.name ?? ''}`,
        route: work.kind === 'series' ? `/franchise/${franchise?.slug}/series/${work.id}` : `/franchise/${franchise?.slug}/movie/${work.id}`,
        poster: work.poster,
        watched: workProgress.complete,
      });
    } else {
      const episode = index.episodeById.get(entry.refId);
      if (!episode) continue;
      const work = index.workById.get(episode.workId);
      const franchise = work ? index.franchiseById.get(work.franchiseId) : undefined;
      if (!work || !franchise) continue;
      results.push({
        entry,
        title: `${work.title} ${formatEpisodeCode(episode.seasonNumber, episode.episodeNumber)}`,
        subtitle: `${episode.title ?? 'Episode title not in source'} · ${formatAirDate(episode.airDate)}`,
        route: `/franchise/${franchise.slug}/series/${work.id}/season/${episode.seasonNumber}/episode/${episode.episodeNumber}`,
        poster: work.poster,
        watched: Boolean(progress.watchedEpisodes[episode.id]),
        episodeId: episode.id,
      });
    }
  }
  return results;
}

export function makeCustomTimeline(now: string): CustomTimeline {
  return {
    id: `custom-${Math.random().toString(36).slice(2, 10)}`,
    name: 'Untitled timeline',
    description: '',
    franchiseId: '',
    createdAt: now,
    updatedAt: now,
    items: [],
  };
}

export function getHideSpoilersLabel(hideSpoilers: boolean): string {
  return hideSpoilers ? 'Spoilers hidden' : 'Spoilers visible';
}

export function summarizeCatalog(catalog: Catalog): string {
  return `${catalog.franchises.length} franchise(s) · ${catalog.works.length} works · ${catalog.episodes.length} episodes · ${catalog.orders.length} orders`;
}

export function getEpisodePositionSummary(
  episodeId: string,
  index: CatalogIndex,
): { text: string; detail: string; positions: EpisodeOrderPosition[] } {
  const positions = index.universePositionsByEpisode.get(episodeId) ?? [];
  if (positions.length === 0) {
    return {
      text: 'Not placed in an order',
      detail: 'This episode appears in the episodic dataset but not in any order sheet.',
      positions,
    };
  }
  const preferredKeys = ['recommended', 'complete-multiverse', 'episodic', 'release', 'crossover'];
  const chosen = preferredKeys.map((key) => positions.find((position) => position.modeKey === key)).find(Boolean) ?? positions[0];
  const labelMap: Record<string, string> = {
    recommended: 'Watch order',
    'complete-multiverse': 'Multiverse order',
    episodic: 'Episodic',
    release: 'Release',
    crossover: 'Crossover',
  };
  return {
    text: `${labelMap[chosen.modeKey] ?? 'Order'} #${chosen.position}`,
    detail: positions.map((position) => `${position.orderName} #${position.position}`).join(' · '),
    positions,
  };
}
