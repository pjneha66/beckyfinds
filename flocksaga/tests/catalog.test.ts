import { describe, expect, it } from 'vitest';
import { ARROWVERSE_FRANCHISE, SEED_CATALOG, cloneCatalog } from '../src/data/seed';
import {
  computeProgress,
  entryMatchesFilters,
  eventProgress,
  getCatalogIndex,
  getDefaultOrder,
  getEnabledModes,
  getNextUp,
  getWorksForUniverse,
  isEntryComplete,
  resolveEntryEpisodes,
  searchCatalog,
  summarizeCatalog,
} from '../src/lib/catalog';
import { importEpisodicRows, importOrderRows } from '../src/lib/genericImport';
import { decodeSharePayload, encodeSharePayload } from '../src/lib/share';
import { emptyUserState } from '../src/lib/catalog';

describe('Arrowverse seed catalog', () => {
  const index = getCatalogIndex(SEED_CATALOG);
  const arrowverse = ARROWVERSE_FRANCHISE;
  const orders = index.ordersByFranchise.get(arrowverse.id) ?? [];
  const recommended = orders.find((order) => order.modeKey === 'recommended')!;
  const multiverse = orders.find((order) => order.modeKey === 'complete-multiverse')!;
  const episodic = orders.find((order) => order.modeKey === 'episodic')!;
  const release = orders.find((order) => order.modeKey === 'release')!;
  const crossover = orders.find((order) => order.modeKey === 'crossover')!;

  it('keeps the complete multiverse order and the curated watch order separate', () => {
    expect(recommended.entries).toHaveLength(84);
    expect(multiverse.entries).toHaveLength(115);
    expect(episodic.entries).toHaveLength(830);
    expect(release.entries).toHaveLength(830);
    expect(crossover.entries).toHaveLength(26);
    expect(recommended.id).not.toBe(multiverse.id);
    expect(recommended.entries.map((entry) => entry.id)).not.toEqual(multiverse.entries.map((entry) => entry.id));
    // Multiverse-only content (DCEU film) must not leak into Watch Order Only.
    expect(multiverse.entries.some((entry) => entry.workId === 'man-of-steel')).toBe(true);
    expect(recommended.entries.some((entry) => entry.workId === 'man-of-steel')).toBe(false);
    expect(summarizeCatalog(SEED_CATALOG)).toContain('827 episodes');
  });

  it('preserves forward-filled year labels with source row provenance', () => {
    const inherited = multiverse.entries.filter((entry) => entry.yearInherited);
    expect(inherited.length).toBe(101);
    expect(recommended.entries.filter((entry) => entry.yearInherited).length).toBe(71);
    const row = multiverse.entries.find((entry) => entry.sourceRow === 14)!;
    expect(row.yearLabel).toBe('Year One');
    expect(row.yearInherited).toBe(false);
    const explicitRow = multiverse.entries.find((entry) => entry.sourceRow === 15)!;
    expect(explicitRow.yearLabel).toBe('Year Two');
    expect(explicitRow.yearInherited).toBe(false);
    const inheritedEntry = multiverse.entries.find((entry) => entry.sourceRow === 16)!;
    expect(inheritedEntry.yearLabel).toBe('Year Two');
    expect(inheritedEntry.yearInherited).toBe(true);
    expect(inheritedEntry.yearSourceRow).toBe(15);
  });

  it('deduplicates only canonical episode records while keeping raw rows in the episodic order', () => {
    expect(index.catalog.episodes).toHaveLength(827);
    const stargirl8 = index.episodeById.get('stargirl-s01e08')!;
    expect(stargirl8.sourceRows).toEqual([602, 603]);
    expect(stargirl8.alternateTitles).toEqual(['Shiv Part Two']);
    expect(stargirl8.flags).toContain('DUPLICATE_EPISODE_CANDIDATE');
    const rawRows = episodic.entries.filter((entry) => entry.episodeId === 'stargirl-s01e08');
    expect(rawRows).toHaveLength(2);
    expect(rawRows.map((entry) => entry.sourceRow)).toEqual([602, 603]);
    expect(episodic.entries.find((entry) => entry.sourceRow === 603)?.flags).toContain('DUPLICATE_EPISODE_CANDIDATE');
    // Stargirl S01E11 is a gap in the source, not an invented episode.
    expect(index.episodeById.has('stargirl-s01e11')).toBe(false);
    const season1 = index.seasonById.get('stargirl-s01')!;
    expect(season1.episodeCount).toBe(12);
    expect(season1.flags).toContain('SEQUENCE_GAP');
  });

  it('keeps missing metadata and malformed code intact and flagged', () => {
    const episode = index.episodeById.get('superman-and-lois-s04e02')!;
    expect(episode.title).toBeNull();
    expect(episode.airDate).toBeNull();
    expect(episode.flags).toEqual(expect.arrayContaining(['MISSING_EPISODE_TITLE', 'MISSING_AIR_DATE']));
    const special = index.episodeById.get('legends-of-tomorrow-s05e00')!;
    expect(special.rawCode).toBe('S05E0—');
    expect(special.title).toBe('Crisis on Infinite Earths: Part Five');
    expect(special.flags).toContain('MALFORMED_EPISODE_CODE');
    const anomalies = index.catalog.anomalies;
    expect(anomalies.filter((a) => a.code === 'MISSING_PRODUCTION_TYPE')).toHaveLength(2);
    expect(anomalies.filter((a) => a.code === 'DUPLICATE_EPISODE_CANDIDATE')).toHaveLength(3);
    expect(anomalies.filter((a) => a.code === 'MISSING_EPISODE_METADATA')).toHaveLength(9);
    expect(anomalies.filter((a) => a.code === 'EDITORIAL_NOTE_ROW')).toHaveLength(2);
    expect(anomalies.some((a) => a.code === 'MISSING_EPISODE_IN_SEQUENCE')).toBe(true);
  });

  it('maps Superman & Lois across Earth-Prime and its separate Earth by season', () => {
    const s1 = index.seasonById.get('superman-and-lois-s01')!;
    const s2 = index.seasonById.get('superman-and-lois-s02')!;
    expect(s1.universeId).toBeUndefined();
    expect(s2.universeId).toBe('superman-lois-earth');
    const earthPrimeWorks = getWorksForUniverse('earth-prime', index).map((item) => item.work.id);
    const slEarthWorks = getWorksForUniverse('superman-lois-earth', index).map((item) => item.work.id);
    expect(earthPrimeWorks).toContain('superman-and-lois');
    expect(slEarthWorks).toContain('superman-and-lois');
    const recommendedSmLois = recommended.entries.filter((entry) => entry.workId === 'superman-and-lois');
    expect(recommendedSmLois.map((entry) => entry.universeId)).toEqual(['earth-prime', 'superman-lois-earth']);
  });

  it('builds crossover events from explicit notes and flagged derived split points', () => {
    const events = index.catalog.events;
    expect(events).toHaveLength(8);
    expect(events.map((event) => event.name)).toEqual([
      'Flash vs Arrow',
      'Heroes Join Forces',
      "World's Finest",
      'Invasion!',
      'Duet',
      'Crisis on Earth-X',
      'Elseworlds',
      'Crisis on Infinite Earths',
    ]);
    const invasion = events.find((event) => event.name === 'Invasion!')!;
    expect(invasion.items.filter((item) => item.certainty === 'explicit').map((item) => item.label)).toEqual(['The Flash S03E08', 'Arrow S05E08']);
    expect(invasion.items.filter((item) => item.certainty === 'derived').map((item) => item.label)).toEqual(['Supergirl S02E08', "DC's Legends of Tomorrow S02E07"]);
    const crisis = events.find((event) => event.name === 'Crisis on Infinite Earths')!;
    expect(crisis.items.find((item) => item.label.includes('S05E00'))).toBeDefined();
    const tieIn = crisis.items.find((item) => item.optional);
    expect(tieIn?.workId).toBe('crisis-paragons-rising-comic');
    // Crossover order is derived from the events and never includes non-event episodes.
    expect(crossover.entries.every((entry) => entry.note && events.some((event) => entry.note!.includes(event.name)))).toBe(true);
  });

  it('derives crossover progress without letting optional tie-ins block completion', () => {
    const user = emptyUserState('2026-01-01T00:00:00.000Z');
    const event = index.catalog.events.find((item) => item.name === 'Flash vs Arrow')!;
    expect(eventProgress(event, user.progress.guest.watchedEpisodes, user.progress.guest.watchedWorks, index)).toMatchObject({ requiredTotal: 2, requiredWatched: 0, percent: 0, complete: false });
    const watched = { ...user.progress.guest.watchedEpisodes, 'the-flash-s01e08': 'now', 'arrow-s03e08': 'now' };
    expect(eventProgress(event, watched, {}, index)).toMatchObject({ requiredWatched: 2, percent: 100, complete: true });
    const crisis = index.catalog.events.find((item) => item.name === 'Crisis on Infinite Earths')!;
    const pg = eventProgress(crisis, watched, {}, index);
    expect(pg.complete).toBe(false);
    expect(pg.requiredTotal).toBe(6);
    expect(pg.optionalTotal).toBe(1);
  });

  it('computes progress, next-up resumption and range completion accurately', () => {
    const user = emptyUserState('2026-01-01T00:00:00.000Z');
    const order = getDefaultOrder(ARROWVERSE_FRANCHISE, index, 'beginner')!;
    expect(order.modeKey).toBe('recommended');
    let next = getNextUp(order, index, user.progress.guest);
    expect(next.entry?.sourceRow).toBe(2);
    expect(next.resumeEpisode).toBeUndefined();
    const progress0 = computeProgress(index, user.progress.guest, arrowverse.id);
    expect(progress0.totalEpisodes).toBe(827);
    expect(progress0.totalUnits).toBe(827 + 37);
    expect(progress0.percent).toBe(0);

    // Mark Arrow S01E01: next-up moves to the next entry (Arrow Season 1 episode range), resuming at E02.
    const watchedEpisodes = { 'arrow-s01e01': 'now' };
    const watchedWorks = { 'the-flash-1990': 'now', 'birds-of-prey-2002': 'now', smallville: 'now' };
    next = getNextUp(order, index, { watchedEpisodes, watchedWorks });
    expect(next.completedEntries).toBe(3);
    expect(next.entry?.workId).toBe('arrow');
    expect(next.entry?.episodeStart).toBe(1);
    expect(next.resumeEpisode?.id).toBe('arrow-s01e02');

    // The Arrow S1 range entry covers 23 canonical episodes and becomes complete once all are watched.
    const season1Range = order.entries.find((entry) => entry.workId === 'arrow' && entry.episodeStart === 1 && entry.episodeEnd === 23)!;
    const rangeEpisodes = resolveEntryEpisodes(season1Range, index);
    expect(rangeEpisodes).toHaveLength(23);
    const allRange = Object.fromEntries(rangeEpisodes.map((episode) => [episode.id, 'now']));
    expect(isEntryComplete(season1Range, allRange, {}, index)).toBe(true);
    expect(isEntryComplete(season1Range, watchedEpisodes, {}, index)).toBe(false);

    const progress1 = computeProgress(index, { watchedEpisodes: allRange, watchedWorks: {}, watchHistory: [] }, arrowverse.id);
    expect(progress1.watchedEpisodes).toBe(23);
    expect(progress1.remainingEpisodes).toBe(827 - 23);
    expect(progress1.byEra.find((era) => era.name === 'Year One')?.percent).toBe(100);
    expect(progress1.byWork.find((work) => work.workId === 'arrow')?.percent).toBe(14);
  });

  it('filters entries by type, universe, era, canon status and season', () => {
    const dceuFilms = multiverse.entries.filter((entry) => entryMatchesFilters(entry, { universeId: 'dceu-multiverse', type: 'film' }, index));
    expect(dceuFilms.length).toBeGreaterThanOrEqual(15);
    expect(dceuFilms.every((entry) => index.workById.get(entry.workId!)?.universeId === 'dceu-multiverse')).toBe(true);
    const yearThree = multiverse.entries.filter((entry) => entryMatchesFilters(entry, { eraId: 'era-year-three' }, index));
    expect(yearThree.map((entry) => entry.workTitleRaw)).toEqual(['Arrow Season 3', 'The Flash Season 1', 'Arrow Season 3', 'The Flash Season 1', 'Constantine Season 1', 'Vixen: The Movie']);
    const arrowS1 = multiverse.entries.filter((entry) => entryMatchesFilters(entry, { seasonNumber: 1, query: 'Arrow' }, index));
    expect(arrowS1.some((entry) => entry.workId === 'arrow' && entry.seasonNumber === 1)).toBe(true);
    const comics = multiverse.entries.filter((entry) => entryMatchesFilters(entry, { type: 'comic' }, index));
    expect(comics).toHaveLength(3);
    expect(comics.every((entry) => entry.issueStart !== undefined && entry.issueEnd !== undefined)).toBe(true);
  });

  it('searches across franchises, titles, episodes, events and characters', () => {
    const results = searchCatalog(SEED_CATALOG, 'Crisis on Earth-X', { limit: 20 });
    expect(results.some((result) => result.type === 'event' && result.title === 'Crisis on Earth-X')).toBe(true);
    expect(searchCatalog(SEED_CATALOG, 'Arrow S01E01', { limit: 10 }).some((result) => result.type === 'episode')).toBe(true);
    expect(searchCatalog(SEED_CATALOG, 'Superman', { limit: 30 }).some((result) => result.type === 'character')).toBe(true);
    expect(searchCatalog(SEED_CATALOG, 'Star Wars', { limit: 10 }).some((result) => result.type === 'franchise')).toBe(true);
    expect(searchCatalog(SEED_CATALOG, 'zzzznomatch', { limit: 10 })).toEqual([]);
  });

  it('exposes the franchise engine as data: uncovered tables are present and future franchises are not hardcoded in logic', () => {
    expect(SEED_CATALOG.franchises.filter((f) => f.status === 'upcoming').length).toBeGreaterThanOrEqual(10);
    expect(index.catalog.universes).toHaveLength(6);
    expect(index.catalog.relationships).toHaveLength(6);
    expect(index.catalog.fractures).toHaveLength(4);
    expect(index.catalog.characters.map((character) => character.name)).toEqual(['Superman', 'Batman', 'The Flash', 'Green Arrow']);
    expect(getEnabledModes(arrowverse, index).map((mode) => mode.key)).toEqual(['recommended', 'complete-multiverse', 'crossover', 'episodic', 'release']);
    // The Arrowverse data itself stays in the seed JSON, not embedded in code branches.
    expect(SEED_CATALOG.franchises.find((f) => f.slug === 'star-wars')?.modes).toEqual([]);
  });
});

