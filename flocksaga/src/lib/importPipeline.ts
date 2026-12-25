import * as XLSX from 'xlsx';

export type RawCell = string | number | boolean | Date | null | undefined;

export interface GridRow {
  sourceRow: number;
  cells: RawCell[];
}

export interface GridSheet {
  name: string;
  index: number;
  headers: string[];
  rows: GridRow[];
  rawRowCount: number;
  startRow: number;
}

export interface GridWorkbook {
  sheets: GridSheet[];
  sheetNames: string[];
}

export interface RawOrderRow {
  sourceRow: number;
  yearRaw: string;
  titleRaw: string;
  typeRaw: string;
  episodeLabelRaw: string;
  notesRaw: string;
}

export interface RawEpisodeRow {
  sourceRow: number;
  number: number | null;
  numberRaw: string;
  series: string;
  codeRaw: string;
  nameRaw: string;
  airDateRaw: string;
  airDate: string | null;
  airDateFlag?: string;
  sourceRaw: string;
}

export interface ParsedArrowverseWorkbook {
  workbook: GridWorkbook;
  sheets: {
    multiverse: GridSheet;
    watchOnly: GridSheet;
    episodic: GridSheet;
  };
  multiverseRows: RawOrderRow[];
  watchOnlyRows: RawOrderRow[];
  episodicRows: RawEpisodeRow[];
  headerIssues: string[];
}

export interface ParsedWorkbookMeta {
  sourceSheets: Array<{
    name: string;
    dataRows: number;
    populatedRows: number;
    columns: string[];
    notes: string[];
  }>;
}

export const ORDER_FIELDS = [
  { key: 'year', label: 'Year / Era', required: true, aliases: ['year', 'era', 'timeline year', 'phase', 'saga'] },
  { key: 'title', label: 'Title', required: true, aliases: ['title', 'name', 'production', 'entry'] },
  { key: 'type', label: 'Series / Film', required: false, aliases: ['series/film', 'series / film', 'type', 'kind', 'format'] },
  { key: 'episodes', label: 'Episode Numbers', required: false, aliases: ['episode numbers', 'episode number', 'episodes', 'episode range', 'issues'] },
  { key: 'notes', label: 'Notes', required: false, aliases: ['notes', 'note', 'comments', 'comment'] },
] as const;

export const EPISODE_FIELDS = [
  { key: 'number', label: '#', required: false, aliases: ['#', 'number', 'no', 'no.', 'index', 'order'] },
  { key: 'series', label: 'Series', required: true, aliases: ['series', 'show', 'series name'] },
  { key: 'episode', label: 'Episode', required: true, aliases: ['episode', 'episode code', 'code', 'sxxexx'] },
  { key: 'name', label: 'Name', required: false, aliases: ['name', 'title', 'episode name', 'episode title'] },
  { key: 'airDate', label: 'Original Air Date', required: false, aliases: ['original air date', 'air date', 'airdate', 'release date', 'date'] },
  { key: 'source', label: 'Source', required: false, aliases: ['source', 'reference', 'origin'] },
] as const;

export type OrderFieldKey = (typeof ORDER_FIELDS)[number]['key'];
export type EpisodeFieldKey = (typeof EPISODE_FIELDS)[number]['key'];
export type ColumnMapping = Partial<Record<string, number | null>>;

export function cellToString(value: RawCell): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  return String(value).trim();
}

export function normalizeHeader(value: RawCell): string {
  return cellToString(value).toLowerCase().replace(/\s+/g, ' ').trim();
}

export function excelSerialToISO(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 1 || serial > 2958465) return null;
  const ms = Math.round(serial * 86400000);
  const date = new Date(Date.UTC(1899, 11, 30) + ms);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

