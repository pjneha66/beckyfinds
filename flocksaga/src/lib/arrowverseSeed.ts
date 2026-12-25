import type {
  AuditAnomaly,
  AuditSummary,
  Catalog,
  Certainty,
  Character,
  Continuity,
  CrossoverEvent,
  EntryKind,
  Era,
  EventEpisodeRef,
  Fracture,
  Franchise,
  OrderEntry,
  Relationship,
  Season,
  Source,
  SourceRef,
  TimelineModeConfig,
  Universe,
  WatchOrder,
  Work,
} from '../types';
import type { ParsedArrowverseWorkbook, RawEpisodeRow, RawOrderRow } from './importPipeline';
import { parseEpisodeCode, parseEpisodeRangeLabel, parseIssueRangeLabel } from './importPipeline';

export const SOURCE_ID = 'src-team-flocks-arrowverse';
export const SOURCE_URL = 'https://docs.google.com/spreadsheets/d/1UWx3cl1_EeBfgY51mlvRcHSIDzCyO-FD/edit?gid=1997881322';

export const UNIVERSE_IDS = {
  earthPrime: 'earth-prime',
  supermanLois: 'superman-lois-earth',
  dceu: 'dceu-multiverse',
  dcAdjacent: 'dc-adjacent-multiverse',
  legacy: 'legacy-dc',
  unclassified: 'unclassified-continuity',
} as const;

export const CONTINUITY_IDS = {
  root: 'continuity-arrowverse-root',
  earthPrime: 'continuity-earth-prime',
  supermanLois: 'continuity-superman-lois',
  dceu: 'continuity-dceu',
  dcAdjacent: 'continuity-dc-adjacent',
  legacy: 'continuity-legacy-dc',
  unclassified: 'continuity-unclassified',
} as const;

export interface PosterAssignment {
  url: string;
  credit: string;
}

export type PosterMap = Record<string, PosterAssignment>;

