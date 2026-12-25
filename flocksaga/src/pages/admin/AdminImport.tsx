import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudDownload, FileSpreadsheet, Link2, RefreshCw, Upload } from 'lucide-react';
import { useApp } from '../../state/AppStore';
import {
  EPISODE_FIELDS,
  ORDER_FIELDS,
  extractGoogleSheetId,
  gridWorkbookFromArrayBuffer,
  gridWorkbookFromText,
  inferColumnMapping,
  mappingToEpisodeRows,
  mappingToOrderRows,
  parseEpisodeCode,
  sha256Hex,
  validateEpisodeMapping,
  validateOrderMapping,
  type ColumnMapping,
  type GridSheet,
  type GridWorkbook,
} from '../../lib/importPipeline';
import { importEpisodicRows, importOrderRows } from '../../lib/genericImport';
import type { TimelineLevel, TimelineModeKey } from '../../types';
import { errorMessage, readFileArrayBuffer, readFileText } from '../../lib/share';

const SOURCE_URL_PLACEHOLDER = 'https://docs.google.com/spreadsheets/d/…/edit?gid=…';

const MODE_CHOICES: Array<{ key: string; label: string }> = [
  { key: '__new__', label: 'New custom mode (safe — never replaces an existing order link)' },
  { key: 'recommended', label: 'Recommended Watch Order' },
  { key: 'complete-multiverse', label: 'Complete Multiverse Order' },
  { key: 'episodic', label: 'Episodic Order' },
  { key: 'release', label: 'Release Order' },
  { key: 'chronological', label: 'Chronological Order' },
  { key: 'main-canon', label: 'Main Canon Order' },
  { key: 'essential', label: 'Essential Watch Order' },
  { key: 'crossover', label: 'Crossover Order' },
  { key: 'alternate', label: 'Alternate Universe Order' },
  { key: 'era', label: 'Phase / Saga / Era Order' },
];

type ImportKind = 'order' | 'episodic';