export function normalizeAirDate(value: RawCell): { date: string | null; flag?: string; raw: string } {
  const raw = cellToString(value);
  if (!raw) return { date: null, raw };
  if (typeof value === 'number') {
    const iso = excelSerialToISO(value);
    return iso ? { date: iso, raw } : { date: null, flag: 'UNPARSED_AIR_DATE', raw };
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return { date: value.toISOString().slice(0, 10), raw };
  }
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const iso = excelSerialToISO(Number(raw));
    return iso ? { date: iso, raw } : { date: null, flag: 'UNPARSED_AIR_DATE', raw };
  }
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (dt.getUTCFullYear() === Number(y) && dt.getUTCMonth() === Number(m) - 1 && dt.getUTCDate() === Number(d)) {
      return { date: `${y}-${m}-${d}`, raw };
    }
  }
  const usMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (usMatch) {
    const [, m, d, yRaw] = usMatch;
    const y = yRaw.length === 2 ? Number(yRaw) + (Number(yRaw) >= 70 ? 1900 : 2000) : Number(yRaw);
    const dt = new Date(Date.UTC(y, Number(m) - 1, Number(d)));
    if (dt.getUTCFullYear() === y && dt.getUTCMonth() === Number(m) - 1 && dt.getUTCDate() === Number(d)) {
      return { date: dt.toISOString().slice(0, 10), raw };
    }
  }
  return { date: null, flag: 'UNPARSED_AIR_DATE', raw };
}

export interface EpisodeCodeParse {
  seasonNumber: number | null;
  episodeNumber: number | null;
  malformed: boolean;
}

export function parseEpisodeCode(codeRaw: string): EpisodeCodeParse {
  const code = codeRaw.trim();
  const strict = code.match(/^S(\d+)E(\d+)$/i);
  if (strict) {
    return { seasonNumber: Number(strict[1]), episodeNumber: Number(strict[2]), malformed: false };
  }
  const loose = code.match(/^S(\d+)E(\d+)/i);
  if (loose) {
    return { seasonNumber: Number(loose[1]), episodeNumber: Number(loose[2]), malformed: true };
  }
  return { seasonNumber: null, episodeNumber: null, malformed: true };
}

export interface EpisodeRangeParse {
  start: number | null;
  end: number | null;
  annotation?: string;
}

export function parseEpisodeRangeLabel(labelRaw: string): EpisodeRangeParse | null {
  const label = labelRaw.trim();
  if (!label) return null;
  const match = label.match(/^(?:Ep|Episode|Eps)\.?\s*(\d+)\s*(?:[-–—]\s*(\d+))?/i);
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : start;
  const rest = label.slice(match[0].length).trim();
  let annotation: string | undefined;
  if (rest) {
    const paren = rest.match(/^\(([^)]+)\)/);
    annotation = (paren ? paren[1] : rest).trim() || undefined;
  }
  return { start, end, annotation };
}

export function parseIssueRangeLabel(labelRaw: string): { start: number; end: number } | null {
  const match = labelRaw.match(/Issue\s*#?\s*(\d+)\s*(?:[-–—]\s*#?\s*(\d+))?/i);
  if (!match) return null;
  return { start: Number(match[1]), end: match[2] ? Number(match[2]) : Number(match[1]) };
}

function sheetToGridRows(ws: XLSX.WorkSheet): { rows: GridRow[]; rawRowCount: number; startRow: number } {
  const ref = ws['!ref'];
  let startRow = 1;
  if (ref) {
    const firstCell = ref.split(':')[0];
    const rowDigits = firstCell.replace(/[A-Z]+/i, '');
    const parsed = Number(rowDigits);
    if (Number.isFinite(parsed) && parsed > 0) startRow = parsed;
  }
  const matrix = XLSX.utils.sheet_to_json<RawCell[]>(ws, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true,
  });
  const rows: GridRow[] = [];
  matrix.forEach((cells, index) => {
    if (!Array.isArray(cells)) return;
    if (cells.every((cell) => cellToString(cell) === '')) return;
    rows.push({ sourceRow: startRow + index, cells });
  });
  return { rows, rawRowCount: matrix.length, startRow };
}

