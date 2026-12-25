import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArrowverseWorkbook } from '../src/lib/importPipeline';
import { buildArrowverseCatalog, SOURCE_URL, summarizeCatalog, type PosterMap } from '../src/lib/arrowverseSeed';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const workbookPath = process.env.ARROWVERSE_WORKBOOK
  ? resolve(process.cwd(), process.env.ARROWVERSE_WORKBOOK)
  : resolve(root, 'data-source/team-flocks-arrowverse-workbook.xlsx');
const postersPath = resolve(root, 'src/data/posters.json');
const outputPath = resolve(root, 'src/data/arrowverse.seed.json');

if (!existsSync(workbookPath)) {
  console.error(`Workbook not found at ${workbookPath}`);
  process.exit(1);
}

const buffer = readFileSync(workbookPath);
const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
const parsed = parseArrowverseWorkbook(arrayBuffer as ArrayBuffer);
if (parsed.headerIssues.length) {
  console.warn('Header issues:', parsed.headerIssues);
}
let posters: PosterMap = {};
if (existsSync(postersPath)) {
  posters = JSON.parse(readFileSync(postersPath, 'utf8')) as PosterMap;
}
const catalog = buildArrowverseCatalog(parsed, posters);
catalog.sources = catalog.sources.map((source) =>
  source.id === 'src-team-flocks-arrowverse'
    ? {
        ...source,
        url: SOURCE_URL,
        notes: `${source.notes} Local snapshot: data-source/team-flocks-arrowverse-workbook.xlsx. Re-import with "npm run seed:arrowverse".`,
      }
    : source,
);
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, JSON.stringify(catalog));

const audit = catalog.audit;
console.log(`Built Arrowverse seed: ${summarizeCatalog(catalog)}`);
console.log(`Rows — multiverse: ${audit.counts.multiverseRows}, watch-only: ${audit.counts.watchOrderRows}, episodic: ${audit.counts.episodicRows}`);
console.log(`Canonical episodes: ${audit.counts.canonicalEpisodes} (duplicate rows kept in order: ${audit.counts.duplicateEpisodeRows})`);
console.log(`Years inherited: ${audit.counts.yearsInferred}; missing airdates: ${audit.counts.missingAirDates}; missing episode names: ${audit.counts.missingEpisodeNames}`);
console.log(`Anomalies: ${audit.counts.anomaliesTotal} (error ${audit.counts.anomaliesBySeverity.error}, warning ${audit.counts.anomaliesBySeverity.warning}, info ${audit.counts.anomaliesBySeverity.info})`);
console.log(`Wrote ${outputPath}`);
