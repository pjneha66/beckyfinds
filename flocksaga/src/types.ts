export type FranchiseStatus = 'published' | 'draft' | 'unpublished' | 'upcoming';
export type WorkKind = 'series' | 'film' | 'comic';
export type CanonStatus = 'main' | 'alternate' | 'adjacent' | 'disputed' | 'non-canon' | 'unconfirmed';
export type Certainty = 'confirmed' | 'release' | 'editorial' | 'derived' | 'unconfirmed';
export type TimelineModeKey =
  | 'release'
  | 'chronological'
  | 'recommended'
  | 'complete-multiverse'
  | 'main-canon'
  | 'episodic'
  | 'essential'
  | 'crossover'
  | 'character'
  | 'custom'
  | 'alternate'
  | 'era';

export type OrderKind = 'curated' | 'derived' | 'episodic' | 'custom' | 'reference';
export type TimelineLevel = 'beginner' | 'complete' | 'reference';

export interface SourceRef {
  sourceId: string;
  sheet?: string;
  row?: number;
  note?: string;
}

export interface Source {
  id: string;
  franchiseId?: string;
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
  kind: 'spreadsheet' | 'api' | 'editorial' | 'artwork' | 'other';
  licenseNote: string;
  notes?: string;
}

export interface TimelineModeConfig {
  key: TimelineModeKey;
  label: string;
  description: string;
  enabled: boolean;
  level: TimelineLevel;
  orderId?: string;
  sourceSheet?: string;
  note?: string;
}

export interface Franchise {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  accent: string;
  accent2: string;
  tint: string;
  status: FranchiseStatus;
  featured: boolean;
  publishedAt?: string;
  updatedAt: string;
  eraLabel: string;
  universeLabel: string;
  continuityNote: string;
  modes: TimelineModeConfig[];
  sourceIds: string[];
  coverWorkIds: string[];
  createdAt: string;
  chartConfig?: {
    visibleCharts: string[];
    defaultChart: string;
  };
}

export interface Universe {
  id: string;
  franchiseId: string;
  name: string;
  shortName: string;
  kind: 'primary' | 'alternate' | 'adjacent' | 'legacy' | 'unclassified';
  description: string;
  color: string;
  certainty: Certainty;
  evidence: string[];
  sourceRefs: SourceRef[];
  orbit: { x: number; y: number; z: number };
}

export interface Continuity {
  id: string;
  franchiseId: string;
  name: string;
  universeId?: string;
  parentId?: string;
  branchType: 'root' | 'main' | 'alternate' | 'adjacent' | 'legacy' | 'unclassified' | 'spin-off' | 'reboot';
  description: string;
  certainty: Certainty;
  evidence: string[];
  sourceRefs: SourceRef[];
}

export interface Era {
  id: string;
  franchiseId: string;
  name: string;
  order: number;
  description?: string;
  sourceRefs: SourceRef[];
}

export interface Work {
  id: string;
  franchiseId: string;
  universeId: string;
  continuityId?: string;
  kind: WorkKind;
  title: string;
  titleVariants: string[];
  yearStart?: number;
  yearEnd?: number;
  summary?: string;
  poster?: string;
  posterCredit?: string;
  accent?: string;
  canonStatus: CanonStatus;
  certainty: Certainty;
  notes?: string;
  episodeData: 'complete' | 'partial' | 'none';
  isLegacy: boolean;
  sourceRefs: SourceRef[];
  flags: string[];
}

export interface Season {
  id: string;
  workId: string;
  number: number;
  episodeCount: number;
  universeId?: string;
  flags: string[];
  sourceRefs: SourceRef[];
}

export interface Episode {
  id: string;
  workId: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string | null;
  airDate: string | null;
  rawCode: string;
  sheetNumber: number | null;
  sourceRows: number[];
  alternateTitles: string[];
  flags: string[];
}

export interface Character {
  id: string;
  franchiseId: string;
  name: string;
  alias: string;
  description: string;
  workIds: string[];
  certainty: Certainty;
  evidence: string[];
  sourceRefs: SourceRef[];
}

export type EntryKind =
  | 'episode-range'
  | 'single-episode'
  | 'season-range'
  | 'season'
  | 'work'
  | 'comic-issue-range'
  | 'note';

export interface OrderEntry {
  id: string;
  position: number;
  entryKind: EntryKind;
  yearLabel: string;
  yearInherited: boolean;
  yearSourceRow?: number;
  eraId?: string;
  workId?: string;
  workTitleRaw: string;
  productionTypeRaw?: string;
  seasonNumber?: number;
  seasonEndNumber?: number;
  episodeStart?: number;
  episodeEnd?: number;
  episodeId?: string;
  episodeTitleRaw?: string;
  airDateRaw?: string;
  episodeLabelRaw?: string;
  issueStart?: number;
  issueEnd?: number;
  note?: string;
  universeId?: string;
  sourceSheet: string;
  sourceRow: number;
  certainty: Certainty;
  flags: string[];
}

export interface WatchOrder {
  id: string;
  franchiseId: string;
  modeKey: TimelineModeKey | 'episodic';
  name: string;
  description: string;
  orderKind: OrderKind;
  level: TimelineLevel;
  sourceSheet?: string;
  sourceSheetId?: string;
  createdAt: string;
  updatedAt: string;
  certainty: Certainty;
  note?: string;
  entries: OrderEntry[];
}