export function gridWorkbookFromArrayBuffer(buffer: ArrayBuffer, sourceType: 'array' | 'string' = 'array'): GridWorkbook {
  const workbook = XLSX.read(buffer, {
    type: sourceType,
    raw: true,
    cellDates: false,
    cellText: false,
  });
  const sheets: GridSheet[] = workbook.SheetNames.map((name, index) => {
    const ws = workbook.Sheets[name];
    const { rows, rawRowCount, startRow } = sheetToGridRows(ws);
    const headerRow = rows[0];
    const maxCols = rows.reduce((max, row) => Math.max(max, row.cells.length), 0);
    const headers: string[] = [];
    for (let i = 0; i < maxCols; i += 1) {
      const rawHeader = headerRow?.cells[i];
      const header = cellToString(rawHeader);
      headers.push(header || `Column ${i + 1}`);
    }
    return {
      name,
      index,
      headers,
      rows: rows.slice(1),
      rawRowCount,
      startRow,
    };
  });
  return { sheets, sheetNames: workbook.SheetNames };
}

export function gridWorkbookFromText(text: string, hint?: 'csv' | 'json' | 'tsv' | 'html'): GridWorkbook {
  if (hint === 'json' || (!hint && /^\s*[[{]/.test(text))) {
    const parsed = JSON.parse(text) as unknown;
    return gridWorkbookFromJson(parsed);
  }
  const isTsv = hint === 'tsv' || (!hint && text.split('\n')[0]?.includes('\t') && !text.split('\n')[0]?.includes(','));
  if (isTsv) {
    const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter((line) => line.trim() !== '');
    const rows = lines.map((line) => line.split('\t').map((cell) => cell.trim()));
    return {
      sheetNames: ['Sheet1'],
      sheets: [gridSheetFromMatrix('Sheet1', 0, rows)],
    };
  }
  return gridWorkbookFromArrayBuffer(text as unknown as ArrayBuffer, 'string');
}

export function gridWorkbookFromJson(input: unknown): GridWorkbook {
  let list: Record<string, unknown>[] = [];
  if (Array.isArray(input)) {
    list = input.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object' && !Array.isArray(item));
  } else if (input && typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    const candidate = obj.rows ?? obj.data ?? obj.entries ?? obj.records;
    if (Array.isArray(candidate)) {
      list = candidate.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object' && !Array.isArray(item));
    } else {
      list = [obj];
    }
  }
  const keys: string[] = [];
  list.forEach((item) => {
    Object.keys(item).forEach((key) => {
      if (!keys.includes(key)) keys.push(key);
    });
  });
  const matrix: RawCell[][] = [keys, ...list.map((item) => keys.map((key) => (item[key] as RawCell) ?? null))];
  return {
    sheetNames: ['JSON'],
    sheets: [gridSheetFromMatrix('JSON', 0, matrix)],
  };
}

export function gridSheetFromMatrix(name: string, index: number, matrix: RawCell[][], startRow = 1): GridSheet {
  const nonEmpty = matrix
    .map((cells, i) => ({ cells, sourceRow: startRow + i }))
    .filter((row) => row.cells.some((cell) => cellToString(cell) !== ''));
  const headerRow = nonEmpty[0];
  const maxCols = nonEmpty.reduce((max, row) => Math.max(max, row.cells.length), 0);
  const headers: string[] = [];
  for (let i = 0; i < maxCols; i += 1) {
    const header = cellToString(headerRow?.cells[i]);
    headers.push(header || `Column ${i + 1}`);
  }
  return {
    name,
    index,
    headers,
    rows: nonEmpty.slice(1),
    rawRowCount: matrix.length,
    startRow,
  };
}

function findSheet(workbook: GridWorkbook, includes: string, fallbackIndex: number): GridSheet {
  const found = workbook.sheets.find((sheet) => sheet.name.toLowerCase().includes(includes));
  return found ?? workbook.sheets[fallbackIndex] ?? workbook.sheets[0];
}

function findHeaderColumn(sheet: GridSheet, aliases: readonly string[], required = false): number {
  const normalized = sheet.headers.map(normalizeHeader);
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias);
    if (idx >= 0) return idx;
  }
  for (const alias of aliases) {
    const idx = normalized.findIndex((header) => header.includes(alias));
    if (idx >= 0) return idx;
  }
  if (required) throw new Error(`Required column not found in sheet "${sheet.name}" (expected one of: ${aliases.join(', ')})`);
  return -1;
}

function getCell(row: GridRow, index: number): RawCell {
  if (index < 0) return null;
  return row.cells[index] ?? null;
}

