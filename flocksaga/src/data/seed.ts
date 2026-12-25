import arrowverseSeed from './arrowverse.seed.json';
import type { Catalog, Franchise } from '../types';

const baseCatalog = arrowverseSeed as unknown as Catalog;

interface UpcomingTemplate {
  slug: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  accent: string;
  accent2: string;
  tint: string;
  eraLabel: string;
  universeLabel: string;
}

export const UPCOMING_FRANCHISES: UpcomingTemplate[] = [
  {
    slug: 'marvel-cinematic-universe',
    name: 'Marvel Cinematic Universe',
    shortName: 'MCU',
    tagline: 'Phases, Sagas and the Sacred Timeline.',
    description: 'The MCU timeline engine is ready for phases, sagas, release order and character orders. No timeline data has been imported yet.',
    accent: '#e23636',
    accent2: '#f0b323',
    tint: '#2a1114',
    eraLabel: 'Phases & Sagas',
    universeLabel: 'Earths & branches',
  },
  {
    slug: 'star-wars',
    name: 'Star Wars',
    shortName: 'Star Wars',
    tagline: 'Every era, from the High Republic to the New Republic.',
    description: 'Historical eras, films, series and canon tiers are supported by the franchise engine. Data import pending.',
    accent: '#f2c94c',
    accent2: '#4ea8de',
    tint: '#231d0d',
    eraLabel: 'Historical eras',
    universeLabel: 'Canon & Legends',
  },
  {
    slug: 'dc-universe',
    name: 'DC Universe',
    shortName: 'DCU',
    tagline: 'Chapters of the new DC continuity.',
    description: 'Chapter-based ordering and continuity branches. Data import pending.',
    accent: '#3d7dff',
    accent2: '#f5c542',
    tint: '#0f1a33',
    eraLabel: 'Chapters',
    universeLabel: 'Continuities',
  },
  {
    slug: 'wizarding-world',
    name: 'Wizarding World',
    shortName: 'Wizarding World',
    tagline: 'Every film and era in the wizarding chronology.',
    description: 'Film and era timelines. Data import pending.',
    accent: '#c9a227',
    accent2: '#7b5cff',
    tint: '#201a0d',
    eraLabel: 'Eras',
    universeLabel: 'Continuities',
  },
  {
    slug: 'middle-earth',
    name: 'Middle-earth',
    shortName: 'Middle-earth',
    tagline: 'Ages of a legendarium.',
    description: 'Age-based timelines for film and television adaptations. Data import pending.',
    accent: '#d4a373',
    accent2: '#8ecae6',
    tint: '#211810',
    eraLabel: 'Ages',
    universeLabel: 'Adaptations',
  },
  {
    slug: 'monsterverse',
    name: 'MonsterVerse',
    shortName: 'MonsterVerse',
    tagline: 'Titans, timelines and connected films.',
    description: 'Release, chronological and era timelines. Data import pending.',
    accent: '#ff5d5d',
    accent2: '#f2c14e',
    tint: '#281212',
    eraLabel: 'Eras',
    universeLabel: 'Earth',
  },
  {
    slug: 'james-bond',
    name: 'James Bond',
    shortName: '007',
    tagline: 'Every era of 007.',
    description: 'Release order, actor eras and chronological groupings. Data import pending.',
    accent: '#d90429',
    accent2: '#edf2f4',
    tint: '#260d13',
    eraLabel: 'Actor eras',
    universeLabel: 'Continuities',
  },
  {
    slug: 'star-trek',
    name: 'Star Trek',
    shortName: 'Star Trek',
    tagline: 'Series, films and stardates.',
    description: 'Era, release and chronological orders. Data import pending.',
    accent: '#3a86ff',
    accent2: '#ffbe0b',
    tint: '#0c1830',
    eraLabel: 'Eras',
    universeLabel: 'Timelines',
  },
  {
    slug: 'x-men-universe',
    name: 'X-Men Universe',
    shortName: 'X-Men',
    tagline: 'Mutant timelines and branching futures.',
    description: 'Branching timelines and alternate continuities. Data import pending.',
    accent: '#f4c542',
    accent2: '#4e6bff',
    tint: '#211d0d',
    eraLabel: 'Eras',
    universeLabel: 'Timelines',
  },
  {
    slug: 'the-walking-dead',
    name: 'The Walking Dead',
    shortName: 'TWD',
    tagline: 'Every series in one outbreak chronology.',
    description: 'Interconnected series timelines and character orders. Data import pending.',
    accent: '#c1440e',
    accent2: '#7f9c6e',
    tint: '#24120b',
    eraLabel: 'Seasons',
    universeLabel: 'Continuities',
  },
  {
    slug: 'transformers',
    name: 'Transformers',
    shortName: 'Transformers',
    tagline: 'Live-action, animated and reboot timelines.',
    description: 'Separate continuity timelines. Data import pending.',
    accent: '#ff7a00',
    accent2: '#3a86ff',
    tint: '#26160a',
    eraLabel: 'Eras',
    universeLabel: 'Continuities',
  },
  {
    slug: 'jurassic-park',
    name: 'Jurassic Park',
    shortName: 'Jurassic',
    tagline: 'Films, eras and canon.',
    description: 'Release and chronological timelines. Data import pending.',
    accent: '#d9480f',
    accent2: '#ffd43b',
    tint: '#25140b',
    eraLabel: 'Eras',
    universeLabel: 'Canon',
  },
  {
    slug: 'fast-and-furious',
    name: 'Fast & Furious',
    shortName: 'Fast',
    tagline: 'The saga in story order.',
    description: 'Release and chronological timelines. Data import pending.',
    accent: '#e63946',
    accent2: '#f1faee',
    tint: '#261013',
    eraLabel: 'Sagas',
    universeLabel: 'Continuity',
  },
  {
    slug: 'alien-and-predator',
    name: 'Alien & Predator',
    shortName: 'Alien & Predator',
    tagline: 'Two franchises, one expanded timeline.',
    description: 'Independent and crossover timelines. Data import pending.',
    accent: '#70e000',
    accent2: '#ff595e',
    tint: '#111f0d',
    eraLabel: 'Eras',
    universeLabel: 'Timelines',
  },
  {
    slug: 'sony-spider-man-universe',
    name: 'Sony Spider-Man Universe',
    shortName: 'SSU',
    tagline: 'Spider-Man films and connected characters.',
    description: 'Multiple Spider-Man film continuities. Data import pending.',
    accent: '#e5383b',
    accent2: '#4361ee',
    tint: '#271013',
    eraLabel: 'Eras',
    universeLabel: 'Earths',
  },
];

const upcomingFranchises: Franchise[] = UPCOMING_FRANCHISES.map((item) => ({
  id: item.slug,
  slug: item.slug,
  name: item.name,
  shortName: item.shortName,
  tagline: item.tagline,
  description: item.description,
  accent: item.accent,
  accent2: item.accent2,
  tint: item.tint,
  status: 'upcoming' as const,
  featured: false,
  updatedAt: baseCatalog.generatedAt,
  eraLabel: item.eraLabel,
  universeLabel: item.universeLabel,
  continuityNote: 'Upcoming franchise — no timeline dataset has been imported yet. The franchise engine is ready for data.',
  modes: [],
  sourceIds: [],
  coverWorkIds: [],
  createdAt: baseCatalog.generatedAt,
}));

export const SEED_CATALOG: Catalog = {
  ...baseCatalog,
  franchises: [...baseCatalog.franchises, ...upcomingFranchises],
};

export const ARROWVERSE_FRANCHISE = SEED_CATALOG.franchises[0];

export function cloneCatalog(catalog: Catalog): Catalog {
  return JSON.parse(JSON.stringify(catalog)) as Catalog;
}