const ACCENTS = ['#28d58a', '#ff6b6b', '#5aa7ff', '#ffb454', '#b388ff', '#31d7d0', '#ff8fc8'];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeTitle(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function normalizeKey(value: string): string {
  return normalizeTitle(value).toLowerCase();
}

function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

interface SeriesSpec {
  seriesName: string;
  workId: string;
  title: string;
  aliases: string[];
  universeId: string;
  continuityId: string;
  canonStatus: Work['canonStatus'];
  accent: string;
  notes?: string;
  flags?: string[];
  isLegacy?: boolean;
}

const SERIES_SPECS: SeriesSpec[] = [
  {
    seriesName: 'Arrow',
    workId: 'arrow',
    title: 'Arrow',
    aliases: ['Arrow'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: ACCENTS[0],
  },
  {
    seriesName: 'The Flash',
    workId: 'the-flash',
    title: 'The Flash',
    aliases: ['The Flash'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: ACCENTS[1],
  },
  {
    seriesName: 'Constantine',
    workId: 'constantine',
    title: 'Constantine',
    aliases: ['Constantine'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: ACCENTS[2],
  },
  {
    seriesName: 'Vixen',
    workId: 'vixen',
    title: 'Vixen',
    aliases: ['Vixen'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: ACCENTS[3],
  },
  {
    seriesName: 'Supergirl',
    workId: 'supergirl',
    title: 'Supergirl',
    aliases: ['Supergirl'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: ACCENTS[4],
  },
  {
    seriesName: "DC's Legends of Tomorrow",
    workId: 'legends-of-tomorrow',
    title: "DC's Legends of Tomorrow",
    aliases: ['Legends of Tomorrow', "DC's Legends of Tomorrow"],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: ACCENTS[5],
  },
  {
    seriesName: 'Freedom Fighters: The Ray',
    workId: 'freedom-fighters-the-ray',
    title: 'Freedom Fighters: The Ray',
    aliases: ['Freedom Fighters: The Ray'],
    universeId: UNIVERSE_IDS.unclassified,
    continuityId: CONTINUITY_IDS.unclassified,
    canonStatus: 'unconfirmed',
    accent: ACCENTS[6],
    flags: ['UNSPECIFIED_CONTINUITY'],
    notes: 'Appears in the Episodic Release Order sheet only. The workbook does not place it in either Arrowverse order sheet.',
  },
  {
    seriesName: 'Black Lightning',
    workId: 'black-lightning',
    title: 'Black Lightning',
    aliases: ['Black Lightning'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: '#ffd166',
  },
  {
    seriesName: 'Batwoman',
    workId: 'batwoman',
    title: 'Batwoman',
    aliases: ['Batwoman'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    accent: '#ff5d8f',
  },
  {
    seriesName: 'Stargirl',
    workId: 'stargirl',
    title: 'Stargirl',
    aliases: ['Stargirl'],
    universeId: UNIVERSE_IDS.dcAdjacent,
    continuityId: CONTINUITY_IDS.dcAdjacent,
    canonStatus: 'adjacent',
    accent: '#4cc9f0',
    notes: 'Placed under "Anytime after Year Eight" in the Complete Multiverse Order. The workbook does not specify an Earth designation.',
  },
  {
    seriesName: 'Superman & Lois',
    workId: 'superman-and-lois',
    title: 'Superman & Lois',
    aliases: ['Superman & Lois'],
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'disputed',
    accent: '#5b8cff',
    notes:
      'Season 1 is placed in the Arrowverse Earth-Prime cycle. The workbook notes that Season 1 was initially connected and that from Season 2 the series is separate from Earth-Prime.',
  },
];

const EXTRA_WORK_SPECS: Array<Omit<SeriesSpec, 'seriesName' | 'aliases'>> = [
  {
    workId: 'swamp-thing',
    title: 'Swamp Thing',
    universeId: UNIVERSE_IDS.dcAdjacent,
    continuityId: CONTINUITY_IDS.dcAdjacent,
    canonStatus: 'adjacent',
    accent: '#4f9d69',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order; no episode rows are supplied in the workbook.',
  },
  {
    workId: 'titans',
    title: 'Titans',
    universeId: UNIVERSE_IDS.dcAdjacent,
    continuityId: CONTINUITY_IDS.dcAdjacent,
    canonStatus: 'adjacent',
    accent: '#e63946',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order; no episode rows are supplied in the workbook.',
  },
  {
    workId: 'doom-patrol',
    title: 'Doom Patrol',
    universeId: UNIVERSE_IDS.dcAdjacent,
    continuityId: CONTINUITY_IDS.dcAdjacent,
    canonStatus: 'adjacent',
    accent: '#f4a261',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order; no episode rows are supplied in the workbook.',
  },
  {
    workId: 'lucifer',
    title: 'Lucifer',
    universeId: UNIVERSE_IDS.dcAdjacent,
    continuityId: CONTINUITY_IDS.dcAdjacent,
    canonStatus: 'adjacent',
    accent: '#b56576',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order; no episode rows are supplied in the workbook.',
  },
  {
    workId: 'peacemaker',
    title: 'Peacemaker',
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    accent: '#d90429',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order; no episode rows are supplied in the workbook.',
  },
];

interface DirectWorkSpec {
  rawTitle: string;
  workId: string;
  title: string;
  kind: Work['kind'];
  yearStart?: number;
  yearEnd?: number;
  universeId: string;
  continuityId: string;
  canonStatus: Work['canonStatus'];
  certainty: Certainty;
  notes?: string;
  flags?: string[];
}

const DIRECT_WORKS: DirectWorkSpec[] = [
  // Legacy DC productions — Year Zero
  {
    rawTitle: "Fleischer's Superman (1941 - 1943)",
    workId: 'fleischers-superman',
    title: "Fleischer's Superman",
    kind: 'series',
    yearStart: 1941,
    yearEnd: 1943,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Legacy production placed in Year Zero of the workbook multiverse order. No episode rows are supplied.',
  },
  {
    rawTitle: "Batman '66",
    workId: 'batman-66',
    title: "Batman '66",
    kind: 'series',
    yearStart: 1966,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Legacy production placed in Year Zero of the workbook multiverse order. No episode rows are supplied.',
  },
  {
    rawTitle: 'Green Hornet',
    workId: 'green-hornet',
    title: 'Green Hornet',
    kind: 'series',
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Legacy production placed in Year Zero of the workbook multiverse order. No episode rows are supplied.',
  },
  {
    rawTitle: "Wonder Woman '76",
    workId: 'wonder-woman-76',
    title: "Wonder Woman '76",
    kind: 'film',
    yearStart: 1976,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Typed as Film in the workbook and placed in Year Zero. Note in source: "Q".',
  },
  {
    rawTitle: 'Superman (1978)',
    workId: 'superman-1978',
    title: 'Superman',
    kind: 'film',
    yearStart: 1978,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
  },
  {
    rawTitle: 'Superman II (1980)',
    workId: 'superman-2-1980',
    title: 'Superman II',
    kind: 'film',
    yearStart: 1980,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
  },
  {
    rawTitle: 'Superman Returns (2006)',
    workId: 'superman-returns-2006',
    title: 'Superman Returns',
    kind: 'film',
    yearStart: 2006,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
  },
  {
    rawTitle: 'The Flash (1990)',
    workId: 'the-flash-1990',
    title: 'The Flash (1990)',
    kind: 'series',
    yearStart: 1990,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Legacy series placed in Year Zero of the workbook multiverse order. No episode rows are supplied.',
  },
  {
    rawTitle: 'Batman (1989)',
    workId: 'batman-1989',
    title: 'Batman',
    kind: 'film',
    yearStart: 1989,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
  },
  {
    rawTitle: 'Batman Returns (1992)',
    workId: 'batman-returns-1992',
    title: 'Batman Returns',
    kind: 'film',
    yearStart: 1992,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
  },
  {
    rawTitle: 'Birds of Prey (2002 - 2003)',
    workId: 'birds-of-prey-2002',
    title: 'Birds of Prey (2002)',
    kind: 'series',
    yearStart: 2002,
    yearEnd: 2003,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Legacy series placed in Year Zero of the workbook multiverse order. No episode rows are supplied.',
  },
  {
    rawTitle: 'Smallville (2001 - 2011)',
    workId: 'smallville',
    title: 'Smallville',
    kind: 'series',
    yearStart: 2001,
    yearEnd: 2011,
    universeId: UNIVERSE_IDS.legacy,
    continuityId: CONTINUITY_IDS.legacy,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Legacy series placed in Year Zero of the workbook multiverse order. No episode rows are supplied.',
  },
  // Arrowverse animated film
  {
    rawTitle: 'Vixen: The Movie',
    workId: 'vixen-the-movie',
    title: 'Vixen: The Movie',
    kind: 'film',
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'main',
    certainty: 'editorial',
    notes: 'Placed in Year Three of the Arrowverse order sheets. The workbook supplies no episode rows for this film.',
  },
  // Comics
  {
    rawTitle: 'Arrow Season 2.5 (comic book)',
    workId: 'arrow-season-2-5-comic',
    title: 'Arrow Season 2.5',
    kind: 'comic',
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Comic-book tie-in listed in Year Two of both Arrowverse orders.',
  },
  {
    rawTitle: 'Crisis on Infinite Earths: Paragons Rising (comic book)',
    workId: 'crisis-paragons-rising-comic',
    title: 'Crisis on Infinite Earths: Paragons Rising',
    kind: 'comic',
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Comic-book tie-in listed inside the Crisis on Infinite Earths sequence in Year Eight.',
  },
  {
    rawTitle: 'EARTH-PRIME (comic book)',
    workId: 'earth-prime-comic',
    title: 'EARTH-PRIME',
    kind: 'comic',
    universeId: UNIVERSE_IDS.earthPrime,
    continuityId: CONTINUITY_IDS.earthPrime,
    canonStatus: 'adjacent',
    certainty: 'editorial',
    notes: 'Comic-book tie-in listed in Year Ten of both Arrowverse orders.',
  },
  // DCEU films placed inside the multiverse order
  {
    rawTitle: 'Man of Steel (2013)',
    workId: 'man-of-steel',
    title: 'Man of Steel',
    kind: 'film',
    yearStart: 2013,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Placed within the Complete Multiverse Order under "Anytime during Year Six and Seven". The workbook does not describe a crossover with Earth-Prime.',
  },
  {
    rawTitle: 'Batman v Superman: Dawn of Justice - Ultimate Edition (2016)',
    workId: 'batman-v-superman',
    title: 'Batman v Superman: Dawn of Justice — Ultimate Edition',
    kind: 'film',
    yearStart: 2016,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Placed within the Complete Multiverse Order under "Anytime during Year Six and Seven".',
  },
  {
    rawTitle: 'Suicide Squad - Extended Cut (2016)',
    workId: 'suicide-squad-2016',
    title: 'Suicide Squad — Extended Cut',
    kind: 'film',
    yearStart: 2016,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Placed within the Complete Multiverse Order under "Anytime during Year Six and Seven".',
  },
  {
    rawTitle: 'Wonder Woman (2017)',
    workId: 'wonder-woman-2017',
    title: 'Wonder Woman',
    kind: 'film',
    yearStart: 2017,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Placed within the Complete Multiverse Order under "Anytime during Year Six and Seven".',
  },
  {
    rawTitle: "Zack Snyder's Justice League (2021)",
    workId: 'zack-snyders-justice-league',
    title: "Zack Snyder's Justice League",
    kind: 'film',
    yearStart: 2021,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Placed within the Complete Multiverse Order under "Anytime during Year Six and Seven".',
  },
  {
    rawTitle: 'Green Lantern (2011)',
    workId: 'green-lantern-2011',
    title: 'Green Lantern',
    kind: 'film',
    yearStart: 2011,
    universeId: UNIVERSE_IDS.dcAdjacent,
    continuityId: CONTINUITY_IDS.dcAdjacent,
    canonStatus: 'adjacent',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order. The workbook does not assign an Earth or continuity.',
  },
  {
    rawTitle: 'Aquaman (2018)',
    workId: 'aquaman-2018',
    title: 'Aquaman',
    kind: 'film',
    yearStart: 2018,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'Shazam (2019)',
    workId: 'shazam-2019',
    title: 'Shazam!',
    kind: 'film',
    yearStart: 2019,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'Birds of Prey and the Emancipation of Harley Quinn (2020)',
    workId: 'birds-of-prey-2020',
    title: 'Birds of Prey and the Fantabulous Emancipation of One Harley Quinn',
    kind: 'film',
    yearStart: 2020,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'Wonder Woman 1984 (2020)',
    workId: 'wonder-woman-1984',
    title: 'Wonder Woman 1984',
    kind: 'film',
    yearStart: 2020,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'The Suicide Squad (2021)',
    workId: 'the-suicide-squad-2021',
    title: 'The Suicide Squad',
    kind: 'film',
    yearStart: 2021,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'Black Adam (2022)',
    workId: 'black-adam-2022',
    title: 'Black Adam',
    kind: 'film',
    yearStart: 2022,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'Shazam Fury of the Gods (2023)',
    workId: 'shazam-fury-of-the-gods-2023',
    title: 'Shazam! Fury of the Gods',
    kind: 'film',
    yearStart: 2023,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'The Flash (2023)',
    workId: 'the-flash-2023',
    title: 'The Flash (2023 film)',
    kind: 'film',
    yearStart: 2023,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order. Distinct from the 1990 and 2014 television series.',
  },
  {
    rawTitle: 'Blue Beetle (2023)',
    workId: 'blue-beetle-2023',
    title: 'Blue Beetle',
    kind: 'film',
    yearStart: 2023,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
  {
    rawTitle: 'Aquaman and the Lost Kingdom (2023)',
    workId: 'aquaman-and-the-lost-kingdom-2023',
    title: 'Aquaman and the Lost Kingdom',
    kind: 'film',
    yearStart: 2023,
    universeId: UNIVERSE_IDS.dceu,
    continuityId: CONTINUITY_IDS.dceu,
    canonStatus: 'alternate',
    certainty: 'unconfirmed',
    notes: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order.',
  },
];

const SERIES_BY_ALIAS = new Map<string, SeriesSpec>();
SERIES_SPECS.forEach((spec) => {
  spec.aliases.forEach((alias) => SERIES_BY_ALIAS.set(normalizeKey(alias), spec));
});
const SERIES_BY_NAME = new Map(SERIES_SPECS.map((spec) => [spec.seriesName, spec]));
const EXTRA_BY_TITLE = new Map(EXTRA_WORK_SPECS.map((spec) => [normalizeKey(spec.title), spec]));
const DIRECT_BY_RAW = new Map(DIRECT_WORKS.map((spec) => [normalizeKey(spec.rawTitle), spec]));

type ParsedSeasonRow =
  | { kind: 'comic'; rawTitle: string }
  | { kind: 'work'; spec: DirectWorkSpec }
  | { kind: 'season'; spec: { workId: string; title: string }; seasonNumber: number; seasonEndNumber?: number; hadType: boolean }
  | { kind: 'season-title'; seriesPart: string; seasonNumber: number; trailing: string }
  | { kind: 'note' }
  | { kind: 'unknown' };

function classifyOrderTitle(row: RawOrderRow): ParsedSeasonRow {
  const rawTitle = normalizeTitle(row.titleRaw);
  const key = normalizeKey(rawTitle);
  if (!rawTitle) return { kind: 'unknown' };
  if (/^the arrowverse is currently set to end/i.test(rawTitle)) return { kind: 'note' };
  const direct = DIRECT_BY_RAW.get(key);
  if (direct) {
    if (direct.kind === 'comic') return { kind: 'comic', rawTitle };
    return { kind: 'work', spec: direct };
  }
  if (/comic book/i.test(rawTitle)) {
    return { kind: 'comic', rawTitle };
  }
  // Titles such as "Superman & Lois (Season 2 - 4)", "Stargirl (Season 1 - 3)", "Swamp Thing (Season 1)"
  const parenRange = rawTitle.match(/^(.+?)\s*\(Season\s+(\d+)\s*[-–—]\s*(Ongoing|\d+)\s*\)\s*$/i);
  if (parenRange) {
    const base = normalizeTitle(parenRange[1]);
    const seasonStart = Number(parenRange[2]);
    const endRaw = parenRange[3];
    const seasonEndNumber = /^\d+$/.test(endRaw) ? Number(endRaw) : undefined;
    const series = SERIES_BY_ALIAS.get(normalizeKey(base));
    if (series) {
      return { kind: 'season', spec: { workId: series.workId, title: series.title }, seasonNumber: seasonStart, seasonEndNumber, hadType: Boolean(row.typeRaw) };
    }
    const extra = EXTRA_BY_TITLE.get(normalizeKey(base));
    if (extra) {
      return { kind: 'season', spec: { workId: extra.workId, title: extra.title }, seasonNumber: seasonStart, seasonEndNumber, hadType: Boolean(row.typeRaw) };
    }
  }
  const parenSingle = rawTitle.match(/^(.+?)\s*\(Season\s+(\d+)\s*\)\s*$/i);
  if (parenSingle) {
    const base = normalizeTitle(parenSingle[1]);
    const seasonStart = Number(parenSingle[2]);
    const series = SERIES_BY_ALIAS.get(normalizeKey(base));
    if (series) {
      return { kind: 'season', spec: { workId: series.workId, title: series.title }, seasonNumber: seasonStart, hadType: Boolean(row.typeRaw) };
    }
    const extra = EXTRA_BY_TITLE.get(normalizeKey(base));
    if (extra) {
      return { kind: 'season', spec: { workId: extra.workId, title: extra.title }, seasonNumber: seasonStart, hadType: Boolean(row.typeRaw) };
    }
  }
  const seasonTitle = rawTitle.match(/^(.*?)\s+Season\s+(\d+)(?:\.(\d+))?\b(.*)$/i);
  if (seasonTitle) {
    const seriesPart = normalizeTitle(seasonTitle[1]);
    const seasonNumber = Number(seasonTitle[2]);
    const trailing = seasonTitle[4] ?? '';
    return { kind: 'season-title', seriesPart, seasonNumber, trailing };
  }
  return { kind: 'unknown' };
}

function buildEraId(label: string): string {
  return `era-${slugify(label)}`;
}

export function buildArrowverseCatalog(
  parsed: ParsedArrowverseWorkbook,
  posterMap: PosterMap = {},
  now: string = new Date().toISOString(),
): Catalog {
  const { sheets } = parsed;
  const multiverseSheetName = sheets.multiverse.name;
  const watchSheetName = sheets.watchOnly.name;
  const episodicSheetName = sheets.episodic.name;

  const franchiseId = 'arrowverse';
  const anomalyList: AuditAnomaly[] = [];
  const anomalySeen = new Set<string>();
  const addAnomaly = (input: Omit<AuditAnomaly, 'id' | 'franchiseId' | 'status'> & { status?: AuditAnomaly['status'] }): void => {
    const key = [input.code, input.sourceSheet ?? '', input.sourceRow ?? '', input.episodeId ?? '', input.detail ?? ''].join('|');
    if (anomalySeen.has(key)) return;
    anomalySeen.add(key);
    anomalyList.push({
      id: `anom-${String(anomalyList.length + 1).padStart(3, '0')}`,
      franchiseId,
      status: input.status ?? 'open',
      ...input,
    });
  };

  const universes: Universe[] = [
    {
      id: UNIVERSE_IDS.earthPrime,
      franchiseId,
      name: 'Earth-Prime',
      shortName: 'Earth-Prime',
      kind: 'primary',
      description:
        'The main Arrowverse continuity named in the source workbook. The Watch Order Only sheet and the core yearly cycle of the Complete Multiverse Order are indexed here.',
      color: '#28d58a',
      certainty: 'editorial',
      evidence: ['Explicitly named as "Arrowverse earth prime" in the row 94 note of the multiverse sheet.', 'Core yearly entries in both Arrowverse order sheets.'],
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 94 }],
      orbit: { x: 0, y: 0, z: 0 },
    },
    {
      id: UNIVERSE_IDS.supermanLois,
      franchiseId,
      name: 'Superman & Lois Earth',
      shortName: 'S&L Earth',
      kind: 'alternate',
      description:
        'Separate Earth from Arrowverse Earth-Prime from Season 2 onward. Season 1 was initially connected to the Arrowverse per the workbook notes.',
      color: '#5b8cff',
      certainty: 'editorial',
      evidence: [
        'Multiverse sheet row 94 note: Season 1 was originally linked; from Season 2 the series is separate from the Arrowverse Earth-Prime Earth.',
        'Watch Order Only sheet row 80 carries the same note.',
      ],
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 94 },
        { sourceId: SOURCE_ID, sheet: watchSheetName, row: 80 },
      ],
      orbit: { x: 4.2, y: 1.2, z: 0.4 },
    },
    {
      id: UNIVERSE_IDS.dceu,
      franchiseId,
      name: 'DCEU Film Continuity',
      shortName: 'DCEU Films',
      kind: 'alternate',
      description:
        'Film continuity represented in the Complete Multiverse Order by Man of Steel, Batman v Superman, Suicide Squad, Wonder Woman, Zack Snyder\'s Justice League, Aquaman, Shazam, Birds of Prey, Wonder Woman 1984, The Suicide Squad, Peacemaker, Black Adam, Shazam! Fury of the Gods, The Flash (2023), Blue Beetle and Aquaman and the Lost Kingdom.',
      color: '#ffb454',
      certainty: 'unconfirmed',
      evidence: [
        'The multiverse sheet places these films inside the multiverse sequence under "Anytime during Year Six and Seven" and "Anytime after Year Eight".',
        'The workbook does not state a direct in-universe crossover with Earth-Prime. The continuity label is editorial.',
      ],
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 54 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 104 },
      ],
      orbit: { x: -4.4, y: -1.4, z: 0.8 },
    },
    {
      id: UNIVERSE_IDS.dcAdjacent,
      franchiseId,
      name: 'Multiverse-Adjacent DC',
      shortName: 'Adjacent DC',
      kind: 'adjacent',
      description:
        'Productions listed under "Anytime after Year Eight" in the Complete Multiverse Order that are not placed in the yearly Earth-Prime sequence: Green Lantern (2011), Swamp Thing, Stargirl, Titans, Doom Patrol and Lucifer. No specific Earth is given in the workbook.',
      color: '#31d7d0',
      certainty: 'unconfirmed',
      evidence: ['Multiverse sheet rows 98–103 list these titles under the "Anytime after Year Eight" band.'],
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 98 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 103 },
      ],
      orbit: { x: 0.4, y: 4.4, z: -1.2 },
    },
    {
      id: UNIVERSE_IDS.legacy,
      franchiseId,
      name: 'Legacy DC Adaptations',
      shortName: 'Legacy DC',
      kind: 'legacy',
      description:
        'Legacy DC films and series placed in Year Zero of the Complete Multiverse Order: Fleischer\'s Superman, Batman \'66, Green Hornet, Wonder Woman \'76, Superman (1978), Superman II, Superman Returns, The Flash (1990), Batman (1989), Batman Returns, Birds of Prey (2002–2003) and Smallville.',
      color: '#b388ff',
      certainty: 'unconfirmed',
      evidence: ['Multiverse sheet rows 2–13 list these productions under Year Zero. The workbook does not state direct continuity links to Earth-Prime.'],
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 2 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 13 },
      ],
      orbit: { x: -4.8, y: 2.6, z: -0.6 },
    },
    {
      id: UNIVERSE_IDS.unclassified,
      franchiseId,
      name: 'Unspecified Continuity',
      shortName: 'Unspecified',
      kind: 'unclassified',
      description:
        'Freedom Fighters: The Ray appears in the Episodic Release Order sheet but is not placed in either Arrowverse order sheet. Its continuity is left unspecified rather than guessed.',
      color: '#8d99ae',
      certainty: 'unconfirmed',
      evidence: ['Episodic Release Order sheet rows 321–327 and 392–397. No row in the Multiverse Order or Watch Order Only sheets.'],
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: episodicSheetName, row: 321 },
        { sourceId: SOURCE_ID, sheet: episodicSheetName, row: 392 },
      ],
      orbit: { x: 4.8, y: -3.2, z: -0.8 },
    },
  ];

  const continuities: Continuity[] = [
    {
      id: CONTINUITY_IDS.root,
      franchiseId,
      name: 'Arrowverse ChronoFlock',
      branchType: 'root',
      description: 'Root of the Arrowverse continuity tree. Child branches reflect only relationships stated in, or directly implied by placements in, the source workbook.',
      certainty: 'editorial',
      evidence: ['Team Flocks Arrowverse workbook.'],
      sourceRefs: [{ sourceId: SOURCE_ID }],
    },
    {
      id: CONTINUITY_IDS.earthPrime,
      franchiseId,
      name: 'Earth-Prime Main Continuity',
      universeId: UNIVERSE_IDS.earthPrime,
      parentId: CONTINUITY_IDS.root,
      branchType: 'main',
      description: 'Main Arrowverse continuity: the yearly cycle in both order sheets plus Season 1 of Superman & Lois.',
      certainty: 'editorial',
      evidence: ['Both Arrowverse order sheets place these productions in the yearly cycle.'],
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 14 }],
    },
    {
      id: CONTINUITY_IDS.supermanLois,
      franchiseId,
      name: 'Superman & Lois Branch',
      universeId: UNIVERSE_IDS.supermanLois,
      parentId: CONTINUITY_IDS.earthPrime,
      branchType: 'spin-off',
      description: 'Branches from Earth-Prime through Season 1, then separates into its own Earth from Season 2 onward (per the workbook note).',
      certainty: 'editorial',
      evidence: ['Row 94 note: "S1 Originally linked, FROM S2 now separate to other Earth from Arrowverse earth prime".'],
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 94 }],
    },
    {
      id: CONTINUITY_IDS.dceu,
      franchiseId,
      name: 'DCEU Film Continuity',
      universeId: UNIVERSE_IDS.dceu,
      parentId: CONTINUITY_IDS.root,
      branchType: 'alternate',
      description: 'Alternate film continuity placed in the Complete Multiverse Order, not in Watch Order Only.',
      certainty: 'unconfirmed',
      evidence: ['Editorial continuity grouping for the films listed at multiverse rows 54–58 and 104–114.'],
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 54 }],
    },
    {
      id: CONTINUITY_IDS.dcAdjacent,
      franchiseId,
      name: 'Multiverse-Adjacent DC',
      universeId: UNIVERSE_IDS.dcAdjacent,
      parentId: CONTINUITY_IDS.root,
      branchType: 'adjacent',
      description: 'Adjacent DC productions placed after Year Eight in the Complete Multiverse Order, including Stargirl which also has episode rows.',
      certainty: 'unconfirmed',
      evidence: ['Multiverse sheet rows 98–103.'],
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 98 }],
    },
    {
      id: CONTINUITY_IDS.legacy,
      franchiseId,
      name: 'Legacy DC Adaptations',
      universeId: UNIVERSE_IDS.legacy,
      parentId: CONTINUITY_IDS.root,
      branchType: 'legacy',
      description: 'Legacy productions in Year Zero, before Year One of the multiverse order.',
      certainty: 'unconfirmed',
      evidence: ['Multiverse sheet rows 2–13.'],
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 2 }],
    },
    {
      id: CONTINUITY_IDS.unclassified,
      franchiseId,
      name: 'Unspecified Continuity',
      universeId: UNIVERSE_IDS.unclassified,
      parentId: CONTINUITY_IDS.root,
      branchType: 'unclassified',
      description: 'Productions with episode rows but no placement in either Arrowverse order sheet.',
      certainty: 'unconfirmed',
      evidence: ['Freedom Fighters: The Ray appears only in the Episodic Release Order sheet.'],
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: episodicSheetName, row: 321 }],
    },
  ];

  const sources: Source[] = [
    {
      id: SOURCE_ID,
      franchiseId,
      title: 'Team Flocks — Arrowverse Watch Order workbook',
      publisher: 'Team Flocks (Google Sheets)',
      url: SOURCE_URL,
      accessedAt: now.slice(0, 10),
      kind: 'spreadsheet',
      licenseNote:
        'Watch-order compilation used as the first data source for FlockSaga. Order curation and workbook notes belong to the workbook authors. Snapshot used for this build; verify against the live sheet before republishing.',
      notes:
        'Sheets: Arrowverse Multiverse Order, Arrowverse Watch Order Only, EPISODIC RELEASE ORDER. The two Arrowverse orders are kept separate.',
    },
    {
      id: 'src-artwork-tvmaze',
      franchiseId,
      title: 'Series artwork via TVmaze',
      publisher: 'TVmaze',
      url: 'https://www.tvmaze.com/',
      accessedAt: now.slice(0, 10),
      kind: 'artwork',
      licenseNote: 'Poster artwork is fetched from TVmaze show records and displayed for title identification with credit. Artwork remains the property of its respective rights holders.',
      notes: 'Poster images are cached locally in /posters for performance.',
    },
    {
      id: 'src-artwork-wikipedia',
      franchiseId,
      title: 'Film poster thumbnails via Wikipedia',
      publisher: 'Wikipedia / Wikimedia Foundation',
      url: 'https://en.wikipedia.org/',
      accessedAt: now.slice(0, 10),
      kind: 'artwork',
      licenseNote: 'Film poster thumbnails are displayed for title identification and commentary with credit. Poster copyrights remain with their respective rights holders.',
      notes: 'Poster images are cached locally in /posters for performance.',
    },
  ];

  const works = new Map<string, Work>();
  const seasonUniverseOverrides = new Map<string, string>();
  const episodeRowsByWork = new Map<string, number[]>();

  const registerSourceRef = (workId: string, ref: SourceRef): void => {
    const work = works.get(workId);
    if (!work) return;
    const exists = work.sourceRefs.some((r) => r.sourceId === ref.sourceId && r.sheet === ref.sheet && r.row === ref.row);
    if (!exists) work.sourceRefs.push(ref);
  };

  const ensureSeriesWork = (spec: SeriesSpec): Work => {
    const existing = works.get(spec.workId);
    if (existing) return existing;
    const work: Work = {
      id: spec.workId,
      franchiseId,
      universeId: spec.universeId,
      continuityId: spec.continuityId,
      kind: 'series',
      title: spec.title,
      titleVariants: [],
      summary: '',
      accent: spec.accent,
      canonStatus: spec.canonStatus,
      certainty: 'editorial',
      notes: spec.notes,
      episodeData: 'complete',
      isLegacy: Boolean(spec.isLegacy),
      sourceRefs: [],
      flags: [...(spec.flags ?? [])],
    };
    works.set(work.id, work);
    return work;
  };

  SERIES_SPECS.forEach(ensureSeriesWork);

  for (const spec of EXTRA_WORK_SPECS) {
    const existing = works.get(spec.workId);
    if (existing) continue;
    works.set(spec.workId, {
      id: spec.workId,
      franchiseId,
      universeId: spec.universeId,
      continuityId: spec.continuityId,
      kind: 'series',
      title: spec.title,
      titleVariants: [],
      summary: '',
      accent: spec.accent,
      canonStatus: spec.canonStatus,
      certainty: 'unconfirmed',
      notes: spec.notes,
      episodeData: 'none',
      isLegacy: false,
      sourceRefs: [],
      flags: [],
    });
  }

  for (const spec of DIRECT_WORKS) {
    if (works.has(spec.workId)) continue;
    works.set(spec.workId, {
      id: spec.workId,
      franchiseId,
      universeId: spec.universeId,
      continuityId: spec.continuityId,
      kind: spec.kind,
      title: spec.title,
      titleVariants: [spec.rawTitle],
      yearStart: spec.yearStart,
      yearEnd: spec.yearEnd,
      summary: '',
      accent: spec.kind === 'comic' ? '#f4c95d' : undefined,
      canonStatus: spec.canonStatus,
      certainty: spec.certainty,
      notes: spec.notes,
      episodeData: 'none',
      isLegacy: spec.universeId === UNIVERSE_IDS.legacy,
      sourceRefs: [],
      flags: [...(spec.flags ?? [])],
    });
  }

  // ----- Episodes (canonical) -----
  interface EpisodeBuild {
    episodeIdByRow: Map<number, string>;
    rawRowFlags: Map<number, string[]>;
    duplicateRows: Array<{ sourceRow: number; duplicateOfRow: number; episodeId: string }>;
  }

  const seasonFlags = new Map<string, string[]>();
  const allEpisodes = new Map<string, import('../types').Episode>();
  const episodeFirstRow = new Map<string, { first: number; last: number }>();
  const episodeBuild: EpisodeBuild = { episodeIdByRow: new Map(), rawRowFlags: new Map(), duplicateRows: [] };

  for (const row of parsed.episodicRows) {
    const spec = SERIES_BY_NAME.get(row.series);
    if (!spec) {
      addAnomaly({
        severity: 'warning',
        code: 'UNKNOWN_SERIES_IN_EPISODIC_SHEET',
        message: `Series "${row.series || '(blank)'}" in the Episodic Release Order sheet is not in the series list.`,
        sourceSheet: episodicSheetName,
        sourceRow: row.sourceRow,
      });
      continue;
    }
    const flags: string[] = [];
    if (!row.nameRaw) flags.push('MISSING_EPISODE_TITLE');
    if (!row.airDate) flags.push('MISSING_AIR_DATE');
    if (row.airDateFlag) flags.push(row.airDateFlag);
    const code = parseEpisodeCode(row.codeRaw);
    if (code.malformed) flags.push('MALFORMED_EPISODE_CODE');
    if (code.seasonNumber === null || code.episodeNumber === null) flags.push('UNPARSED_EPISODE_CODE');
    const seasonNumber = code.seasonNumber ?? 0;
    const episodeNumber = code.episodeNumber ?? 0;
    const work = ensureSeriesWork(spec);
    const episodeId = `${spec.workId}-s${String(seasonNumber).padStart(2, '0')}e${String(episodeNumber).padStart(2, '0')}`;
    const existing = allEpisodes.get(episodeId);
    if (existing) {
      flags.push('DUPLICATE_EPISODE_CANDIDATE');
      existing.flags = unique([...existing.flags, 'DUPLICATE_EPISODE_CANDIDATE']);
      existing.sourceRows.push(row.sourceRow);
      if (row.nameRaw && row.nameRaw !== existing.title && !existing.alternateTitles.includes(row.nameRaw)) {
        existing.alternateTitles.push(row.nameRaw);
      }
      if (row.airDate && !existing.airDate) existing.airDate = row.airDate;
      episodeBuild.episodeIdByRow.set(row.sourceRow, episodeId);
      episodeBuild.rawRowFlags.set(row.sourceRow, flags);
      episodeBuild.duplicateRows.push({ sourceRow: row.sourceRow, duplicateOfRow: existing.sourceRows[0], episodeId });
      addAnomaly({
        severity: 'warning',
        code: 'DUPLICATE_EPISODE_CANDIDATE',
        message: `Duplicate episode candidate: ${row.series} ${row.codeRaw} appears more than once.`,
        detail: `Row ${row.sourceRow} duplicates row ${existing.sourceRows[0]} for canonical episode ${episodeId}. The raw row is preserved in Episodic Order and linked to the same episode record. Title on this row: "${row.nameRaw}".`,
        sourceSheet: episodicSheetName,
        sourceRow: row.sourceRow,
        episodeId,
        workId: spec.workId,
      });
    } else {
      const episode: import('../types').Episode = {
        id: episodeId,
        workId: spec.workId,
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
      allEpisodes.set(episodeId, episode);
      episodeBuild.episodeIdByRow.set(row.sourceRow, episodeId);
      episodeBuild.rawRowFlags.set(row.sourceRow, flags);
      episodeFirstRow.set(episodeId, { first: row.sourceRow, last: row.sourceRow });
      if (!work.titleVariants.includes(row.series)) work.titleVariants.push(row.series);
    }
    if (code.malformed) {
      addAnomaly({
        severity: 'warning',
        code: 'MALFORMED_EPISODE_CODE',
        message: `Malformed episode code "${row.codeRaw}" for ${row.series} on row ${row.sourceRow}.`,
        detail: `Parsed as Season ${seasonNumber}, Episode ${episodeNumber} by prefix. The original code is preserved. Title: "${row.nameRaw}".`,
        sourceSheet: episodicSheetName,
        sourceRow: row.sourceRow,
        episodeId,
        workId: spec.workId,
      });
    }
    if (!row.nameRaw || !row.airDate) {
      addAnomaly({
        severity: 'warning',
        code: 'MISSING_EPISODE_METADATA',
        message: `Missing ${[!row.nameRaw ? 'episode title' : '', !row.airDate ? 'original air date' : ''].filter(Boolean).join(' and ')} for ${row.series} ${row.codeRaw}.`,
        detail: `Episodic sheet row ${row.sourceRow}. Missing values are preserved as null; nothing was invented.`,
        sourceSheet: episodicSheetName,
        sourceRow: row.sourceRow,
        episodeId,
        workId: spec.workId,
      });
    }
  }

  // Episode refs per work and coverage gaps
  for (const episode of allEpisodes.values()) {
    const rows = episodeRowsByWork.get(episode.workId) ?? [];
    rows.push(episode.sourceRows[0]);
    episodeRowsByWork.set(episode.workId, rows);
    const work = works.get(episode.workId);
    if (work) {
      registerSourceRef(episode.workId, {
        sourceId: SOURCE_ID,
        sheet: episodicSheetName,
        row: episode.sourceRows[0],
        note: 'First source row for this series in the Episodic Release Order sheet.',
      });
    }
    const key = `${episode.workId}-s${episode.seasonNumber}`;
    const existingFlags = seasonFlags.get(key) ?? [];
    if (episode.flags.length > 0 && work && work.episodeData === 'complete') {
      work.episodeData = 'partial';
    }
    episode.flags.forEach((flag) => {
      if (flag === 'MALFORMED_EPISODE_CODE' || flag === 'DUPLICATE_EPISODE_CANDIDATE') existingFlags.push(flag);
    });
    seasonFlags.set(key, unique(existingFlags));
  }

  const seasonsMap = new Map<string, Season>();
  const episodesByWorkSeason = new Map<string, Set<number>>();
  for (const episode of allEpisodes.values()) {
    const key = `${episode.workId}-s${episode.seasonNumber}`;
    const set = episodesByWorkSeason.get(key) ?? new Set<number>();
    set.add(episode.episodeNumber);
    episodesByWorkSeason.set(key, set);
  }
  for (const [key, numbers] of episodesByWorkSeason.entries()) {
    const [workId, seasonPart] = key.split('-s');
    const seasonNumber = Number(seasonPart);
    // workIds may contain "-s" (e.g. "superman-and-lois"), so derive more safely:
    const lastDash = key.lastIndexOf('-s');
    const realWorkId = key.slice(0, lastDash);
    const realSeason = Number(key.slice(lastDash + 2));
    void workId;
    void seasonNumber;
    const sorted = Array.from(numbers).filter((n) => n > 0).sort((a, b) => a - b);
    const max = sorted.length ? Math.max(...sorted) : 0;
    const missing: number[] = [];
    for (let n = 1; n <= max; n += 1) {
      if (!numbers.has(n)) missing.push(n);
    }
    const flags = seasonFlags.get(key) ?? [];
    if (missing.length > 0) {
      flags.push('SEQUENCE_GAP');
      const work = works.get(realWorkId);
      const spec = SERIES_SPECS.find((s) => s.workId === realWorkId);
      addAnomaly({
        severity: 'warning',
        code: 'MISSING_EPISODE_IN_SEQUENCE',
        message: `${spec?.title ?? realWorkId} Season ${realSeason} has no episode row for ${missing.map((n) => `E${String(n).padStart(2, '0')}`).join(', ')}.`,
        detail: 'The workbook sequence jumps over this episode number. No placeholder episode was created; completion counts only episodes present in the source.',
        sourceSheet: episodicSheetName,
        workId: realWorkId,
      });
      if (work && work.episodeData === 'complete') work.episodeData = 'partial';
    }
    seasonFlags.set(key, unique(flags));
    const season: Season = {
      id: `${realWorkId}-s${String(realSeason).padStart(2, '0')}`,
      workId: realWorkId,
      number: realSeason,
      episodeCount: numbers.size,
      universeId: seasonUniverseOverrides.get(`${realWorkId}:${realSeason}`),
      flags: unique(flags),
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: episodicSheetName }],
    };
    seasonsMap.set(season.id, season);
  }

  // Superman & Lois seasons 2–4 are on the separate Earth per the workbook note.
  for (const season of seasonsMap.values()) {
    if (season.workId === 'superman-and-lois' && season.number >= 2) {
      season.universeId = UNIVERSE_IDS.supermanLois;
    }
  }

  // Apply poster assignments and credits after works are registered.
  for (const work of works.values()) {
    const poster = posterMap[work.id];
    if (poster?.url) {
      work.poster = poster.url;
      work.posterCredit = poster.credit;
    }
  }

  // ----- Eras and order entries -----
  const erasMap = new Map<string, Era>();
  const ensureEra = (label: string): string => {
    const id = buildEraId(label);
    if (!erasMap.has(id)) {
      erasMap.set(id, {
        id,
        franchiseId,
        name: label,
        order: erasMap.size,
        description: 'Narrative year band as written in the source workbook. These are not calendar years.',
        sourceRefs: [{ sourceId: SOURCE_ID }],
      });
    }
    return id;
  };
  const eraOrderSource = [...parsed.multiverseRows, ...parsed.watchOnlyRows];

  const buildWorkForUnknown = (rawTitle: string, row: RawOrderRow): string => {
    const id = `unmapped-${slugify(rawTitle).slice(0, 48) || 'title'}`;
    if (!works.has(id)) {
      works.set(id, {
        id,
        franchiseId,
        universeId: UNIVERSE_IDS.unclassified,
        continuityId: CONTINUITY_IDS.unclassified,
        kind: /film/i.test(row.typeRaw) ? 'film' : 'series',
        title: rawTitle,
        titleVariants: [rawTitle],
        summary: '',
        canonStatus: 'unconfirmed',
        certainty: 'unconfirmed',
        episodeData: 'none',
        isLegacy: false,
        sourceRefs: [],
        flags: ['UNMAPPED_TITLE'],
      });
    }
    return id;
  };

  const makeEntryFromRow = (
    row: RawOrderRow,
    sheetName: string,
    effectiveYear: string,
    yearInherited: boolean,
    yearSourceRow: number,
  ): OrderEntry => {
    const flags: string[] = [];
    const eraId = ensureEra(effectiveYear);
    const rawTitle = normalizeTitle(row.titleRaw);
    const classification = classifyOrderTitle(row);
    const base: OrderEntry = {
      id: '',
      position: 0,
      entryKind: 'work',
      yearLabel: effectiveYear,
      yearInherited,
      yearSourceRow,
      eraId,
      workTitleRaw: rawTitle,
      productionTypeRaw: row.typeRaw || undefined,
      note: row.notesRaw || undefined,
      sourceSheet: sheetName,
      sourceRow: row.sourceRow,
      certainty: 'editorial',
      flags,
    };

    if (classification.kind === 'note') {
      flags.push('EDITORIAL_NOTE_ROW');
      return { ...base, entryKind: 'note', workId: undefined };
    }
    if (!rawTitle) {
      flags.push('MISSING_TITLE');
      return { ...base, entryKind: 'note' };
    }

    let workId: string | undefined;
    let seasonNumber: number | undefined;
    let seasonEndNumber: number | undefined;
    let inferredSeries = false;

    if (classification.kind === 'work') {
      workId = classification.spec.workId;
    } else if (classification.kind === 'comic') {
      const spec = DIRECT_BY_RAW.get(normalizeKey(rawTitle));
      workId = spec?.workId ?? buildWorkForUnknown(rawTitle, row);
    } else if (classification.kind === 'season-title') {
      const spec = SERIES_BY_ALIAS.get(normalizeKey(classification.seriesPart));
      if (!spec) {
        workId = buildWorkForUnknown(rawTitle, row);
        flags.push('UNMAPPED_TITLE');
      } else {
        workId = spec.workId;
        seasonNumber = classification.seasonNumber;
        if (!row.typeRaw) inferredSeries = true;
        if (classification.trailing && /final season/i.test(classification.trailing) && row.notesRaw) {
          // Note already preserved in `note`; keep trailing text out of the mapping.
        }
      }
    } else if (classification.kind === 'season') {
      workId = classification.spec.workId;
      seasonNumber = classification.seasonNumber;
      seasonEndNumber = classification.seasonEndNumber;
      if (!classification.hadType) inferredSeries = true;
    } else {
      workId = buildWorkForUnknown(rawTitle, row);
      flags.push('UNMAPPED_TITLE');
    }

    if (!workId) {
      return { ...base, entryKind: 'note' };
    }
    const work = works.get(workId);
    if (work) {
      registerSourceRef(workId, { sourceId: SOURCE_ID, sheet: sheetName, row: row.sourceRow });
      if (rawTitle && rawTitle !== work.title && !work.titleVariants.includes(rawTitle)) {
        work.titleVariants.push(rawTitle);
      }
    }
    if (inferredSeries) flags.push('TYPE_INFERRED_AS_SERIES');

    // Work-level universe override for Superman & Lois seasons 2–4
    let universeId: string | undefined;
    if (workId === 'superman-and-lois' && seasonNumber !== undefined) {
      if (seasonNumber >= 2 || (seasonEndNumber ?? seasonNumber) >= 2) {
        universeId = UNIVERSE_IDS.supermanLois;
      } else {
        universeId = UNIVERSE_IDS.earthPrime;
      }
    }

    // Comic issue ranges
    if (classification.kind === 'comic') {
      const issue = row.episodeLabelRaw ? parseIssueRangeLabel(row.episodeLabelRaw) : null;
      if (row.episodeLabelRaw && !issue) flags.push('UNPARSED_ISSUE_RANGE');
      return {
        ...base,
        workId,
        universeId,
        entryKind: issue ? 'comic-issue-range' : 'work',
        episodeLabelRaw: row.episodeLabelRaw || undefined,
        issueStart: issue?.start,
        issueEnd: issue?.end,
      };
    }

    // Episode ranges only apply when a season is known.
    let episodeStart: number | undefined;
    let episodeEnd: number | undefined;
    if (seasonNumber !== undefined && row.episodeLabelRaw) {
      const range = parseEpisodeRangeLabel(row.episodeLabelRaw);
      if (range) {
        episodeStart = range.start ?? undefined;
        episodeEnd = range.end ?? undefined;
        if (episodeStart !== undefined && episodeEnd !== undefined && episodeEnd < episodeStart) flags.push('RANGE_REVERSED');
      } else {
        flags.push('UNPARSED_EPISODE_RANGE');
      }
    }

    let entryKind: EntryKind = 'work';
    if (seasonNumber !== undefined) {
      if (episodeStart !== undefined) {
        entryKind = episodeStart === episodeEnd ? 'single-episode' : 'episode-range';
      } else if (seasonEndNumber !== undefined) {
        entryKind = 'season-range';
      } else {
        entryKind = 'season';
      }
    } else if (work && work.kind === 'comic') {
      entryKind = 'comic-issue-range';
    }

    return {
      ...base,
      workId,
      universeId,
      entryKind,
      seasonNumber,
      seasonEndNumber,
      episodeStart,
      episodeEnd,
      episodeLabelRaw: row.episodeLabelRaw || undefined,
    };
  };

  const buildOrderEntries = (rows: RawOrderRow[], sheetName: string): { entries: OrderEntry[]; inferred: number } => {
    let currentYear = '';
    let currentYearSourceRow = 0;
    let inferred = 0;
    const entries: OrderEntry[] = [];
    rows.forEach((row, index) => {
      if (row.yearRaw) {
        currentYear = row.yearRaw;
        currentYearSourceRow = row.sourceRow;
      }
      const yearInherited = !row.yearRaw;
      if (yearInherited && currentYear) inferred += 1;
      if (!currentYear) {
        addAnomaly({
          severity: 'error',
          code: 'MISSING_YEAR_AND_NO_PRIOR_YEAR',
          message: `Row ${row.sourceRow} has no Year/era and no preceding populated Year cell to inherit.`,
          sourceSheet: sheetName,
          sourceRow: row.sourceRow,
        });
      }
      const entry = makeEntryFromRow(row, sheetName, currentYear || 'Era not stated', yearInherited, currentYearSourceRow);
      entry.id = `entry-${slugify(sheetName).slice(0, 18)}-${String(index + 1).padStart(3, '0')}`;
      entry.position = index + 1;
      entries.push(entry);
    });
    return { entries, inferred };
  };

  const multiverseBuilt = buildOrderEntries(parsed.multiverseRows, multiverseSheetName);
  const watchBuilt = buildOrderEntries(parsed.watchOnlyRows, watchSheetName);
  // Ensure any eras that only exist in one sheet are registered too.
  eraOrderSource.forEach((row) => {
    if (row.yearRaw) ensureEra(row.yearRaw);
  });
  // Sort eras by first appearance across multiverse then watch-only rows; update order.
  const orderedEraIds: string[] = [];
  for (const row of eraOrderSource) {
    if (!row.yearRaw) continue;
    const id = buildEraId(row.yearRaw);
    if (!orderedEraIds.includes(id)) orderedEraIds.push(id);
  }
  const eras: Era[] = orderedEraIds.map((id, index) => {
    const era = erasMap.get(id)!;
    return { ...era, order: index };
  });

  // Order-flagged anomalies (only once per code/sheet/row)
  [...multiverseBuilt.entries, ...watchBuilt.entries].forEach((entry) => {
    if (entry.flags.includes('TYPE_INFERRED_AS_SERIES')) {
      addAnomaly({
        severity: 'warning',
        code: 'MISSING_PRODUCTION_TYPE',
        message: `Series/Film is blank for "${entry.workTitleRaw}" on row ${entry.sourceRow}.`,
        detail:
          'Indexed as a series because the title identifies a season and the row carries an episode range or season descriptor. The raw blank is preserved on the entry.',
        sourceSheet: entry.sourceSheet,
        sourceRow: entry.sourceRow,
        entryId: entry.id,
        workId: entry.workId,
      });
    }
    if (entry.flags.includes('EDITORIAL_NOTE_ROW')) {
      addAnomaly({
        severity: 'info',
        code: 'EDITORIAL_NOTE_ROW',
        message: `Editorial note stored in the Title column on row ${entry.sourceRow}.`,
        detail: `"${entry.workTitleRaw}" has no Series/Film or Episode Numbers. Preserved as a non-watchable note row in the order.`,
        sourceSheet: entry.sourceSheet,
        sourceRow: entry.sourceRow,
        entryId: entry.id,
      });
    }
    if (entry.flags.includes('UNMAPPED_TITLE')) {
      addAnomaly({
        severity: 'error',
        code: 'UNMAPPED_TITLE',
        message: `Could not map "${entry.workTitleRaw}" to a known production.`,
        sourceSheet: entry.sourceSheet,
        sourceRow: entry.sourceRow,
        entryId: entry.id,
      });
    }
    if (entry.flags.includes('UNPARSED_EPISODE_RANGE')) {
      addAnomaly({
        severity: 'warning',
        code: 'UNPARSED_EPISODE_RANGE',
        message: `Episode range "${entry.episodeLabelRaw}" on row ${entry.sourceRow} could not be parsed.`,
        sourceSheet: entry.sourceSheet,
        sourceRow: entry.sourceRow,
        entryId: entry.id,
      });
    }
    if (entry.flags.includes('RANGE_REVERSED')) {
      addAnomaly({
        severity: 'warning',
        code: 'RANGE_REVERSED',
        message: `Episode range "${entry.episodeLabelRaw}" on row ${entry.sourceRow} ends before it starts.`,
        sourceSheet: entry.sourceSheet,
        sourceRow: entry.sourceRow,
        entryId: entry.id,
      });
    }
  });

  // ----- Episodic and Release orders -----
  const buildEpisodeOrderEntry = (
    row: RawEpisodeRow,
    index: number,
    sheetName: string,
    episodeId: string,
  ): OrderEntry => {
    const episode = allEpisodes.get(episodeId)!;
    const flags = [...(episodeBuild.rawRowFlags.get(row.sourceRow) ?? [])];
    const yearLabel = row.airDate ? row.airDate.slice(0, 4) : 'Year not stated';
    return {
      id: `entry-episodic-${String(index + 1).padStart(3, '0')}`,
      position: index + 1,
      entryKind: 'single-episode',
      yearLabel,
      yearInherited: false,
      workId: episode.workId,
      workTitleRaw: row.series,
      productionTypeRaw: 'Series',
      seasonNumber: episode.seasonNumber,
      episodeStart: episode.episodeNumber,
      episodeEnd: episode.episodeNumber,
      episodeId,
      episodeTitleRaw: row.nameRaw || undefined,
      airDateRaw: row.airDate ?? row.airDateRaw ?? undefined,
      episodeLabelRaw: row.codeRaw,
      note: row.sourceRaw ? `Source column: ${row.sourceRaw}` : undefined,
      universeId: episode.workId === 'superman-and-lois' && episode.seasonNumber >= 2 ? UNIVERSE_IDS.supermanLois : undefined,
      sourceSheet: sheetName,
      sourceRow: row.sourceRow,
      certainty: 'release',
      flags,
    };
  };

  const episodicEntries: OrderEntry[] = parsed.episodicRows.map((row, index) => {
    const episodeId = episodeBuild.episodeIdByRow.get(row.sourceRow) ?? '';
    return buildEpisodeOrderEntry(row, index, episodicSheetName, episodeId);
  });

  const releaseRows = [...parsed.episodicRows].sort((a, b) => {
    const da = a.airDate ?? '9999-99-99';
    const db = b.airDate ?? '9999-99-99';
    if (da !== db) return da < db ? -1 : 1;
    return a.sourceRow - b.sourceRow;
  });
  const releaseEntries: OrderEntry[] = releaseRows.map((row, index) => {
    const episodeId = episodeBuild.episodeIdByRow.get(row.sourceRow) ?? '';
    const entry = buildEpisodeOrderEntry(row, index, episodicSheetName, episodeId);
    entry.id = `entry-release-${String(index + 1).padStart(3, '0')}`;
    return entry;
  });
  // release order entries keep their own IDs; flags remain per raw row.

  // ----- Crossover events (derived only from workbook notes and split points) -----
  const findMultiverseRow = (predicate: (row: RawOrderRow) => boolean): RawOrderRow | undefined => parsed.multiverseRows.find(predicate);
  const findRowByTitleStart = (til: string, rangeStart?: number): RawOrderRow | undefined =>
    parsed.multiverseRows.find((row) => {
      if (!normalizeKey(row.titleRaw).startsWith(normalizeKey(til))) return false;
      if (rangeStart === undefined) return true;
      return row.episodeLabelRaw.includes(`Ep ${rangeStart}`);
    });

  const mv = (row: RawOrderRow | undefined): SourceRef => ({
    sourceId: SOURCE_ID,
    sheet: multiverseSheetName,
    row: row?.sourceRow,
  });
  const epRef = (workId: string, season: number, episode: number, label: string, certainty: 'explicit' | 'derived', refs: SourceRef[], optional = false): EventEpisodeRef => ({
    kind: 'episode',
    workId,
    seasonNumber: season,
    episodeNumber: episode,
    label,
    certainty,
    optional: optional || undefined,
    sourceRefs: refs,
  });
  const workRef = (workId: string, label: string, refs: SourceRef[], optional = false): EventEpisodeRef => ({
    kind: 'work',
    workId,
    label,
    certainty: 'explicit',
    optional: optional || undefined,
    sourceRefs: refs,
  });

  const rowFlashS1Split = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 1' && /Ep 1\s*-\s*8/.test(r.episodeLabelRaw));
  const rowArrowS3Split = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'arrow season 3' && /Ep 8\s*-\s*23/.test(r.episodeLabelRaw));
  const rowFlashS2Split = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 2' && /Ep 1\s*-\s*8/.test(r.episodeLabelRaw));
  const rowArrowS4Split = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'arrow season 4' && /Ep 8\s*-\s*23/.test(r.episodeLabelRaw));
  const rowSupergirlS1End = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'supergirl season 1' && /Ep 1\s*-\s*18/.test(r.episodeLabelRaw));
  const rowFlashS2Start = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 2' && /Ep 18\s*-\s*23/.test(r.episodeLabelRaw));
  const rowLegendsS2End = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'legends of tomorrow season 2' && /Ep 1\s*-\s*6/.test(r.episodeLabelRaw));
  const rowSupergirlS2End = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'supergirl season 2' && /Ep 1\s*-\s*8/.test(r.episodeLabelRaw));
  const rowFlashS3Ep8 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 3' && /Invasion/i.test(r.episodeLabelRaw));
  const rowArrowS5Ep8 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'arrow season 5' && /Invasion/i.test(r.episodeLabelRaw));
  const rowLegendsS2Start = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'legends of tomorrow season 2' && /Ep 7\s*-\s*17/.test(r.episodeLabelRaw));
  const rowSupergirlS2Lead = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'supergirl season 2' && /Lead up to Duet/i.test(r.notesRaw));
  const rowFlashS3Start = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 3' && /Ep 17\s*-\s*23/.test(r.episodeLabelRaw));
  const rowLegendsS3End = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'legends of tomorrow season 3' && /Ep 1\s*-\s*7/.test(r.episodeLabelRaw));
  const rowSupergirlS3Note = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'supergirl season 3' && /Earth-X/i.test(r.notesRaw));
  const rowArrowS6Ep8 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'arrow season 6' && /Ep 8$/.test(r.episodeLabelRaw));
  const rowFlashS4Ep8 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 4' && /Ep 8$/.test(r.episodeLabelRaw));
  const rowLegendsS3Start = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'legends of tomorrow season 3' && /Ep 8\s*-\s*18/.test(r.episodeLabelRaw));
  const rowSupergirlS4End = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'supergirl season 4' && /Ep 1\s*-\s*8/.test(r.episodeLabelRaw));
  const rowFlashS5Note = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 5' && /Elseworlds/i.test(r.notesRaw));
  const rowArrowS7Ep9 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'arrow season 7' && /Ep 9$/.test(r.episodeLabelRaw));
  const rowSupergirlS4Start = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'supergirl season 4' && /Ep 9\s*-\s*22/.test(r.episodeLabelRaw));
  const rowSupergirlS5Ep9 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'supergirl season 5' && /Ep 9$/.test(r.episodeLabelRaw));
  const rowCrisisComic = parsed.multiverseRows.find((r) => /Paragons Rising/i.test(r.titleRaw));
  const rowBatwomanS1Ep9 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'batwoman season 1' && /Ep 9$/.test(r.episodeLabelRaw));
  const rowFlashS6Ep9 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'the flash season 6' && /Ep 9$/.test(r.episodeLabelRaw));
  const rowArrowS8Ep8 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'arrow season 8' && /Ep 8$/.test(r.episodeLabelRaw));
  const rowLegendsS5Ep1 = parsed.multiverseRows.find((r) => normalizeKey(r.titleRaw) === 'legends of tomorrow season 5' && /Ep 1$/.test(r.episodeLabelRaw));
  const rowLegendsCrisisSpecial = parsed.episodicRows.find((r) => r.series === "DC's Legends of Tomorrow" && r.codeRaw === 'S05E0—');

  const eventSpecs: Array<{
    id: string;
    name: string;
    eraLabel: string;
    spoilerFreeDescription: string;
    note: string;
    items: EventEpisodeRef[];
    evidence: SourceRef[];
  }> = [
    {
      id: 'flash-vs-arrow',
      name: 'Flash vs Arrow',
      eraLabel: 'Year Three',
      spoilerFreeDescription: 'The first Arrowverse crossover flagged in the workbook. The Flash Season 1 is split at Episode 8 and Arrow Season 3 resumes at Episode 8.',
      note: 'The Flash S1E08 is flagged by the note "Flash vs Arrow crossover". Arrow S3E08 is derived from the point where the workbook splits Arrow Season 3.',
      items: [
        epRef('the-flash', 1, 8, 'The Flash S01E08', 'explicit', [mv(rowFlashS1Split)]),
        epRef('arrow', 3, 8, 'Arrow S03E08', 'derived', [mv(rowArrowS3Split)]),
      ],
      evidence: [mv(rowFlashS1Split), mv(rowArrowS3Split)],
    },
    {
      id: 'heroes-join-forces',
      name: 'Heroes Join Forces',
      eraLabel: 'Year Four',
      spoilerFreeDescription: 'A crossover flagged in Year Four. The workbook splits The Flash Season 2 at Episode 8 and Arrow Season 4 at Episode 8.',
      note: 'The Flash S2E08 carries the note "Heroes Join Forces crossover". Arrow S4E08 is derived from the range split.',
      items: [
        epRef('the-flash', 2, 8, 'The Flash S02E08', 'explicit', [mv(rowFlashS2Split)]),
        epRef('arrow', 4, 8, 'Arrow S04E08', 'derived', [mv(rowArrowS4Split)]),
      ],
      evidence: [mv(rowFlashS2Split), mv(rowArrowS4Split)],
    },
    {
      id: 'worlds-finest',
      name: "World's Finest",
      eraLabel: 'Year Four',
      spoilerFreeDescription: 'A crossover flagged in Year Four. The workbook ends Supergirl Season 1 at Episode 18 and resumes The Flash Season 2 at Episode 18.',
      note: 'Supergirl S1E18 carries the note "World\'s Finest crossover". The Flash S2E18 is derived from the range split.',
      items: [
        epRef('supergirl', 1, 18, 'Supergirl S01E18', 'explicit', [mv(rowSupergirlS1End)]),
        epRef('the-flash', 2, 18, 'The Flash S02E18', 'derived', [mv(rowFlashS2Start)]),
      ],
      evidence: [mv(rowSupergirlS1End), mv(rowFlashS2Start)],
    },
    {
      id: 'invasion',
      name: 'Invasion!',
      eraLabel: 'Year Five',
      spoilerFreeDescription: 'A four-series crossover sequence marked across The Flash Season 3, Arrow Season 5, Supergirl Season 2 and Legends of Tomorrow Season 2. Some episode numbers are explicit in the workbook and others are derived from its range splits.',
      note: 'The Flash S3E08 and Arrow S5E08 are explicitly labelled "(Invasion!)". Supergirl S2E08 and Legends S2E07 are derived from the workbook split points.',
      items: [
        epRef('supergirl', 2, 8, 'Supergirl S02E08', 'derived', [mv(rowSupergirlS2End)]),
        epRef('the-flash', 3, 8, 'The Flash S03E08', 'explicit', [mv(rowFlashS3Ep8)]),
        epRef('arrow', 5, 8, 'Arrow S05E08', 'explicit', [mv(rowArrowS5Ep8)]),
        epRef('legends-of-tomorrow', 2, 7, "DC's Legends of Tomorrow S02E07", 'derived', [mv(rowLegendsS2End), mv(rowLegendsS2Start)]),
      ],
      evidence: [mv(rowSupergirlS2End), mv(rowFlashS3Ep8), mv(rowArrowS5Ep8), mv(rowLegendsS2End), mv(rowLegendsS2Start)],
    },
    {
      id: 'duet',
      name: 'Duet',
      eraLabel: 'Year Five',
      spoilerFreeDescription: 'A crossover referenced by the workbook note "Lead up to Duet crossover". The specific episodes are derived from the Season 2 / Season 3 split points.',
      note: 'The workbook marks Supergirl Season 2, Episodes 9–16 as the lead-up to "Duet" and resumes The Flash Season 3 at Episode 17. Both crossover episodes are derived from those range boundaries.',
      items: [
        epRef('supergirl', 2, 16, 'Supergirl S02E16', 'derived', [mv(rowSupergirlS2Lead)]),
        epRef('the-flash', 3, 17, 'The Flash S03E17', 'derived', [mv(rowFlashS3Start)]),
      ],
      evidence: [mv(rowSupergirlS2Lead), mv(rowFlashS3Start)],
    },
    {
      id: 'crisis-on-earth-x',
      name: 'Crisis on Earth-X',
      eraLabel: 'Year Six',
      spoilerFreeDescription: 'A crossover flagged in Year Six across Supergirl Season 3, Arrow Season 6, The Flash Season 4 and Legends of Tomorrow Season 3.',
      note: 'Supergirl S3E08, Arrow S6E08 and The Flash S4E08 carry the "Crisis on Earth-X crossover" note. Legends S3E08 is derived from the split between Episodes 1–7 and 8–18.',
      items: [
        epRef('supergirl', 3, 8, 'Supergirl S03E08', 'explicit', [mv(rowSupergirlS3Note)]),
        epRef('arrow', 6, 8, 'Arrow S06E08', 'explicit', [mv(rowArrowS6Ep8)]),
        epRef('the-flash', 4, 8, 'The Flash S04E08', 'explicit', [mv(rowFlashS4Ep8)]),
        epRef('legends-of-tomorrow', 3, 8, "DC's Legends of Tomorrow S03E08", 'derived', [mv(rowLegendsS3End), mv(rowLegendsS3Start)]),
      ],
      evidence: [mv(rowLegendsS3End), mv(rowSupergirlS3Note), mv(rowArrowS6Ep8), mv(rowFlashS4Ep8), mv(rowLegendsS3Start)],
    },
    {
      id: 'elseworlds',
      name: 'Elseworlds',
      eraLabel: 'Year Seven',
      spoilerFreeDescription: 'A crossover flagged in Year Seven across The Flash Season 5, Arrow Season 7 and Supergirl Season 4.',
      note: 'The Flash S5E09 and Arrow S7E09 are explicitly noted as "Elseworlds crossover". Supergirl S4E09 is derived from the split between Episodes 1–8 and 9–22.',
      items: [
        epRef('the-flash', 5, 9, 'The Flash S05E09', 'explicit', [mv(rowFlashS5Note)]),
        epRef('arrow', 7, 9, 'Arrow S07E09', 'explicit', [mv(rowArrowS7Ep9)]),
        epRef('supergirl', 4, 9, 'Supergirl S04E09', 'derived', [mv(rowSupergirlS4End), mv(rowSupergirlS4Start)]),
      ],
      evidence: [mv(rowFlashS5Note), mv(rowArrowS7Ep9), mv(rowSupergirlS4End), mv(rowSupergirlS4Start)],
    },
    {
      id: 'crisis-on-infinite-earths',
      name: 'Crisis on Infinite Earths',
      eraLabel: 'Year Eight',
      spoilerFreeDescription: 'The Year Eight crossover sequence flagged across Supergirl, Batwoman, The Flash, Arrow and Legends of Tomorrow, with a comic-book tie-in listed in the workbook. Legends of Tomorrow S05E00 is also listed in the episodic sheet under the Crisis on Infinite Earths title.',
      note: 'Five episodes are flagged with "Crisis on Infinite Earths crossover" notes. The comic tie-in is listed in the workbook at row 74. Legends S05E00 is identified by its episodic title "Crisis on Infinite Earths: Part Five" and is included as part of the event; the comic is marked optional for completion.',
      items: [
        epRef('supergirl', 5, 9, 'Supergirl S05E09', 'explicit', [mv(rowSupergirlS5Ep9)]),
        epRef('batwoman', 1, 9, 'Batwoman S01E09', 'explicit', [mv(rowBatwomanS1Ep9)]),
        epRef('the-flash', 6, 9, 'The Flash S06E09', 'explicit', [mv(rowFlashS6Ep9)]),
        epRef('arrow', 8, 8, 'Arrow S08E08', 'explicit', [mv(rowArrowS8Ep8)]),
        epRef('legends-of-tomorrow', 5, 0, "DC's Legends of Tomorrow S05E00", 'explicit', [{ sourceId: SOURCE_ID, sheet: episodicSheetName, row: rowLegendsCrisisSpecial?.sourceRow }]),
        epRef('legends-of-tomorrow', 5, 1, "DC's Legends of Tomorrow S05E01", 'explicit', [mv(rowLegendsS5Ep1)]),
        workRef('crisis-paragons-rising-comic', 'Crisis on Infinite Earths: Paragons Rising (comic tie-in)', [mv(rowCrisisComic)], true),
      ],
      evidence: [
        mv(rowSupergirlS5Ep9),
        mv(rowCrisisComic),
        mv(rowBatwomanS1Ep9),
        mv(rowFlashS6Ep9),
        mv(rowArrowS8Ep8),
        mv(rowLegendsS5Ep1),
        { sourceId: SOURCE_ID, sheet: episodicSheetName, row: rowLegendsCrisisSpecial?.sourceRow },
      ],
    },
  ];

  const events: CrossoverEvent[] = eventSpecs.map((spec, index) => ({
    id: `event-${spec.id}`,
    franchiseId,
    name: spec.name,
    order: index + 1,
    spoilerFreeDescription: spec.spoilerFreeDescription,
    prerequisites: [
      'Complete the earlier Arrowverse entries in your chosen watch order before this event.',
      'Crossover episodes span multiple series; watching each series up to its split point in the workbook avoids spoilers.',
    ],
    certainty: 'editorial',
    evidence: spec.evidence.filter((ref) => ref.row !== undefined),
    items: spec.items,
    eraLabel: spec.eraLabel,
    note: spec.note,
  }));

  // Crossover viewing order (derived from events, preserving event sequence)
  const crossoverEntries: OrderEntry[] = [];
  const seenCrossoverKeys = new Set<string>();
  let crossoverPosition = 0;
  for (const event of events) {
    for (const item of event.items) {
      const key = item.kind === 'episode' ? `${item.workId}-s${item.seasonNumber}e${item.episodeNumber}` : item.workId;
      if (seenCrossoverKeys.has(key)) continue;
      seenCrossoverKeys.add(key);
      crossoverPosition += 1;
      const eraId = ensureEra(event.eraLabel ?? 'Crossover');
      const work = works.get(item.workId);
      const yearLabel = event.eraLabel ?? 'Crossover';
      if (item.kind === 'episode') {
        crossoverEntries.push({
          id: `entry-crossover-${String(crossoverPosition).padStart(3, '0')}`,
          position: crossoverPosition,
          entryKind: 'single-episode',
          yearLabel,
          yearInherited: false,
          eraId,
          workId: item.workId,
          workTitleRaw: work?.title ?? item.workId,
          productionTypeRaw: 'Series',
          seasonNumber: item.seasonNumber,
          episodeStart: item.episodeNumber,
          episodeEnd: item.episodeNumber,
          episodeId: `${item.workId}-s${String(item.seasonNumber).padStart(2, '0')}e${String(item.episodeNumber).padStart(2, '0')}`,
          episodeLabelRaw: item.label,
          note: event.name,
          sourceSheet: item.sourceRefs[0]?.sheet ?? multiverseSheetName,
          sourceRow: item.sourceRefs[0]?.row ?? 0,
          certainty: item.certainty === 'explicit' ? 'editorial' : 'derived',
          flags: item.certainty === 'derived' ? ['DERIVED_FROM_WORKBOOK_SPLIT'] : [],
        });
      } else {
        crossoverEntries.push({
          id: `entry-crossover-${String(crossoverPosition).padStart(3, '0')}`,
          position: crossoverPosition,
          entryKind: 'comic-issue-range',
          yearLabel,
          yearInherited: false,
          eraId,
          workId: item.workId,
          workTitleRaw: work?.title ?? item.workId,
          productionTypeRaw: 'Comic Book',
          issueStart: 1,
          issueEnd: 6,
          episodeLabelRaw: 'Crisis on Infinite Earths: Paragons Rising',
          note: `${event.name} — optional tie-in comic`,
          sourceSheet: item.sourceRefs[0]?.sheet ?? multiverseSheetName,
          sourceRow: item.sourceRefs[0]?.row ?? 0,
          certainty: 'editorial',
          flags: ['OPTIONAL_EVENT_TIE_IN'],
        });
      }
    }
  }

  // Ensure crossover-only era exists (e.g. if event era not in orders) while preserving order.
  const finalEras = [...eras];
  for (const entry of crossoverEntries) {
    if (entry.eraId && !finalEras.some((era) => era.id === entry.eraId)) {
      const era = erasMap.get(entry.eraId);
      if (era) finalEras.push({ ...era, order: finalEras.length });
    }
  }

  // ----- Orders -----
  const recommendedMode: TimelineModeConfig = {
    key: 'recommended',
    label: 'Recommended Watch Order',
    description: 'Curated Arrowverse watch order from the "Arrowverse Watch Order Only" sheet. Kept separate from the complete multiverse order.',
    enabled: true,
    level: 'beginner',
    orderId: 'order-recommended',
    sourceSheet: watchSheetName,
  };
  const modes: TimelineModeConfig[] = [
    recommendedMode,
    {
      key: 'complete-multiverse',
      label: 'Complete Multiverse Order',
      description: 'Every row from the "Arrowverse Multiverse Order" sheet in source order, including legacy productions, comics, DCEU films and adjacent DC titles.',
      enabled: true,
      level: 'complete',
      orderId: 'order-complete-multiverse',
      sourceSheet: multiverseSheetName,
    },
    {
      key: 'crossover',
      label: 'Crossover Order',
      description: 'A derived viewing order containing only the crossover episodes and tie-ins identified from workbook notes and range splits.',
      enabled: true,
      level: 'complete',
      orderId: 'order-crossover',
      note: 'Derived from the Crossover Explorer events. Items are marked explicit or derived on each event.',
    },
    {
      key: 'episodic',
      label: 'Episodic Release Order',
      description: 'Episode-level rows from the "EPISODIC RELEASE ORDER" sheet in their original spreadsheet order.',
      enabled: true,
      level: 'complete',
      orderId: 'order-episodic',
      sourceSheet: episodicSheetName,
    },
    {
      key: 'release',
      label: 'Release Order',
      description: 'Episodic rows sorted by original air date. Rows without an air date are placed after dated rows in source order. The source sequence already matches airdate order.',
      enabled: true,
      level: 'complete',
      orderId: 'order-release',
      sourceSheet: episodicSheetName,
      note: 'Derived from the same episode dataset as Episodic Release Order; no episodes are added.',
    },
  ];

  const orders: WatchOrder[] = [
    {
      id: 'order-recommended',
      franchiseId,
      modeKey: 'recommended',
      name: 'Arrowverse Watch Order Only',
      description: 'Curated watch order from the "Arrowverse Watch Order Only" sheet. This is a separate curated order and is not merged with the Complete Multiverse Order.',
      orderKind: 'curated',
      level: 'beginner',
      sourceSheet: watchSheetName,
      createdAt: now,
      updatedAt: now,
      certainty: 'editorial',
      note: 'Year labels are forward-filled for indexing when the source Year cell is blank; the yearInherited flag on each entry records where this happened.',
      entries: watchBuilt.entries,
    },
    {
      id: 'order-complete-multiverse',
      franchiseId,
      modeKey: 'complete-multiverse',
      name: 'Arrowverse Multiverse Order',
      description: 'Complete multiverse order from the "Arrowverse Multiverse Order" sheet. Includes legacy DC productions, comics, DCEU films, adjacent DC series and notes that are not present in the Watch Order Only sheet.',
      orderKind: 'curated',
      level: 'complete',
      sourceSheet: multiverseSheetName,
      createdAt: now,
      updatedAt: now,
      certainty: 'editorial',
      note: 'Year labels are forward-filled for indexing when the source Year cell is blank. Editorial note rows are preserved as non-watchable entries.',
      entries: multiverseBuilt.entries,
    },
    {
      id: 'order-episodic',
      franchiseId,
      modeKey: 'episodic',
      name: 'Episodic Release Order',
      description: 'Episode rows from the "EPISODIC RELEASE ORDER" sheet, preserving the source spreadsheet order and source row references. Episode-level data exists only for the 11 series listed in this sheet.',
      orderKind: 'episodic',
      level: 'complete',
      sourceSheet: episodicSheetName,
      createdAt: now,
      updatedAt: now,
      certainty: 'release',
      note: 'The source column is blank on all episode rows except the header; no external source was invented to fill it.',
      entries: episodicEntries,
    },
    {
      id: 'order-release',
      franchiseId,
      modeKey: 'release',
      name: 'Release Order (Derived)',
      description: 'Derived from the Episodic Release Order sheet by sorting rows by original air date. Rows without an air date follow dated rows in source order. In this workbook, the source order already follows airdate order, so the sequence matches the Episodic order.',
      orderKind: 'derived',
      level: 'complete',
      sourceSheet: episodicSheetName,
      createdAt: now,
      updatedAt: now,
      certainty: 'release',
      note: 'Release dates come from the Episodic Release Order sheet. Nine rows (Superman & Lois Season 4, Episodes 2–10) have no episode title or air date in the source.',
      entries: releaseEntries,
    },
    {
      id: 'order-crossover',
      franchiseId,
      modeKey: 'crossover',
      name: 'Crossover Order (Derived)',
      description: 'Derived sequence of crossover episodes and tie-ins, ordered by the eight crossover events documented in the workbook notes and range splits.',
      orderKind: 'derived',
      level: 'complete',
      sourceSheet: multiverseSheetName,
      createdAt: now,
      updatedAt: now,
      certainty: 'derived',
      note: 'Explicit entries come from workbook notes. Derived entries are identified from the points where the workbook splits an episode range.',
      entries: crossoverEntries,
    },
  ];

  // ----- Characters (title-level associations only) -----
  const characterSpecs: Array<{ id: string; name: string; alias: string; match: (work: Work) => boolean; description: string }> = [
    {
      id: 'superman',
      name: 'Superman',
      alias: 'Clark Kent / Kal-El',
      match: (work) => /superman/i.test(work.title),
      description: 'Title-level association: productions whose workbook title contains "Superman". The source workbook has no episode-level character appearance index.',
    },
    {
      id: 'batman',
      name: 'Batman',
      alias: 'Bruce Wayne',
      match: (work) => /batman/i.test(work.title),
      description: 'Title-level association: productions whose workbook title contains "Batman". The source workbook has no episode-level character appearance index.',
    },
    {
      id: 'the-flash',
      name: 'The Flash',
      alias: 'Speedster legacy',
      match: (work) => /the flash/i.test(work.title),
      description: 'Title-level association: productions whose workbook title contains "The Flash". The source workbook has no episode-level character appearance index.',
    },
    {
      id: 'green-arrow',
      name: 'Green Arrow',
      alias: 'Arrow',
      match: (work) => /^arrow\b/i.test(work.title),
      description: 'Title-level association: productions whose workbook title begins with "Arrow". The source workbook has no episode-level character appearance index.',
    },
  ];
  const characters: Character[] = characterSpecs.map((spec) => {
    const matched = Array.from(works.values()).filter((work) => spec.match(work));
    return {
      id: `char-${spec.id}`,
      franchiseId,
      name: spec.name,
      alias: spec.alias,
      description: spec.description,
      workIds: matched.map((work) => work.id),
      certainty: 'derived',
      evidence: matched.map((work) => `Workbook title match: "${work.title}"`),
      sourceRefs: matched.flatMap((work) => work.sourceRefs.slice(0, 2)),
    };
  });

  // ----- Relationships, fractures -----
  const relationships: Relationship[] = [
    {
      id: 'rel-sm-lois-bridge',
      franchiseId,
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.supermanLois,
      type: 'bridge',
      label: 'Superman & Lois Season 1',
      description: 'Season 1 of Superman & Lois was initially connected to the Arrowverse Earth-Prime continuity, per the workbook note on the Season 1 row.',
      certainty: 'editorial',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 85 },
        { sourceId: SOURCE_ID, sheet: watchSheetName, row: 71 },
      ],
    },
    {
      id: 'rel-sm-lois-split',
      franchiseId,
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.supermanLois,
      type: 'split',
      label: 'Separate Earth from Season 2',
      description: 'The workbook notes that from Season 2, Superman & Lois is separate from the Arrowverse Earth-Prime Earth.',
      certainty: 'editorial',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 94 },
        { sourceId: SOURCE_ID, sheet: watchSheetName, row: 80 },
      ],
    },
    {
      id: 'rel-dceu-alternate',
      franchiseId,
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.dceu,
      type: 'alternate',
      label: 'Multiverse placement only',
      description: 'The workbook places DCEU films inside the Complete Multiverse Order at "Anytime during Year Six and Seven" and "Anytime after Year Eight" but does not describe an in-universe crossover with Earth-Prime. Treat as an alternate film universe in the multiverse sequence.',
      certainty: 'unconfirmed',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 54 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 104 },
      ],
    },
    {
      id: 'rel-dc-adjacent',
      franchiseId,
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.dcAdjacent,
      type: 'disputed',
      label: 'Adjacent DC productions',
      description: 'Listed under "Anytime after Year Eight" in the Complete Multiverse Order. The workbook gives no Earth designation or continuity tie; the connection is unconfirmed.',
      certainty: 'unconfirmed',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 98 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 103 },
      ],
    },
    {
      id: 'rel-legacy',
      franchiseId,
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.legacy,
      type: 'legacy',
      label: 'Year Zero legacy productions',
      description: 'Legacy productions placed before Year One. The workbook does not state direct continuity links to Earth-Prime; shown as a legacy branch.',
      certainty: 'unconfirmed',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 2 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 13 },
      ],
    },
    {
      id: 'rel-unclassified',
      franchiseId,
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.unclassified,
      type: 'disputed',
      label: 'Continuity unspecified',
      description: 'Freedom Fighters: The Ray is in the Episodic Release Order sheet but not in either Arrowverse order sheet. No universe link is asserted by the workbook.',
      certainty: 'unconfirmed',
      sourceRefs: [{ sourceId: SOURCE_ID, sheet: episodicSheetName, row: 321 }],
    },
  ];

  const fractures: Fracture[] = [
    {
      id: 'fracture-sm-lois-bridge',
      franchiseId,
      title: 'Superman & Lois Season 1 bridge',
      type: 'bridge',
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.supermanLois,
      eraLabel: 'Anytime after Year Eight',
      description: 'Superman & Lois Season 1 is linked to the Arrowverse Earth-Prime cycle. The workbook note on the Season 1 row says it "was initially connected to the Arrowverse".',
      certainty: 'editorial',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 85 },
        { sourceId: SOURCE_ID, sheet: watchSheetName, row: 71 },
      ],
    },
    {
      id: 'fracture-sm-lois-split',
      franchiseId,
      title: 'Superman & Lois Earth split',
      type: 'split',
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.supermanLois,
      eraLabel: 'Anytime after Year Eight',
      description: 'From Season 2, the workbook places Superman & Lois on a separate Earth from Arrowverse Earth-Prime. Seasons 2–4 are indexed on the separate Earth.',
      certainty: 'editorial',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 94 },
        { sourceId: SOURCE_ID, sheet: watchSheetName, row: 80 },
      ],
    },
    {
      id: 'fracture-crisis-nexus',
      franchiseId,
      title: 'Crisis on Infinite Earths nexus',
      type: 'crossover-nexus',
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      eraLabel: 'Year Eight',
      description: 'The workbook marks Crisis on Infinite Earths as a five-series crossover with a comic tie-in. It does not document specific universe mergers or timeline rewrites, so this chart shows the crossover nexus only.',
      certainty: 'editorial',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 73 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 78 },
        { sourceId: SOURCE_ID, sheet: episodicSheetName, row: 540 },
      ],
    },
    {
      id: 'fracture-legacy-branch',
      franchiseId,
      title: 'Legacy DC branch (Year Zero)',
      type: 'alternate-branch',
      fromUniverseId: UNIVERSE_IDS.earthPrime,
      toUniverseId: UNIVERSE_IDS.legacy,
      eraLabel: 'Year Zero',
      description: 'Legacy DC productions appear before Year One in the Complete Multiverse Order. The workbook does not specify direct continuity links, so this is shown as an unconfirmed legacy branch.',
      certainty: 'unconfirmed',
      sourceRefs: [
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 2 },
        { sourceId: SOURCE_ID, sheet: multiverseSheetName, row: 13 },
      ],
    },
  ];

  // Info anomaly for unclassified series placement
  addAnomaly({
    severity: 'info',
    code: 'CONTINUITY_NOT_IN_ORDER_SHEETS',
    message: 'Freedom Fighters: The Ray has episode rows but no placement in either Arrowverse order sheet.',
    detail: 'Indexed in the Unspecified Continuity universe; its 12 episode rows are available in Episodic and Release orders. No universe link was invented.',
    sourceSheet: episodicSheetName,
    sourceRow: 321,
    workId: 'freedom-fighters-the-ray',
  });

  // Sort anomalies: errors, warnings, info then sheet/row.
  const severityRank: Record<AuditAnomaly['severity'], number> = { error: 0, warning: 1, info: 2 };
  anomalyList.sort((a, b) => {
    const s = severityRank[a.severity] - severityRank[b.severity];
    if (s !== 0) return s;
    return (a.sourceRow ?? 0) - (b.sourceRow ?? 0);
  });
  anomalyList.forEach((anomaly, index) => {
    anomaly.id = `anom-${String(index + 1).padStart(3, '0')}`;
  });

  const franchise: Franchise = {
    id: franchiseId,
    slug: 'arrowverse',
    name: 'Arrowverse',
    shortName: 'Arrowverse',
    tagline: 'The DC television multiverse, mapped in order.',
    description:
      'From Year Zero legacy productions to the Flash Season 9 finale and the wider multiverse: explore the complete multiverse order, the separate curated watch order, episode-level release order, crossovers and continuity branches. The first franchise in the ChronoFlock engine.',
    accent: '#28d58a',
    accent2: '#ffb454',
    tint: '#0d2b22',
    status: 'published',
    featured: true,
    publishedAt: now,
    updatedAt: now,
    eraLabel: 'Year bands',
    universeLabel: 'Earths & continuities',
    continuityNote:
      'Arrowverse is the first published franchise. Orders are kept separate: Complete Multiverse Order, Recommended Watch Order, Episodic Release Order and derived orders never merge source sheets. Editorial continuity groupings (DCEU, adjacent DC, legacy DC) are flagged unconfirmed.',
    modes,
    sourceIds: [SOURCE_ID],
    coverWorkIds: ['arrow', 'the-flash', 'supergirl', 'legends-of-tomorrow', 'the-flash-2023', 'batman-v-superman'],
    createdAt: now,
  };

  const episodeList = Array.from(allEpisodes.values()).sort((a, b) => {
    if (a.workId !== b.workId) return a.workId.localeCompare(b.workId);
    if (a.seasonNumber !== b.seasonNumber) return a.seasonNumber - b.seasonNumber;
    return a.episodeNumber - b.episodeNumber;
  });

  const countAnomaliesBySeverity = (severity: AuditAnomaly['severity']) => anomalyList.filter((a) => a.severity === severity).length;
  const missingAirDates = episodeList.filter((e) => !e.airDate).length;
  const missingEpisodeNames = episodeList.filter((e) => !e.title).length;
  const malformedCodeCount = episodeList.filter((e) => e.flags.includes('MALFORMED_EPISODE_CODE')).length;

  const audit: AuditSummary = {
    generatedAt: now,
    sourceUrl: SOURCE_URL,
    sheets: [
      {
        name: multiverseSheetName,
        dataRows: parsed.multiverseRows.length,
        populatedRows: parsed.multiverseRows.length,
        columns: sheets.multiverse.headers,
        notes: [
          'Header row 1: Year, Title, Series/Film, Episode Numbers, Notes.',
          'Blank Year cells are forward-filled for indexing; 101 data rows inherit the preceding Year label.',
          'Rows 85 and 94 have a blank Series/Film cell; the type is inferred as series and flagged.',
          'Row 122 is an editorial note stored in the Title column and is preserved as a non-watchable entry.',
          'Blank rows 86–87, 95–97 and 121 contain no data.',
        ],
      },
      {
        name: watchSheetName,
        dataRows: parsed.watchOnlyRows.length,
        populatedRows: parsed.watchOnlyRows.length,
        columns: sheets.watchOnly.headers,
        notes: [
          'Header row 1: Year, Title, Series/Film, Episode Numbers, Notes.',
          'A separate curated watch order; not merged with the multiverse sheet.',
          'Blank Year cells are forward-filled for indexing; 71 data rows inherit the preceding Year label.',
          'Rows 71 and 80 have a blank Series/Film cell; the type is inferred as series and flagged.',
          'Row 91 is an editorial note stored in the Title column and is preserved as a non-watchable entry.',
        ],
      },
      {
        name: episodicSheetName,
        dataRows: parsed.episodicRows.length,
        populatedRows: parsed.episodicRows.length,
        columns: sheets.episodic.headers,
        notes: [
          'Header row 1: #, Series, Episode, Name, Original Air Date, Source. The first header is "#" in the sheet (documented as "Number").',
          'Original air dates are Excel date serials and were converted to ISO dates; every dated row is in non-decreasing airdate order.',
          'Source column is blank on all 830 data rows.',
          '9 rows have no episode name and no air date (Superman & Lois Season 4, Episodes 2–10).',
          'Legends of Tomorrow S05E0— has a malformed code; parsed as S05E00 with the raw code preserved.',
          'Stargirl Season 1 repeats S01E08, S01E12 and S01E13 with alternate title punctuation and the same air dates. Both rows are preserved in Episodic Order; one canonical episode record is kept. S01E11 is absent from the sheet.',
        ],
      },
    ],
    counts: {
      multiverseRows: parsed.multiverseRows.length,
      watchOrderRows: parsed.watchOnlyRows.length,
      episodicRows: parsed.episodicRows.length,
      canonicalEpisodes: episodeList.length,
      duplicateEpisodeRows: episodeBuild.duplicateRows.length,
      works: works.size,
      seasons: seasonsMap.size,
      yearsInferred: multiverseBuilt.inferred + watchBuilt.inferred,
      missingAirDates,
      missingEpisodeNames,
      malformedEpisodeCodes: malformedCodeCount,
      anomaliesOpen: anomalyList.filter((a) => a.status === 'open').length,
      anomaliesTotal: anomalyList.length,
      anomaliesBySeverity: {
        error: countAnomaliesBySeverity('error'),
        warning: countAnomaliesBySeverity('warning'),
        info: countAnomaliesBySeverity('info'),
      },
    },
    coverageNotes: [
      'Episodic Release Order has episode-level rows for 11 series: Arrow, The Flash, Constantine, Vixen, Supergirl, DC\'s Legends of Tomorrow, Freedom Fighters: The Ray, Black Lightning, Batwoman, Stargirl and Superman & Lois.',
      'Complete Multiverse Order also references legacy DC productions, DCEU films, comics and adjacent DC series that have no episode rows in the workbook. No episodes, release dates or character appearances were invented for those titles.',
      'Vixen has 12 episode rows in the Episodic sheet but is not listed in either Arrowverse order sheet; Vixen: The Movie is listed in Year Three of both orders.',
      'Stargirl is listed under "Anytime after Year Eight" in the Complete Multiverse Order and has episode rows in the Episodic sheet; it is not part of the Watch Order Only sheet.',
      'Superman & Lois Season 1 is tied to Earth-Prime in the workbook notes, while Seasons 2–4 are described as a separate Earth. The episode rows are not merged into the Arrowverse Earth-Prime yearly cycle.',
      'Year labels such as "Year Zero" through "Year Eleven" are narrative bands from the workbook, not calendar years. "Anytime during Year Six and Seven" and "Anytime after Year Eight" are preserved as written.',
      'Continuity labels for DCEU films, adjacent DC productions, legacy DC productions and Unspecified Continuity are editorial groupings used for navigation; the workbook does not assign Earth numbers to them.',
      'No episodes or airdates were fetched from outside the workbook for this seed. Artwork is sourced separately and credited on the Sources and Credits page.',
    ],
  };

  return {
    schemaVersion: 1,
    generatedAt: now,
    appName: 'FlockSaga',
    tagline: 'Every Universe. Every Timeline. In Order.',
    franchises: [franchise],
    universes,
    continuities,
    eras: finalEras,
    works: Array.from(works.values()),
    seasons: Array.from(seasonsMap.values()),
    episodes: episodeList,
    characters,
    events,
    relationships,
    fractures,
    orders,
    sources,
    anomalies: anomalyList,
    audit,
    importHistory: [],
    revisions: [],
  };
}

export function summarizeCatalog(catalog: Catalog): string {
  return `${catalog.franchises.length} franchise(s) · ${catalog.works.length} works · ${catalog.episodes.length} episodes · ${catalog.orders.length} orders`;
}