function parseOrderSheet(sheet: GridSheet, issues: string[]): RawOrderRow[] {
  const cols = {
    year: findHeaderColumn(sheet, ['year']),
    title: findHeaderColumn(sheet, ['title']),
    type: findHeaderColumn(sheet, ORDER_FIELDS[2].aliases as unknown as string[]),
    episodes: findHeaderColumn(sheet, ORDER_FIELDS[3].aliases as unknown as string[]),
    notes: findHeaderColumn(sheet, ORDER_FIELDS[4].aliases as unknown as string[]),
  };
  if (cols.year < 0) issues.push(`Sheet "${sheet.name}": Year column not found.`);
  if (cols.title < 0) issues.push(`Sheet "${sheet.name}": Title column not found.`);
  if (cols.year < 0 || cols.title < 0) return [];
  return sheet.rows.map((row) => ({
    sourceRow: row.sourceRow,
    yearRaw: cellToString(getCell(row, cols.year)),
    titleRaw: cellToString(getCell(row, cols.title)),
    typeRaw: cellToString(getCell(row, cols.type)),
    episodeLabelRaw: cellToString(getCell(row, cols.episodes)),
    notesRaw: cellToString(getCell(row, cols.notes)),
  }));
}

function parseEpisodicSheet(sheet: GridSheet, issues: string[]): RawEpisodeRow[] {
  const cols = {
    number: findHeaderColumn(sheet, ['#', 'number', 'no.', 'no', 'index']),
    series: findHeaderColumn(sheet, ['series', 'show']),
    episode: findHeaderColumn(sheet, ['episode', 'episode code', 'code']),
    name: findHeaderColumn(sheet, ['name', 'episode name', 'title']),
    airDate: findHeaderColumn(sheet, ['original air date', 'air date', 'airdate', 'date']),
    source: findHeaderColumn(sheet, ['source', 'reference']),
  };
  if (cols.series < 0) issues.push(`Sheet "${sheet.name}": Series column not found.`);
  if (cols.episode < 0) issues.push(`Sheet "${sheet.name}": Episode column not found.`);
  if (cols.series < 0 || cols.episode < 0) return [];
  return sheet.rows.map((row) => {
    const numberRaw = cellToString(getCell(row, cols.number));
    const numberValue = Number(numberRaw);
    const airDateRawCell = getCell(row, cols.airDate);
    const parsedDate = normalizeAirDate(airDateRawCell);
    return {
      sourceRow: row.sourceRow,
      numberRaw,
      number: Number.isFinite(numberValue) && numberRaw !== '' ? Math.trunc(numberValue) : null,
      series: cellToString(getCell(row, cols.series)),
      codeRaw: cellToString(getCell(row, cols.episode)),
      nameRaw: cellToString(getCell(row, cols.name)),
      airDateRaw: parsedDate.raw,
      airDate: parsedDate.date,
      airDateFlag: parsedDate.flag,
      sourceRaw: cellToString(getCell(row, cols.source)),
    };
  });
}

/**
 * Reads the Team Flocks Arrowverse workbook using header names, preserving every source row number.
 * The sheet names are matched loosely so future revisions of the workbook do not break the build.
 */
export function parseArrowverseWorkbook(buffer: ArrayBuffer): ParsedArrowverseWorkbook {
  const workbook = gridWorkbookFromArrayBuffer(buffer);
  const multiverse = findSheet(workbook, 'multiverse order', 0);
  const watchOnly = findSheet(workbook, 'watch order only', 1);
  const episodic = findSheet(workbook, 'episodic', 2);
  const headerIssues: string[] = [];
  const multiverseRows = parseOrderSheet(multiverse, headerIssues);
  const watchOnlyRows = parseOrderSheet(watchOnly, headerIssues);
  const episodicRows = parseEpisodicSheet(episodic, headerIssues);
  return {
    workbook,
    sheets: { multiverse, watchOnly, episodic },
    multiverseRows,
    watchOnlyRows,
    episodicRows,
    headerIssues,
  };
}

