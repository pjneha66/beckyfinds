import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  gridWorkbookFromText,
  inferColumnMapping,
  mappingToEpisodeRows,
  mappingToOrderRows,
  normalizeAirDate,
  parseArrowverseWorkbook,
  parseEpisodeCode,
  parseEpisodeRangeLabel,
  parseIssueRangeLabel,
  EPISODE_FIELDS,
  ORDER_FIELDS,
} from '../src/lib/importPipeline';

function loadWorkbook() {
  const buffer = readFileSync(resolve(process.cwd(), 'data-source/team-flocks-arrowverse-workbook.xlsx'));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

describe('workbook parsing', () => {
  const parsed = parseArrowverseWorkbook(loadWorkbook());

  it('reads the three sheets by name with exact data row counts', () => {
    expect(parsed.sheets.multiverse.name).toBe('Arrowverse Multiverse Order');
    expect(parsed.sheets.watchOnly.name).toBe('Arrowverse Watch Order Only');
    expect(parsed.sheets.episodic.name).toBe('EPISODIC RELEASE ORDER');
    expect(parsed.multiverseRows).toHaveLength(115);
    expect(parsed.watchOnlyRows).toHaveLength(84);
    expect(parsed.episodicRows).toHaveLength(830);
    expect(parsed.headerIssues).toEqual([]);
  });

  it('preserves source row numbers across blank rows', () => {
    const row85 = parsed.multiverseRows.find((row) => row.sourceRow === 85);
    expect(row85?.titleRaw).toBe('Superman & Lois (Season 1 )');
    expect(row85?.typeRaw).toBe('');
    const row94 = parsed.multiverseRows.find((row) => row.sourceRow === 94);
    expect(row94?.titleRaw).toBe('Superman & Lois (Season 2 - 4)');
    const row122 = parsed.multiverseRows.find((row) => row.sourceRow === 122);
    expect(row122?.titleRaw).toContain('currently set to end');
    expect(parsed.episodicRows[0].sourceRow).toBe(2);
    expect(parsed.episodicRows[parsed.episodicRows.length - 1].sourceRow).toBe(831);
  });

  it('converts Excel serial airdates and preserves missing dates without inventing values', () => {
    expect(parsed.episodicRows[0].airDate).toBe('2012-10-10');
    const missing = parsed.episodicRows.filter((row) => !row.airDate);
    expect(missing).toHaveLength(9);
    expect(missing.every((row) => row.airDateRaw === '')).toBe(true);
    expect(missing.every((row) => row.series === 'Superman & Lois')).toBe(true);
    expect(missing.map((row) => row.codeRaw)).toEqual(['S04E2', 'S04E3', 'S04E4', 'S04E5', 'S04E6', 'S04E7', 'S04E8', 'S04E9', 'S04E10']);
  });

  it('flags the malformed Legends special without dropping its raw code', () => {
    const special = parsed.episodicRows.find((row) => row.codeRaw === 'S05E0—');
    expect(special).toBeDefined();
    expect(special?.sourceRow).toBe(540);
    expect(special?.nameRaw).toBe('Crisis on Infinite Earths: Part Five');
    const parse = parseEpisodeCode('S05E0—');
    expect(parse).toEqual({ seasonNumber: 5, episodeNumber: 0, malformed: true });
    expect(parseEpisodeCode('S01E08')).toEqual({ seasonNumber: 1, episodeNumber: 8, malformed: false });
  });

  it('keeps all three duplicate-candidate Stargirl rows in the raw episodic rows', () => {
    const codes = parsed.episodicRows.filter((row) => row.series === 'Stargirl').map((row) => row.codeRaw);
    expect(codes.filter((code) => code === 'S01E08')).toHaveLength(2);
    expect(codes.filter((code) => code === 'S01E12')).toHaveLength(2);
    expect(codes.filter((code) => code === 'S01E13')).toHaveLength(2);
    expect(codes).not.toContain('S01E11');
    // The workbook lists both E08 rows as variations of "Shiv: Part 2" — preserved verbatim.
    expect(parsed.episodicRows.filter((row) => row.series === 'Stargirl' && row.codeRaw === 'S01E08').map((row) => row.nameRaw)).toEqual([
      'Shiv: Part 2',
      'Shiv Part Two',
    ]);
  });
});

describe('episode / range parsers', () => {
  it('parses episode range labels and keeps annotations', () => {
    expect(parseEpisodeRangeLabel('Ep 1 - 23')).toEqual({ start: 1, end: 23, annotation: undefined });
    expect(parseEpisodeRangeLabel('Ep 8 (Invasion!)')).toEqual({ start: 8, end: 8, annotation: 'Invasion!' });
    expect(parseEpisodeRangeLabel('Ep 1 - 5 (Armageddon)')).toEqual({ start: 1, end: 5, annotation: 'Armageddon' });
    expect(parseIssueRangeLabel('Issue #1 - #12')).toEqual({ start: 1, end: 12 });
    expect(parseEpisodeRangeLabel('not a range')).toBeNull();
  });

  it('normalizes common air date representations', () => {
    expect(normalizeAirDate(41192).date).toBe('2012-10-10');
    expect(normalizeAirDate('2012-10-10').date).toBe('2012-10-10');
    expect(normalizeAirDate('10/10/2012').date).toBe('2012-10-10');
    expect(normalizeAirDate('').date).toBeNull();
    expect(normalizeAirDate('not a date').flag).toBe('UNPARSED_AIR_DATE');
  });
});

describe('CSV / JSON parsing and column inference', () => {
  it('parses CSV text into a mapped order grid', () => {
    const csv = 'Year,Title,Series/Film,Episode Numbers,Notes\nYear One,Pilot Season 1,Series,Ep 1 - 2,Note\nYear One,Pilot Season 1,Series,Ep 3,Second';
    const wb = gridWorkbookFromText(csv, 'csv');
    expect(wb.sheets).toHaveLength(1);
    const sheet = wb.sheets[0];
    expect(sheet.rows).toHaveLength(2);
    const mapping = inferColumnMapping(sheet, ORDER_FIELDS as unknown as { key: string; aliases: readonly string[] }[]);
    const rows = mappingToOrderRows(sheet, mapping);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ yearRaw: 'Year One', titleRaw: 'Pilot Season 1', episodeLabelRaw: 'Ep 1 - 2' });
    expect(rows[1]).toMatchObject({ yearRaw: 'Year One', titleRaw: 'Pilot Season 1', episodeLabelRaw: 'Ep 3' });
  });

  it('parses a JSON array of objects and infers episodic columns', () => {
    const json = JSON.stringify([
      { '#': 1, Series: 'Demo Show', Episode: 'S01E01', Name: 'One', 'Original Air Date': '2024-01-01', Source: 'unit' },
      { '#': 2, Series: 'Demo Show', Episode: 'S01E02', Name: '', 'Original Air Date': '', Source: '' },
    ]);
    const wb = gridWorkbookFromText(json, 'json');
    const sheet = wb.sheets[0];
    const mapping = inferColumnMapping(sheet, EPISODE_FIELDS as unknown as { key: string; aliases: readonly string[] }[]);
    const rows = mappingToEpisodeRows(sheet, mapping);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ series: 'Demo Show', codeRaw: 'S01E01', nameRaw: 'One', airDate: '2024-01-01' });
    expect(rows[1]).toMatchObject({ series: 'Demo Show', codeRaw: 'S01E02', nameRaw: '', airDate: null });
  });
});