export interface EventEpisodeRef {
  kind: 'episode' | 'work';
  workId: string;
  seasonNumber?: number;
  episodeNumber?: number;
  label: string;
  certainty: 'explicit' | 'derived';
  optional?: boolean;
  sourceRefs: SourceRef[];
}

export interface CrossoverEvent {
  id: string;
  franchiseId: string;
  name: string;
  order: number;
  spoilerFreeDescription: string;
  prerequisites: string[];
  certainty: Certainty;
  evidence: SourceRef[];
  items: EventEpisodeRef[];
  eraLabel?: string;
  note?: string;
}

export interface Relationship {
  id: string;
  franchiseId: string;
  fromUniverseId: string;
  toUniverseId: string;
  type: 'bridge' | 'split' | 'alternate' | 'legacy' | 'disputed' | 'crossover';
  label: string;
  description: string;
  certainty: Certainty;
  sourceRefs: SourceRef[];
}

export interface Fracture {
  id: string;
  franchiseId: string;
  title: string;
  type: 'split' | 'bridge' | 'crossover-nexus' | 'alternate-branch';
  fromUniverseId?: string;
  toUniverseId?: string;
  eraLabel: string;
  description: string;
  certainty: Certainty;
  sourceRefs: SourceRef[];
}

export type AnomalySeverity = 'error' | 'warning' | 'info';
export type AnomalyStatus = 'open' | 'resolved' | 'ignored';

export interface AuditAnomaly {
  id: string;
  franchiseId: string;
  severity: AnomalySeverity;
  code: string;
  message: string;
  detail?: string;
  sourceSheet?: string;
  sourceRow?: number;
  entryId?: string;
  workId?: string;
  episodeId?: string;
  status: AnomalyStatus;
  resolutionNote?: string;
}

export interface AuditSummary {
  generatedAt: string;
  sourceUrl: string;
  sheets: Array<{
    name: string;
    dataRows: number;
    populatedRows: number;
    columns: string[];
    notes: string[];
  }>;
  counts: {
    multiverseRows: number;
    watchOrderRows: number;
    episodicRows: number;
    canonicalEpisodes: number;
    duplicateEpisodeRows: number;
    works: number;
    seasons: number;
    yearsInferred: number;
    missingAirDates: number;
    missingEpisodeNames: number;
    malformedEpisodeCodes: number;
    anomaliesOpen: number;
    anomaliesTotal: number;
    anomaliesBySeverity: {
      error: number;
      warning: number;
      info: number;
    };
  };
  coverageNotes: string[];
}

export interface ImportRecord {
  id: string;
  at: string;
  sourceName: string;
  sourceUrl?: string;
  kind: 'order' | 'episodic';
  franchiseId: string;
  orderId?: string;
  rowCount: number;
  hash: string;
  summary: string;
}

export interface Revision {
  id: string;
  at: string;
  message: string;
  stats: string;
  snapshot: Omit<Catalog, 'revisions'>;
}

export interface Catalog {
  schemaVersion: number;
  generatedAt: string;
  appName: string;
  tagline: string;
  franchises: Franchise[];
  universes: Universe[];
  continuities: Continuity[];
  eras: Era[];
  works: Work[];
  seasons: Season[];
  episodes: Episode[];
  characters: Character[];
  events: CrossoverEvent[];
  relationships: Relationship[];
  fractures: Fracture[];
  orders: WatchOrder[];
  sources: Source[];
  anomalies: AuditAnomaly[];
  audit: AuditSummary;
  importHistory: ImportRecord[];
  revisions: Revision[];
}

export interface Profile {
  id: string;
  name: string;
  createdAt: string;
  color: string;
  isGuest: boolean;
}

export interface WatchEvent {
  id: string;
  at: string;
  itemType: 'episode' | 'work';
  itemId: string;
  title: string;
  worked: boolean;
}

export interface CustomTimeline {
  id: string;
  name: string;
  description: string;
  franchiseId: string;
  createdAt: string;
  updatedAt: string;
  items: CustomTimelineItem[];
}

export type CustomTimelineItem =
  | { id: string; kind: 'episode'; workId: string; seasonNumber: number; episodeNumber: number }
  | { id: string; kind: 'work'; workId: string; seasonNumber?: number; seasonEndNumber?: number };

export type CustomTimelineItemDraft =
  | Omit<Extract<CustomTimelineItem, { kind: 'episode' }>, 'id'>
  | Omit<Extract<CustomTimelineItem, { kind: 'work' }>, 'id'>;

export interface Preferences {
  theme: 'dark' | 'light';
  hideSpoilers: boolean;
  viewingLevel: 'beginner' | 'complete';
  reducedMotion: boolean | null;
}

export interface ProfileProgress {
  watchedEpisodes: Record<string, string>;
  watchedWorks: Record<string, string>;
  watchlist: Array<{ id: string; kind: 'work' | 'episode'; refId: string; addedAt: string }>;
  watchHistory: WatchEvent[];
  customTimelines: CustomTimeline[];
}

export interface UserState {
  activeProfileId: string;
  profiles: Profile[];
  progress: Record<string, ProfileProgress>;
  preferences: Preferences;
}

export interface AppState {
  published: Catalog;
  draft: Catalog;
  user: UserState;
  ready: boolean;
}