export function inferColumnMapping(sheet: GridSheet, fields: readonly { key: string; aliases: readonly string[] }[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const normalizedHeaders = sheet.headers.map(normalizeHeader);
  const used = new Set<number>();
  for (const field of fields) {
    let idx = -1;
    for (const alias of field.aliases) {
      const found = normalizedHeaders.findIndex((header, i) => !used.has(i) && header === alias);
      if (found >= 0) {
        idx = found;
        break;
      }
    }
    if (idx < 0) {
      for (const alias of field.aliases) {
        const found = normalizedHeaders.findIndex((header, i) => !used.has(i) && header.includes(alias));
        if (found >= 0) {
          idx = found;
          break;
        }
      }
    }
    mapping[field.key] = idx >= 0 ? idx : null;
    if (idx >= 0) used.add(idx);
  }
  return mapping;
}

export function mappingToOrderRows(sheet: GridSheet, mapping: ColumnMapping): RawOrderRow[] {
  return sheet.rows
    .map((row) => ({
      sourceRow: row.sourceRow,
      yearRaw: cellToString(getCell(row, mapping.year ?? -1)),
      titleRaw: cellToString(getCell(row, mapping.title ?? -1)),
      typeRaw: cellToString(getCell(row, mapping.type ?? -1)),
      episodeLabelRaw: cellToString(getCell(row, mapping.episodes ?? -1)),
      notesRaw: cellToString(getCell(row, mapping.notes ?? -1)),
    }))
    .filter((row) => row.yearRaw || row.titleRaw || row.typeRaw || row.episodeLabelRaw || row.notesRaw);
}

export function mappingToEpisodeRows(sheet: GridSheet, mapping: ColumnMapping): RawEpisodeRow[] {
  return sheet.rows
    .map((row) => {
      const numberRaw = cellToString(getCell(row, mapping.number ?? -1));
      const numberValue = Number(numberRaw);
      const parsedDate = normalizeAirDate(getCell(row, mapping.airDate ?? -1));
      return {
        sourceRow: row.sourceRow,
        numberRaw,
        number: Number.isFinite(numberValue) && numberRaw !== '' ? Math.trunc(numberValue) : null,
        series: cellToString(getCell(row, mapping.series ?? -1)),
        codeRaw: cellToString(getCell(row, mapping.episode ?? -1)),
        nameRaw: cellToString(getCell(row, mapping.name ?? -1)),
        airDateRaw: parsedDate.raw,
        airDate: parsedDate.date,
        airDateFlag: parsedDate.flag,
        sourceRaw: cellToString(getCell(row, mapping.source ?? -1)),
      };
    })
    .filter((row) => row.numberRaw || row.series || row.codeRaw || row.nameRaw || row.airDateRaw || row.sourceRaw);
}

export function validateOrderMapping(sheet: GridSheet, mapping: ColumnMapping): string[] {
  const issues: string[] = [];
  if (mapping.year === null || mapping.year === undefined) issues.push('Map the Year / Era column.');
  if (mapping.title === null || mapping.title === undefined) issues.push('Map the Title column.');
  if (sheet.rows.length === 0) issues.push('The sheet has no data rows.');
  return issues;
}

export function validateEpisodeMapping(sheet: GridSheet, mapping: ColumnMapping): string[] {
  const issues: string[] = [];
  if (mapping.series === null || mapping.series === undefined) issues.push('Map the Series column.');
  if (mapping.episode === null || mapping.episode === undefined) issues.push('Map the Episode column.');
  if (sheet.rows.length === 0) issues.push('The sheet has no data rows.');
  return issues;
}

export function describeSheets(workbook: GridWorkbook): ParsedWorkbookMeta['sourceSheets'] {
  return workbook.sheets.map((sheet) => ({
    name: sheet.name,
    dataRows: sheet.rows.length,
    populatedRows: sheet.rows.length,
    columns: sheet.headers,
    notes: [],
  }));
}

export async function sha256Hex(input: string | ArrayBuffer): Promise<string> {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for environments without WebCrypto (e.g. some Node test runners).
  let hash = 2166136261;
  for (let i = 0; i < data.length; i += 1) {
    hash ^= data[i];
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function extractGoogleSheetId(url: string): string | null {
  const match = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export function extractGoogleSheetGid(url: string): string | null {
  const match = url.match(/[?&#]gid=(\d+)/);
  return match ? match[1] : null;
}