export function AdminImport() {
  const { draft, mutateDraft, notify } = useApp();
  const [franchiseId, setFranchiseId] = useState<string>(draft.franchises[0]?.id ?? '');
  const [kind, setKind] = useState<ImportKind>('order');
  const [workbook, setWorkbook] = useState<GridWorkbook | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [sourceName, setSourceName] = useState('');
  const [sourceUrlUsed, setSourceUrlUsed] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [orderName, setOrderName] = useState('');
  const [modeChoice, setModeChoice] = useState('__new__');
  const [level, setLevel] = useState<TimelineLevel>('complete');
  const [hash, setHash] = useState('');
  const [overrideDuplicate, setOverrideDuplicate] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const sheet: GridSheet | undefined = workbook?.sheets[sheetIndex];
  const fields = kind === 'order' ? ORDER_FIELDS : EPISODE_FIELDS;

  useEffect(() => {
    if (!draft.franchises.some((franchise) => franchise.id === franchiseId)) {
      setFranchiseId(draft.franchises[0]?.id ?? '');
    }
  }, [draft.franchises, franchiseId]);

  // Reset mapping whenever sheet or target kind changes.
  useEffect(() => {
    if (!sheet) {
      setMapping({});
      return;
    }
    setMapping(inferColumnMapping(sheet, fields as unknown as { key: string; aliases: readonly string[] }[]));
    setOverrideDuplicate(false);
    setResultMessage(null);
  }, [sheet, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const mappedRows = useMemo(() => {
    if (!sheet) return { orderRows: [], episodeRows: [] };
    return {
      orderRows: kind === 'order' ? mappingToOrderRows(sheet, mapping) : [],
      episodeRows: kind === 'episodic' ? mappingToEpisodeRows(sheet, mapping) : [],
    };
  }, [sheet, mapping, kind]);

  const mappingIssues = useMemo(() => {
    if (!sheet) return [];
    return kind === 'order' ? validateOrderMapping(sheet, mapping) : validateEpisodeMapping(sheet, mapping);
  }, [sheet, mapping, kind]);

  const rowIssues = useMemo(() => {
    const issues: string[] = [];
    if (kind === 'order') {
      let currentYear = '';
      let missingTitles = 0;
      let unparsedRanges = 0;
      for (const row of mappedRows.orderRows) {
        if (row.yearRaw) currentYear = row.yearRaw;
        if (!row.titleRaw.trim()) missingTitles += 1;
        if (!currentYear) issues.push(`Row ${row.sourceRow}: no Year and no preceding populated Year to inherit.`);
        if (row.episodeLabelRaw && !/Issue/i.test(row.episodeLabelRaw) && !/^(?:Ep|Episode|Eps)\.?\s*\d+/i.test(row.episodeLabelRaw)) unparsedRanges += 1;
      }
      if (missingTitles > 0) issues.push(`${missingTitles} row(s) have no title and will be skipped.`);
      if (unparsedRanges > 0) issues.push(`${unparsedRanges} episode label(s) do not match "Ep N" or "Ep N - M"; they will be kept as raw labels and flagged.`);
    } else {
      let missingSeries = 0;
      let badCodes = 0;
      let missingNames = 0;
      let missingDates = 0;
      for (const row of mappedRows.episodeRows) {
        if (!row.series.trim()) missingSeries += 1;
        const parse = parseEpisodeCode(row.codeRaw);
        if (parse.seasonNumber === null || parse.episodeNumber === null) badCodes += 1;
        if (!row.nameRaw) missingNames += 1;
        if (!row.airDate) missingDates += 1;
        if (row.airDateFlag) issues.push(`Row ${row.sourceRow}: air date "${row.airDateRaw}" could not be parsed.`);
      }
      if (missingSeries > 0) issues.push(`${missingSeries} row(s) have no series and will be skipped.`);
      if (badCodes > 0) issues.push(`${badCodes} episode code(s) cannot be parsed as SxxEyy and will be skipped.`);
      if (missingNames > 0) issues.push(`${missingNames} row(s) have no episode title — preserved as null.`);
      if (missingDates > 0) issues.push(`${missingDates} row(s) have no air date — preserved as null.`);
    }
    return issues;
  }, [kind, mappedRows]);

  // Compute a stable import hash for duplicate-import prevention.
  useEffect(() => {
    let alive = true;
    if (!sheet) {
      setHash('');
      return;
    }
    const payload = JSON.stringify({
      franchiseId,
      kind,
      sheetName: sheet.name,
      mapping,
      rows: kind === 'order' ? mappedRows.orderRows : mappedRows.episodeRows,
    });
    sha256Hex(payload).then((value) => {
      if (alive) setHash(value);
    });
    return () => {
      alive = false;
    };
  }, [franchiseId, kind, sheet, mapping, mappedRows]);

  const duplicateRecord = useMemo(
    () => (hash ? draft.importHistory.find((record) => record.hash === hash && record.franchiseId === franchiseId && record.kind === kind) : undefined),
    [draft.importHistory, hash, franchiseId, kind],
  );

  const loadWorkbookObject = (wb: GridWorkbook, name: string) => {
    if (wb.sheets.length === 0) {
      setError('The source contained no sheets.');
      return;
    }
    setWorkbook(wb);
    setSheetIndex(0);
    setSourceName(name);
    setResultMessage(null);
    setOverrideDuplicate(false);
    setError(null);
    const first = wb.sheets[0];
    setOrderName(`${name.replace(/\.[a-z0-9]+$/i, '')} · ${first.name}`);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setLoading(true);
    setSourceUrlUsed('');
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      let wb: GridWorkbook;
      if (ext === 'json') {
        const text = await readFileText(file);
        wb = gridWorkbookFromText(text, 'json');
      } else if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
        const text = await readFileText(file);
        wb = gridWorkbookFromText(text, ext === 'tsv' ? 'tsv' : 'csv');
      } else {
        const buffer = await readFileArrayBuffer(file);
        wb = gridWorkbookFromArrayBuffer(buffer);
      }
      loadWorkbookObject(wb, file.name);
      setKind(/episod|release/i.test(wb.sheets[0]?.name ?? '') ? 'episodic' : 'order');
    } catch (err) {
      setError(`Could not read ${file.name}: ${errorMessage(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSheet = async () => {
    setError(null);
    const id = extractGoogleSheetId(urlInput.trim());
    if (!id) {
      setError('Paste a full Google Sheets URL containing /spreadsheets/d/<id>/.');
      return;
    }
    setLoading(true);
    try {
      const url = `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Google Sheets returned HTTP ${response.status}. Check that the sheet is shared publicly or "anyone with the link".`);
      const buffer = await response.arrayBuffer();
      const wb = gridWorkbookFromArrayBuffer(buffer);
      loadWorkbookObject(wb, `Google Sheets ${id.slice(0, 10)}…`);
      setSourceUrlUsed(urlInput.trim());
      setKind(/episod|release/i.test(wb.sheets[0]?.name ?? '') ? 'episodic' : 'order');
    } catch (err) {
      setError(`Google Sheets import failed: ${errorMessage(err)}. If the browser blocks the request, download the workbook as .xlsx and upload it using the File tab.`);
    } finally {
      setLoading(false);
    }
  };

  const chooseSheet = (index: number) => {
    setSheetIndex(index);
    const nextSheet = workbook?.sheets[index];
    if (nextSheet) {
      setPlanOrderName(nextSheet.name);
    }
  };

  const setPlanOrderName = (sheetNameValue: string) => {
    setOrderName(`${sourceName.replace(/\.[a-z0-9]+$/i, '')} · ${sheetNameValue}`.trim());
  };

  const commitImport = () => {
    if (!sheet || mappingIssues.length > 0) return;
    if (!franchiseId) {
      setError('Choose a target franchise first.');
      return;
    }
    if (duplicateRecord && !overrideDuplicate) {
      setError('This exact import was already committed. Tick "Import anyway" to create another order from it.');
      return;
    }
    if (kind === 'order' && mappedRows.orderRows.length === 0) {
      setError('No rows to import.');
      return;
    }
    if (kind === 'episodic' && mappedRows.episodeRows.length === 0) {
      setError('No episode rows to import.');
      return;
    }
    const now = new Date().toISOString();
    const resolvedModeKey = (modeChoice === '__new__' ? `custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` : modeChoice) as TimelineModeKey;
    let summaryMessage = '';
    mutateDraft((next) => {
      if (kind === 'order') {
        const result = importOrderRows({
          catalog: next,
          franchiseId,
          rows: mappedRows.orderRows,
          sheetName: sheet.name,
          sourceName,
          orderName: orderName.trim() || `${sourceName} · ${sheet.name}`,
          modeKey: resolvedModeKey,
          level,
          now,
        });
        if (next.importHistory[0]) {
          next.importHistory[0].hash = hash;
          next.importHistory[0].sourceUrl = sourceUrlUsed || undefined;
        }
        summaryMessage = `Order "${result.order.name}" imported: ${result.order.entries.length} entries, ${result.newWorks} new works, ${result.newEras} new eras${result.skippedRows ? `, ${result.skippedRows} skipped` : ''}.`;
      } else {
        const result = importEpisodicRows({
          catalog: next,
          franchiseId,
          rows: mappedRows.episodeRows,
          sheetName: sheet.name,
          sourceName,
          orderName: orderName.trim() || `${sourceName} · ${sheet.name}`,
          modeKey: resolvedModeKey,
          level,
          now,
        });
        if (next.importHistory[0]) {
          next.importHistory[0].hash = hash;
          next.importHistory[0].sourceUrl = sourceUrlUsed || undefined;
        }
        summaryMessage = `Episodic order "${result.order.name}" imported: ${result.order.entries.length} entries, ${result.newWorks} new works${result.skippedRows ? `, ${result.skippedRows} skipped` : ''}.`;
      }
    });
    // The draft updater runs asynchronously; derive the message from state-independent data.
    const fallbackSummary = kind === 'order' ? `Imported ${mappedRows.orderRows.length} order rows from "${sheet.name}" into the draft.` : `Imported ${mappedRows.episodeRows.length} episode rows from "${sheet.name}" into the draft.`;
    notify(summaryMessage || fallbackSummary, 'success');
    setResultMessage(summaryMessage || fallbackSummary);
    setWorkbook(null);
    setSourceName('');
    setOrderName('');
    setOverrideDuplicate(false);
    setError(null);
  };

  const franchise = draft.franchises.find((item) => item.id === franchiseId);
  const previewRows = kind === 'order' ? mappedRows.orderRows.slice(0, 6) : mappedRows.episodeRows.slice(0, 6);

  return (
    <div className="admin-content">
      <div className="admin-panel">
        <div className="eyebrow">Import pipeline</div>
        <h2>Import Excel, CSV, JSON or Google Sheets</h2>
        <p className="muted" style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, maxWidth: '86ch' }}>
          Load a source, choose the sheet, map its columns, validate the preview and commit into the draft catalog. Imports create real works, episodes, eras, orders and mode links. Identical imports are detected by content hash and blocked unless you explicitly override.
        </p>

        <div className="form-grid" style={{ marginTop: 16 }}>
          <div>
            <label className="field-label" htmlFor="imp-franchise">Target franchise</label>
            <select id="imp-franchise" className="field" value={franchiseId} onChange={(event) => setFranchiseId(event.target.value)}>
              {draft.franchises.map((item) => (
                <option key={item.id} value={item.id}>{item.name} ({item.status})</option>
              ))}
            </select>
            <div className="field-hint">Franchises are created in the Franchises tab without code changes.</div>
          </div>
          <div>
            <label className="field-label" htmlFor="imp-kind">Data shape</label>
            <select id="imp-kind" className="field" value={kind} onChange={(event) => { setKind(event.target.value as ImportKind); setResultMessage(null); }}>
              <option value="order">Timeline order (Year, Title, Series/Film, Episode Numbers, Notes)</option>
              <option value="episodic">Episodic release rows (#, Series, Episode, Name, Original Air Date, Source)</option>
            </select>
          </div>
        </div>
        {franchise && (
          <div className="chip-row" style={{ marginTop: 10 }}>
            <span className="tag">Existing: {draft.works.filter((w) => w.franchiseId === franchiseId).length} works</span>
            <span className="tag">{draft.episodes.filter((e) => draft.works.some((w) => w.id === e.workId && w.franchiseId === franchiseId)).length} canonical episodes</span>
            <span className="tag">{draft.orders.filter((o) => o.franchiseId === franchiseId).length} orders</span>
            <span className="tag">{draft.importHistory.filter((h) => h.franchiseId === franchiseId).length} imports</span>
          </div>
        )}
      </div>

      <div className="admin-split">
        <div className="admin-panel">
          <h3><Upload size={16} style={{ display: 'inline', marginRight: 6 }} /> 1 · Load source file</h3>
          <div className="field-hint" style={{ marginBottom: 10 }}>Excel (.xlsx, .xls), CSV, TSV or JSON array of row objects. Files are read locally in your browser.</div>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.txt,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/json"
            style={{ display: 'none' }}
            onChange={(event) => {
              void handleFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={loading}>
            <FileSpreadsheet size={15} /> {loading ? 'Reading…' : 'Choose spreadsheet or JSON file'}
          </button>
          {sourceName && (
            <div className="chip-row" style={{ marginTop: 10 }}>
              <span className="tag tag-accent">Loaded: {sourceName}</span>
              {workbook && <span className="tag">{workbook.sheets.length} sheet{workbook.sheets.length === 1 ? '' : 's'}</span>}
            </div>
          )}
        </div>

        <div className="admin-panel">
          <h3><Link2 size={16} style={{ display: 'inline', marginRight: 6 }} /> 2 · Or load a Google Sheet</h3>
          <div className="field-hint" style={{ marginBottom: 10 }}>Works with any sheet shared as “Anyone with the link”. FlockSaga fetches the workbook export directly in your browser.</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="field" style={{ flex: '1 1 220px' }} value={urlInput} onChange={(event) => setUrlInput(event.target.value)} placeholder={SOURCE_URL_PLACEHOLDER} aria-label="Google Sheets URL" />
            <button type="button" className="btn btn-outline" onClick={() => void handleGoogleSheet()} disabled={loading || !urlInput.trim()}>
              <CloudDownload size={15} /> Load sheet
            </button>
          </div>
          <div className="chip-row" style={{ marginTop: 10 }}>
            <button type="button" className="chip" onClick={() => setUrlInput('https://docs.google.com/spreadsheets/d/1UWx3cl1_EeBfgY51mlvRcHSIDzCyO-FD/edit?gid=1997881322')}>
              Fill Team Flocks Arrowverse URL
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="admin-panel" style={{ borderColor: 'color-mix(in srgb, var(--danger) 45%, transparent)', display: 'flex', gap: 10, alignItems: 'flex-start', color: 'var(--danger)' }}>
          <AlertTriangle size={18} style={{ flex: 'none', marginTop: 1 }} />
          <div style={{ fontSize: 13 }}>{error}</div>
        </div>
      )}

      {resultMessage && (
        <div className="admin-panel" style={{ borderColor: 'color-mix(in srgb, var(--success) 45%, transparent)', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <CheckCircle2 size={18} style={{ flex: 'none', marginTop: 1, color: 'var(--success)' }} />
          <div style={{ fontSize: 13 }}>
            <strong>Import committed to draft.</strong> {resultMessage} Preview the site or publish from the Publish tab.
          </div>
        </div>
      )}

      {workbook && sheet && (
        <>
          <div className="admin-panel">
            <h3><RefreshCw size={16} style={{ display: 'inline', marginRight: 6 }} /> 3 · Choose sheet and map columns</h3>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <div>
                <label className="field-label" htmlFor="imp-sheet">Sheet ({sheet.rows.length} data rows)</label>
                <select id="imp-sheet" className="field" value={sheetIndex} onChange={(event) => chooseSheet(Number(event.target.value))}>
                  {workbook.sheets.map((item, index) => (
                    <option key={`${item.name}-${index}`} value={index}>{item.name} — {item.rows.length} rows · {item.headers.length} columns</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="imp-order-name">Order name</label>
                <input id="imp-order-name" className="field" value={orderName} onChange={(event) => setOrderName(event.target.value)} placeholder="Name shown in Watch Orders and Explorer" />
              </div>
              <div>
                <label className="field-label" htmlFor="imp-mode">Viewing mode link</label>
                <select id="imp-mode" className="field" value={modeChoice} onChange={(event) => setModeChoice(event.target.value)}>
                  {MODE_CHOICES.map((choice) => (
                    <option key={choice.key} value={choice.key}>{choice.label}</option>
                  ))}
                </select>
                <div className="field-hint">“New custom mode” adds a uniquely keyed mode to this franchise, leaving all existing orders untouched.</div>
              </div>
              <div>
                <label className="field-label" htmlFor="imp-level">Viewing level</label>
                <select id="imp-level" className="field" value={level} onChange={(event) => setLevel(event.target.value as TimelineLevel)}>
                  <option value="complete">Complete path</option>
                  <option value="beginner">Beginner path</option>
                  <option value="reference">Reference</option>
                </select>
              </div>
            </div>

            <div className="eyebrow" style={{ margin: '18px 0 8px' }}>Column mapping</div>
            <div className="form-grid">
              {fields.map((field) => {
                const required = 'required' in field && field.required;
                const value = mapping[field.key];
                return (
                  <div key={field.key}>
                    <label className="field-label" htmlFor={`map-${field.key}`}>{field.label}{required ? ' *' : ''}</label>
                    <select
                      id={`map-${field.key}`}
                      className="field"
                      value={value === null || value === undefined ? '' : String(value)}
                      onChange={(event) => setMapping((prev) => ({ ...prev, [field.key]: event.target.value === '' ? null : Number(event.target.value) }))}
                    >
                      <option value="">Not mapped</option>
                      {sheet.headers.map((header, index) => (
                        <option key={`${field.key}-${index}`} value={String(index)}>
                          Column {index + 1}: {header}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
            <div className="chip-row" style={{ marginTop: 10 }}>
              <button type="button" className="chip" onClick={() => setMapping(inferColumnMapping(sheet, fields as unknown as { key: string; aliases: readonly string[] }[]))}>
                Auto-detect mapping again
              </button>
              <span className="faint" style={{ fontSize: 12 }}>Headers in this sheet: {sheet.headers.join(' · ')}</span>
            </div>
          </div>

          <div className="admin-panel">
            <h3>4 · Validate, preview and commit</h3>
            <div className="audit-summary-grid" style={{ marginTop: 12 }}>
              <div className="kpi-card"><span className="kpi-label">Mapped rows</span><span className="kpi-value">{kind === 'order' ? mappedRows.orderRows.length : mappedRows.episodeRows.length}</span><span className="kpi-note">will be processed</span></div>
              <div className="kpi-card"><span className="kpi-label">Validation issues</span><span className="kpi-value">{mappingIssues.length + rowIssues.length}</span><span className="kpi-note">{mappingIssues.length} blocking · {rowIssues.length} notes</span></div>
              <div className="kpi-card"><span className="kpi-label">Duplicate check</span><span className="kpi-value" style={{ fontSize: 22 }}>{duplicateRecord ? 'Duplicate found' : hash ? 'Clear' : 'Hashing…'}</span><span className="kpi-note">{duplicateRecord ? `Previously imported ${new Date(duplicateRecord.at).toLocaleString()}` : 'Content hash not seen before'}</span></div>
              <div className="kpi-card"><span className="kpi-label">Source hash</span><span className="kpi-value" style={{ fontSize: 15, wordBreak: 'break-all' }}>{hash.slice(0, 18) || '—'}</span><span className="kpi-note">SHA-256 of mapped content</span></div>
            </div>

            {mappingIssues.length > 0 && (
              <div className="inset" style={{ padding: '10px 12px', marginTop: 12, borderColor: 'color-mix(in srgb, var(--danger) 45%, transparent)' }}>
                <strong style={{ fontSize: 12.5, color: 'var(--danger)' }}>Blocking mapping issues</strong>
                <ul style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, color: 'var(--muted)' }}>
                  {mappingIssues.map((issue) => <li key={issue}>• {issue}</li>)}
                </ul>
              </div>
            )}
            {rowIssues.length > 0 && (
              <div className="inset" style={{ padding: '10px 12px', marginTop: 10 }}>
                <strong style={{ fontSize: 12.5, color: 'var(--warning)' }}>Row-level notes (non-blocking)</strong>
                <ul style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, color: 'var(--muted)' }}>
                  {rowIssues.slice(0, 10).map((issue) => <li key={issue}>• {issue}</li>)}
                </ul>
              </div>
            )}
            {duplicateRecord && (
              <div className="inset" style={{ padding: '10px 12px', marginTop: 10, borderColor: 'color-mix(in srgb, var(--warning) 45%, transparent)' }}>
                <strong style={{ fontSize: 12.5, color: 'var(--warning)' }}>Possible duplicate import</strong>
                <p className="muted" style={{ fontSize: 12.5, marginTop: 4, lineHeight: 1.5 }}>
                  The same mapped content was already imported for {franchise?.name} as “{duplicateRecord.summary}” on {new Date(duplicateRecord.at).toLocaleString()}. Choose another sheet or tick the override to import it again as a new order.
                </p>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12.5, fontWeight: 700 }}>
                  <input type="checkbox" checked={overrideDuplicate} onChange={(event) => setOverrideDuplicate(event.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                  Import anyway and create a new order
                </label>
              </div>
            )}

            <div className="eyebrow" style={{ margin: '16px 0 8px' }}>Preview — first {Math.min(6, previewRows.length)} of {kind === 'order' ? mappedRows.orderRows.length : mappedRows.episodeRows.length} rows</div>
            <div className="table-wrap">
              {kind === 'order' ? (
                <table className="audit-table">
                  <thead>
                    <tr><th>Row</th><th>Year / Era</th><th>Title</th><th>Series / Film</th><th>Episode Numbers</th><th>Notes</th></tr>
                  </thead>
                  <tbody>
                    {mappedRows.orderRows.slice(0, 6).map((row) => (
                      <tr key={row.sourceRow}>
                        <td className="mono faint">{row.sourceRow}</td>
                        <td>{row.yearRaw || <span className="faint">(inherit)</span>}</td>
                        <td><strong>{row.titleRaw || <span className="faint">(missing)</span>}</strong></td>
                        <td>{row.typeRaw || <span className="faint">—</span>}</td>
                        <td>{row.episodeLabelRaw || <span className="faint">—</span>}</td>
                        <td>{row.notesRaw || <span className="faint">—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="audit-table">
                  <thead>
                    <tr><th>Row</th><th>#</th><th>Series</th><th>Episode</th><th>Name</th><th>Original Air Date</th><th>Source</th></tr>
                  </thead>
                  <tbody>
                    {mappedRows.episodeRows.slice(0, 6).map((row) => (
                      <tr key={row.sourceRow}>
                        <td className="mono faint">{row.sourceRow}</td>
                        <td>{row.numberRaw || '—'}</td>
                        <td><strong>{row.series || <span className="faint">(missing)</span>}</strong></td>
                        <td className="mono">{row.codeRaw || '—'}</td>
                        <td>{row.nameRaw || <span className="faint">(missing)</span>}</td>
                        <td>{row.airDate ?? <span style={{ color: 'var(--warning)' }}>{row.airDateRaw || 'not in source'}</span>}</td>
                        <td>{row.sourceRaw || <span className="faint">—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 14 }}>
              <button type="button" className="btn btn-primary" onClick={commitImport} disabled={mappingIssues.length > 0 || Boolean(duplicateRecord && !overrideDuplicate)}>
                <Upload size={15} /> Commit import to draft
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setWorkbook(null); setSourceName(''); setError(null); }}>
                Cancel
              </button>
              <span className="faint" style={{ fontSize: 12 }}>
                Creates {kind === 'order' ? 'an order with works/eras auto-created when needed' : 'episode records, seasons and an episodic order; existing episodes are reused, never duplicated'}.
              </span>
            </div>
          </div>
        </>
      )}

      {draft.importHistory.length > 0 && (
        <div className="admin-panel">
          <h3>Recent imports ({draft.importHistory.length})</h3>
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table className="audit-table">
              <thead><tr><th>When</th><th>Franchise</th><th>Kind</th><th>Source</th><th>Summary</th><th>Hash</th></tr></thead>
              <tbody>
                {draft.importHistory.slice(0, 12).map((record) => (
                  <tr key={record.id}>
                    <td className="faint">{new Date(record.at).toLocaleString()}</td>
                    <td>{draft.franchises.find((f) => f.id === record.franchiseId)?.name ?? record.franchiseId}</td>
                    <td><span className="tag">{record.kind}</span></td>
                    <td>{record.sourceName}{record.sourceUrl ? <div className="faint" style={{ fontSize: 11 }}>{record.sourceUrl.slice(0, 48)}…</div> : null}</td>
                    <td>{record.summary}</td>
                    <td className="mono faint">{record.hash ? `${record.hash.slice(0, 10)}…` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
