import type {
  Catalog,
  Episode,
  OrderEntry,
  Season,
  TimelineLevel,
  TimelineModeConfig,
  TimelineModeKey,
  WatchOrder,
  Work,
} from '../types';
import type { RawEpisodeRow, RawOrderRow } from './importPipeline';
import { normalizeAirDate, parseEpisodeCode, parseEpisodeRangeLabel, parseIssueRangeLabel } from './importPipeline';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

function uniqueId(base: string, existing: Set<string>): string {
  let id = base;
  let n = 2;
  while (existing.has(id)) {
    id = `${base}-${n}`;
    n += 1;
  }
  return id;
}

function norm(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

function ensureImportSource(catalog: Catalog, franchiseId: string | undefined, now: string): string {
  const id = 'src-admin-import';
  if (!catalog.sources.some((source) => source.id === id)) {
    catalog.sources.push({
      id,
      franchiseId,
      title: 'Administrator data imports',
      publisher: 'FlockSaga Admin Dashboard',
      url: '',
      accessedAt: now.slice(0, 10),
      kind: 'other',
      licenseNote: 'Rows imported through the Admin Dashboard. Attribution details are recorded on each import record and source column.',
      notes: 'Local administrator import source. Each imported order keeps its source sheet name and row reference.',
    });
  }
  return id;
}

interface ImportUniverseContext {
  universeId: string;
  sourceId: string;
}

function ensureUniverse(catalog: Catalog, franchiseId: string, now: string): ImportUniverseContext {
  const sourceId = ensureImportSource(catalog, franchiseId, now);
  const existing = catalog.universes.find((universe) => universe.franchiseId === franchiseId && universe.kind === 'primary') ?? catalog.universes.find((universe) => universe.franchiseId === franchiseId);
  if (existing) return { universeId: existing.id, sourceId };
  const franchise = catalog.franchises.find((item) => item.id === franchiseId);
  const id = uniqueId(`universe-${slugify(franchiseId)}-primary`, new Set(catalog.universes.map((universe) => universe.id)));
  catalog.universes.push({
    id,
    franchiseId,
    name: `${franchise?.shortName ?? franchise?.name ?? 'Franchise'} Primary Continuity`,
    shortName: 'Primary',
    kind: 'primary',
    description: 'Default primary continuity created to hold imported works. Administrators can rename or replace it in the Lore tab.',
    color: franchise?.accent ?? '#28d58a',
    certainty: 'editorial',
    evidence: ['Created by the import pipeline because the franchise had no universe yet.'],
    sourceRefs: [{ sourceId }],
    orbit: { x: 0, y: 0, z: 0 },
  });
  return { universeId: id, sourceId };
}

function ensureEra(catalog: Catalog, franchiseId: string, label: string, sourceId: string): string {
  const clean = label.trim() || 'Era not stated';
  const existing = catalog.eras.find((era) => era.franchiseId === franchiseId && norm(era.name) === norm(clean));
  if (existing) return existing.id;
  const id = uniqueId(`era-${slugify(franchiseId)}-${slugify(clean)}`, new Set(catalog.eras.map((era) => era.id)));
  const maxOrder = catalog.eras.filter((era) => era.franchiseId === franchiseId).reduce((max, era) => Math.max(max, era.order), -1);
  catalog.eras.push({
    id,
    franchiseId,
    name: clean,
    order: maxOrder + 1,
    description: 'Imported from an administrator data source. Era bands are preserved as written.',
    sourceRefs: [{ sourceId }],
  });
  return id;
}

function findWork(catalog: Catalog, franchiseId: string, rawTitle: string): Work | undefined {
  const target = norm(rawTitle);
  return catalog.works.find(
    (work) =>
      work.franchiseId === franchiseId &&
      (norm(work.title) === target || work.titleVariants.some((variant) => norm(variant) === target)),
  );
}

function findSeriesBase(catalog: Catalog, franchiseId: string, seriesPart: string): Work | undefined {
  const target = norm(seriesPart);
  return catalog.works.find(
    (work) => work.franchiseId === franchiseId && (norm(work.title) === target || work.titleVariants.some((variant) => norm(variant) === target)),
  );
}

function createWork(
  catalog: Catalog,
  params: {
    franchiseId: string;
    title: string;
    kind: Work['kind'];
    universeId: string;
    sourceId: string;
    sheetName: string;
    row: number;
    now: string;
    existingIds: Set<string>;
  },
): Work {
  const franchise = catalog.franchises.find((item) => item.id === params.franchiseId);
  const id = uniqueId(slugify(params.title), params.existingIds);
  params.existingIds.add(id);
  const work: Work = {
    id,
    franchiseId: params.franchiseId,
    universeId: params.universeId,
    kind: params.kind,
    title: params.title,
    titleVariants: [],
    summary: '',
    accent: franchise?.accent,
    canonStatus: 'main',
    certainty: 'editorial',
    notes: undefined,
    episodeData: 'none',
    isLegacy: false,
    sourceRefs: [{ sourceId: params.sourceId, sheet: params.sheetName, row: params.row }],
    flags: [],
  };
  catalog.works.push(work);
  return work;
}

function upsertMode(franchise: Catalog['franchises'][number], params: { key: TimelineModeKey; label: string; description: string; level: TimelineLevel; orderId: string; sourceSheet?: string; orderKind: string }): void {
  const existing = franchise.modes.find((mode) => mode.key === params.key);
  const config: TimelineModeConfig = {
    key: params.key,
    label: params.label,
    description: params.description,
    enabled: true,
    level: params.level,
    orderId: params.orderId,
    sourceSheet: params.sourceSheet,
    note: params.orderKind === 'derived' || params.orderKind === 'episodic' ? 'Imported as an episode-level order. Derived status is recorded on the order.' : undefined,
  };
  if (existing) Object.assign(existing, config);
  else franchise.modes.push(config);
}

export interface GenericOrderImportParams {
  catalog: Catalog;
  franchiseId: string;
  rows: RawOrderRow[];
  sheetName: string;
  sourceName: string;
  orderName: string;
  modeKey: TimelineModeKey;
  level: TimelineLevel;
  now: string;
}

export interface GenericImportResult {
  order: WatchOrder;
  newWorks: number;
  newEras: number;
  skippedRows: number;
  warnings: string[];
}

export function importOrderRows(params: GenericOrderImportParams): GenericImportResult {
  const { catalog: next, franchiseId, rows, sheetName, sourceName, modeKey, now } = params;
  const franchise = next.franchises.find((item) => item.id === franchiseId);
  if (!franchise) throw new Error('Franchise not found');
  const { universeId, sourceId } = ensureUniverse(next, franchiseId, now);
  const existingWorkIds = new Set(next.works.map((work) => work.id));
  const existingWorkCount = next.works.length;
  const existingEraCount = next.eras.length;
  const warnings: string[] = [];
  let skippedRows = 0;
  let currentYear = '';
  let currentYearRow = 0;
  const entries: OrderEntry[] = [];
  const orderId = uniqueId(`order-${slugify(franchiseId)}-${slugify(modeKey)}-${Date.now().toString(36)}`, new Set(next.orders.map((order) => order.id)));
  const sourceIdRef = sourceId;

  rows.forEach((row, index) => {
    if (row.yearRaw) {
      currentYear = row.yearRaw;
      currentYearRow = row.sourceRow;
    }
    const rawTitle = row.titleRaw.replace(/\s+/g, ' ').trim();
    if (!rawTitle) {
      skippedRows += 1;
      warnings.push(`Row ${row.sourceRow}: missing title — skipped.`);
      return;
    }
    const yearLabel = currentYear || 'Era not stated';
    const yearInherited = !row.yearRaw;
    const eraId = ensureEra(next, franchiseId, yearLabel, sourceIdRef);
    const flags: string[] = [];
    if (!yearInherited && !currentYearRow) currentYearRow = row.sourceRow;
    if (!currentYearRow) currentYearRow = row.sourceRow;

    const base = {
      id: `entry-${orderId}-${String(index + 1).padStart(3, '0')}`,
      position: entries.length + 1,
      yearLabel,
      yearInherited,
      yearSourceRow: currentYearRow,
      eraId,
      workTitleRaw: rawTitle,
      productionTypeRaw: row.typeRaw || undefined,
      note: row.notesRaw || undefined,
      sourceSheet: sheetName,
      sourceRow: row.sourceRow,
      certainty: 'editorial' as const,
      flags,
    };

    if (!row.yearRaw && !currentYear) {
      warnings.push(`Row ${row.sourceRow}: no year and no preceding populated year to inherit.`);
    }

    // Comic rows: exact work match or create a comic work.
    if (/comic/i.test(row.typeRaw) || /comic book/i.test(rawTitle)) {
      let work = findWork(next, franchiseId, rawTitle);
      if (!work) {
        work = createWork(next, { franchiseId, title: rawTitle, kind: 'comic', universeId, sourceId, sheetName, row: row.sourceRow, now, existingIds: existingWorkIds });
      } else if (!work.titleVariants.includes(rawTitle) && work.title !== rawTitle) {
        work.titleVariants.push(rawTitle);
      }
      const issue = row.episodeLabelRaw ? parseIssueRangeLabel(row.episodeLabelRaw) : null;
      if (row.episodeLabelRaw && !issue) flags.push('UNPARSED_ISSUE_RANGE');
      entries.push({
        ...base,
        workId: work.id,
        entryKind: issue ? 'comic-issue-range' : 'work',
        episodeLabelRaw: row.episodeLabelRaw || undefined,
        issueStart: issue?.start,
        issueEnd: issue?.end,
      });
      return;
    }

    // Season-title forms: "Series Season 3", "Series (Season 1 - 4)", "Series (Season 2)".
    let seasonNumber: number | undefined;
    let seasonEndNumber: number | undefined;
    let seriesPart: string | null = null;
    let trailing = '';
    const parenRange = rawTitle.match(/^(.+?)\s*\(Season\s+(\d+)\s*[-–—]\s*(Ongoing|\d+)\s*\)\s*$/i);
    const parenSingle = rawTitle.match(/^(.+?)\s*\(Season\s+(\d+)\s*\)\s*$/i);
    const seasonTitle = rawTitle.match(/^(.*?)\s+Season\s+(\d+)(?:\.(\d+))?\b(.*)$/i);
    if (parenRange) {
      seriesPart = parenRange[1].trim();
      seasonNumber = Number(parenRange[2]);
      seasonEndNumber = /^\d+$/.test(parenRange[3]) ? Number(parenRange[3]) : undefined;
    } else if (parenSingle) {
      seriesPart = parenSingle[1].trim();
      seasonNumber = Number(parenSingle[2]);
    } else if (seasonTitle) {
      seriesPart = seasonTitle[1].trim();
      seasonNumber = Number(seasonTitle[2]);
      trailing = seasonTitle[4] ?? '';
    }

    let work: Work | undefined;
    let entryKind: OrderEntry['entryKind'] = 'work';
    let episodeStart: number | undefined;
    let episodeEnd: number | undefined;

    if (seriesPart && seasonNumber !== undefined) {
      work = findSeriesBase(next, franchiseId, seriesPart);
      if (!work) {
        work = createWork(next, {
          franchiseId,
          title: seriesPart,
          kind: /film/i.test(row.typeRaw) ? 'film' : 'series',
          universeId,
          sourceId,
          sheetName,
          row: row.sourceRow,
          now,
          existingIds: existingWorkIds,
        });
      }
      if (work.title !== rawTitle && !work.titleVariants.includes(rawTitle)) work.titleVariants.push(rawTitle);
      if (row.episodeLabelRaw) {
        const range = parseEpisodeRangeLabel(row.episodeLabelRaw);
        if (range) {
          episodeStart = range.start ?? undefined;
          episodeEnd = range.end ?? range.start ?? undefined;
        } else flags.push('UNPARSED_EPISODE_RANGE');
      }
      if (episodeStart !== undefined) entryKind = episodeStart === episodeEnd ? 'single-episode' : 'episode-range';
      else if (seasonEndNumber !== undefined) entryKind = 'season-range';
      else entryKind = 'season';
      void trailing;
    } else {
      work = findWork(next, franchiseId, rawTitle);
      if (!work) {
        work = createWork(next, {
          franchiseId,
          title: rawTitle,
          kind: /comic/i.test(row.typeRaw) ? 'comic' : /film/i.test(row.typeRaw) ? 'film' : 'series',
          universeId,
          sourceId,
          sheetName,
          row: row.sourceRow,
          now,
          existingIds: existingWorkIds,
        });
      } else if (work.title !== rawTitle && !work.titleVariants.includes(rawTitle)) {
        work.titleVariants.push(rawTitle);
      }
      entryKind = 'work';
    }

    work.sourceRefs.push({ sourceId, sheet: sheetName, row: row.sourceRow });
    entries.push({
      ...base,
      workId: work.id,
      entryKind,
      seasonNumber,
      seasonEndNumber,
      episodeStart,
      episodeEnd,
      episodeLabelRaw: row.episodeLabelRaw || undefined,
    });
  });

  const order: WatchOrder = {
    id: orderId,
    franchiseId,
    modeKey,
    name: params.orderName.trim() || `${sourceName} · ${sheetName}`,
    description: `Imported from ${sourceName} (${sheetName}) with administrator column mapping. ${entries.length} entries; ${skippedRows} row(s) skipped.`,
    orderKind: 'curated',
    level: params.level,
    sourceSheet: sheetName,
    createdAt: now,
    updatedAt: now,
    certainty: 'editorial',
    note: 'Imported via Admin Dashboard. Column mapping, validation preview and duplicate-import checks were applied at import time.',
    entries,
  };
  next.orders.push(order);
  upsertMode(franchise, {
    key: modeKey,
    label: params.orderName.trim() || `${sourceName} order`,
    description: order.description,
    level: params.level,
    orderId: order.id,
    sourceSheet: sheetName,
    orderKind: order.orderKind,
  });
  next.importHistory.unshift({
    id: `imp-${Date.now().toString(36)}`,
    at: now,
    sourceName,
    kind: 'order',
    franchiseId,
    orderId: order.id,
    rowCount: entries.length,
    hash: '',
    summary: `Order import: ${entries.length} entries, ${next.works.length - existingWorkCount} new works, ${next.eras.length - existingEraCount} new eras, ${skippedRows} skipped`,
  });
  franchise.updatedAt = now;
  return { order, newWorks: next.works.length - existingWorkCount, newEras: next.eras.length - existingEraCount, skippedRows, warnings };
}

export interface GenericEpisodicImportParams {
  catalog: Catalog;
  franchiseId: string;
  rows: RawEpisodeRow[];
  sheetName: string;
  sourceName: string;
  orderName: string;
  modeKey: TimelineModeKey;
  level: TimelineLevel;
  now: string;
}

export function importEpisodicRows(params: GenericEpisodicImportParams): GenericImportResult {
  const { catalog: next, franchiseId, rows, sheetName, sourceName, modeKey, now } = params;
  const franchise = next.franchises.find((item) => item.id === franchiseId);
  if (!franchise) throw new Error('Franchise not found');
  const { universeId, sourceId } = ensureUniverse(next, franchiseId, now);
  const existingWorkIds = new Set(next.works.map((work) => work.id));
  const existingWorkCount = next.works.length;
  const existingEraCount = next.eras.length;
  const existingEpisodeIds = new Set(next.episodes.map((episode) => episode.id));
  const warnings: string[] = [];
  let skippedRows = 0;
  let newEpisodes = 0;
  let reusedEpisodes = 0;
  const orderId = uniqueId(`order-${slugify(franchiseId)}-${slugify(modeKey)}-${Date.now().toString(36)}`, new Set(next.orders.map((order) => order.id)));
  const entries: OrderEntry[] = [];

  const findOrCreateSeries = (seriesName: string, sourceRow: number): Work => {
    const existing = next.works.find((work) => work.franchiseId === franchiseId && work.kind === 'series' && (norm(work.title) === norm(seriesName) || work.titleVariants.some((variant) => norm(variant) === norm(seriesName))));
    if (existing) {
      if (existing.title !== seriesName && !existing.titleVariants.includes(seriesName)) existing.titleVariants.push(seriesName);
      return existing;
    }
    return createWork(next, { franchiseId, title: seriesName, kind: 'series', universeId, sourceId, sheetName, row: sourceRow, now, existingIds: existingWorkIds });
  };

  rows.forEach((row, index) => {
    const seriesName = row.series.trim();
    if (!seriesName) {
      skippedRows += 1;
      warnings.push(`Row ${row.sourceRow}: missing series name — skipped.`);
      return;
    }
    const parse = parseEpisodeCode(row.codeRaw);
    if (parse.seasonNumber === null || parse.episodeNumber === null) {
      skippedRows += 1;
      warnings.push(`Row ${row.sourceRow}: unparseable episode code "${row.codeRaw}" — skipped.`);
      return;
    }
    const work = findOrCreateSeries(seriesName, row.sourceRow);
    const seasonNumber = parse.seasonNumber;
    const episodeNumber = parse.episodeNumber;
    const episodeId = `${work.id}-s${String(seasonNumber).padStart(2, '0')}e${String(episodeNumber).padStart(2, '0')}`;
    const flags: string[] = [];
    if (!row.nameRaw) flags.push('MISSING_EPISODE_TITLE');
    if (!row.airDate) flags.push('MISSING_AIR_DATE');
    if (row.airDateFlag) flags.push(row.airDateFlag);
    if (parse.malformed) flags.push('MALFORMED_EPISODE_CODE');
    const existing = next.episodes.find((episode) => episode.id === episodeId);
    if (existing) {
      reusedEpisodes += 1;
      if (!existing.sourceRows.includes(row.sourceRow)) existing.sourceRows.push(row.sourceRow);
      if (row.nameRaw && existing.title && row.nameRaw !== existing.title && !existing.alternateTitles.includes(row.nameRaw)) existing.alternateTitles.push(row.nameRaw);
    } else {
      const episode: Episode = {
        id: episodeId,
        workId: work.id,
        seasonNumber,
        episodeNumber,
        title: row.nameRaw || null,
        airDate: row.airDate,
        rawCode: row.codeRaw,
        sheetNumber: row.number,
        sourceRows: [row.sourceRow],
        alternateTitles: [],
        flags,
      };
      next.episodes.push(episode);
      existingEpisodeIds.add(episodeId);
      newEpisodes += 1;
      if (work.episodeData === 'none') work.episodeData = flags.length > 0 ? 'partial' : 'complete';
      else if (flags.length > 0) work.episodeData = 'partial';
      work.sourceRefs.push({ sourceId, sheet: sheetName, row: row.sourceRow });
      // Create/update season record
      const seasonId = `${work.id}-s${String(seasonNumber).padStart(2, '0')}`;
      let season = next.seasons.find((item) => item.id === seasonId);
      if (!season) {
        season = {
          id: seasonId,
          workId: work.id,
          number: seasonNumber,
          episodeCount: 0,
          flags: [],
          sourceRefs: [{ sourceId, sheet: sheetName, row: row.sourceRow }],
        };
        next.seasons.push(season);
      }
    }
    // Refresh season counts from canonical episodes.
    const seasonId = `${work.id}-s${String(seasonNumber).padStart(2, '0')}`;
    const season = next.seasons.find((item) => item.id === seasonId);
    if (season) season.episodeCount = next.episodes.filter((episode) => episode.workId === work.id && episode.seasonNumber === seasonNumber).length;

    entries.push({
      id: `entry-${orderId}-${String(index + 1).padStart(3, '0')}`,
      position: entries.length + 1,
      entryKind: 'single-episode',
      yearLabel: row.airDate ? row.airDate.slice(0, 4) : 'Year not stated',
      yearInherited: false,
      workId: work.id,
      workTitleRaw: seriesName,
      productionTypeRaw: 'Series',
      seasonNumber,
      episodeStart: episodeNumber,
      episodeEnd: episodeNumber,
      episodeId,
      episodeTitleRaw: row.nameRaw || undefined,
      airDateRaw: row.airDate ?? row.airDateRaw ?? undefined,
      episodeLabelRaw: row.codeRaw,
      note: row.sourceRaw ? `Source column: ${row.sourceRaw}` : undefined,
      sourceSheet: sheetName,
      sourceRow: row.sourceRow,
      certainty: 'release',
      flags,
    });
  });

  // Remove empty seasons (created only when episodes exist; safety pass).
  next.seasons = next.seasons.filter((season) => next.episodes.some((episode) => episode.workId === season.workId && episode.seasonNumber === season.number));

  const order: WatchOrder = {
    id: orderId,
    franchiseId,
    modeKey,
    name: params.orderName.trim() || `${sourceName} episodic order`,
    description: `Imported episode-level data from ${sourceName} (${sheetName}) with administrator column mapping. ${entries.length} order entries, ${newEpisodes} new canonical episodes, ${reusedEpisodes} existing episodes reused, ${skippedRows} skipped.`,
    orderKind: 'episodic',
    level: params.level,
    sourceSheet: sheetName,
    createdAt: now,
    updatedAt: now,
    certainty: 'release',
    note: 'Original row order is preserved. Duplicate episodes are linked to the existing canonical record instead of creating duplicates.',
    entries,
  };
  next.orders.push(order);
  upsertMode(franchise, {
    key: modeKey,
    label: params.orderName.trim() || `${sourceName} episodic order`,
    description: order.description,
    level: params.level,
    orderId: order.id,
    sourceSheet: sheetName,
    orderKind: order.orderKind,
  });
  next.importHistory.unshift({
    id: `imp-${Date.now().toString(36)}`,
    at: now,
    sourceName,
    kind: 'episodic',
    franchiseId,
    orderId: order.id,
    rowCount: entries.length,
    hash: '',
    summary: `Episodic import: ${entries.length} entries, ${newEpisodes} new episodes (${reusedEpisodes} reused), ${next.works.length - existingWorkCount} new works, ${skippedRows} skipped`,
  });
  franchise.updatedAt = now;
  return { order, newWorks: next.works.length - existingWorkCount, newEras: next.eras.length - existingEraCount, skippedRows, warnings };
}

void normalizeAirDate;