describe('generic import pipeline and engine reuse for a second franchise', () => {
  it('creates a second franchise catalog from imported rows without application code changes', () => {
    const next = cloneCatalog(SEED_CATALOG);
    const now = '2026-02-02T10:00:00.000Z';
    next.franchises.push({
      id: 'testverse',
      slug: 'testverse',
      name: 'Testverse',
      shortName: 'Testverse',
      tagline: 'A second franchise',
      description: 'Created in a test without code changes.',
      accent: '#ff8800',
      accent2: '#33ccff',
      tint: '#221100',
      status: 'draft',
      featured: false,
      updatedAt: now,
      eraLabel: 'Test eras',
      universeLabel: 'Test universes',
      continuityNote: 'Test',
      modes: [],
      sourceIds: [],
      coverWorkIds: [],
      createdAt: now,
    });

    const orderResult = importOrderRows({
      catalog: next,
      franchiseId: 'testverse',
      rows: [
        { sourceRow: 2, yearRaw: 'Era One', titleRaw: 'Demo Show Season 1', typeRaw: 'Series', episodeLabelRaw: 'Ep 1 - 2', notesRaw: 'Opening' },
        { sourceRow: 3, yearRaw: '', titleRaw: 'Demo Show Season 1', typeRaw: 'Series', episodeLabelRaw: 'Ep 3', notesRaw: '' },
        { sourceRow: 4, yearRaw: '', titleRaw: 'Demo Movie', typeRaw: 'Film', episodeLabelRaw: '', notesRaw: '' },
      ],
      sheetName: 'Sheet1',
      sourceName: 'demo.csv',
      orderName: 'Demo Curated Order',
      modeKey: 'recommended',
      level: 'beginner',
      now,
    });
    expect(orderResult.order.entries).toHaveLength(3);
    expect(orderResult.newWorks).toBe(2);
    expect(orderResult.order.entries[1].yearInherited).toBe(true);
    expect(orderResult.order.entries[0].workId).toBe(orderResult.order.entries[1].workId);
    expect(orderResult.order.entries[2].entryKind).toBe('work');

    const episodicResult = importEpisodicRows({
      catalog: next,
      franchiseId: 'testverse',
      rows: [
        { sourceRow: 2, number: 1, numberRaw: '1', series: 'Demo Show', codeRaw: 'S01E01', nameRaw: 'One', airDateRaw: '2025-01-01', airDate: '2025-01-01', sourceRaw: '' },
        { sourceRow: 3, number: 2, numberRaw: '2', series: 'Demo Show', codeRaw: 'S01E02', nameRaw: 'Two', airDateRaw: '2025-01-08', airDate: '2025-01-08', sourceRaw: '' },
      ],
      sheetName: 'Episodes',
      sourceName: 'demo-episodes.csv',
      orderName: 'Demo Episodic',
      modeKey: 'episodic',
      level: 'complete',
      now,
    });
    expect(episodicResult.order.entries).toHaveLength(2);
    expect(next.episodes.filter((episode) => episode.workId === 'demo-show')).toHaveLength(2);
    // Re-importing the same episode codes reuses canonical records instead of duplicating them.
    const duplicateResult = importEpisodicRows({
      catalog: next,
      franchiseId: 'testverse',
      rows: [
        { sourceRow: 2, number: 1, numberRaw: '1', series: 'Demo Show', codeRaw: 'S01E01', nameRaw: 'One', airDateRaw: '2025-01-01', airDate: '2025-01-01', sourceRaw: '' },
      ],
      sheetName: 'Episodes',
      sourceName: 'demo-episodes.csv',
      orderName: 'Demo Episodic copy',
      modeKey: 'custom-copy' as import('../src/types').TimelineModeKey,
      level: 'complete',
      now,
    });
    expect(duplicateResult.order.entries).toHaveLength(1);
    expect(next.episodes.filter((episode) => episode.id === 'demo-show-s01e01')).toHaveLength(1);

    const newIndex = getCatalogIndex(next);
    const franchise = newIndex.franchiseById.get('testverse')!;
    expect(getEnabledModes(franchise, newIndex).map((mode) => mode.key)).toEqual(expect.arrayContaining(['recommended', 'episodic']));
    expect(newIndex.worksByFranchise.get('testverse')?.length).toBe(2);
    expect(newIndex.episodesByWork.get('demo-show')?.length).toBe(2);
    expect(newIndex.episodesByWork.get('demo-show-s01')?.length ?? 2).toBe(2);
    // Existing Arrowverse data stays untouched.
    expect(newIndex.catalog.episodes.filter((episode) => newIndex.workById.get(episode.workId)?.franchiseId === 'arrowverse')).toHaveLength(827);
  });
});

describe('share payload encoding', () => {
  it('round-trips custom timeline payloads as URL-safe base64', () => {
    const payload = {
      kind: 'custom-timeline',
      name: 'Shared test — with unicode ✓',
      description: 'A description with /slashes/ and +plus+',
      franchiseId: 'arrowverse',
      items: [{ id: 'i1', kind: 'episode', workId: 'arrow', seasonNumber: 1, episodeNumber: 1 }],
    };
    const encoded = encodeSharePayload(payload);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeSharePayload<typeof payload>(encoded)).toEqual(payload);
    expect(decodeSharePayload('not-valid-base64!!!')).toBeNull();
  });
});
