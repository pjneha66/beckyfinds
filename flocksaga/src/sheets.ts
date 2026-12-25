import * as XLSX from "xlsx";
export type Row = {
  id: string;
  cells: string[];
  kind?: string;
  heading?: boolean;
  red?: number[];
  links?: Record<number, string>;
  grey?: boolean;
};
export type Tab = {
  id: string;
  name: string;
  columns: string[];
  rows: Row[];
  intro: string[];
  series: number;
  year: number;
  type: number;
  reference?: boolean;
  source?: string;
};
export type Franchise = { id: string; name: string; tabs: Tab[]; art?: string };
export type Library = { version: string; items: Franchise[] };

export function parseSheets(bytes: ArrayBuffer, seed = "", source = ""): Tab[] {
  const book = XLSX.read(bytes, {
    type: "array",
    cellStyles: true,
    bookFiles: true,
    raw: true,
  });
  return book.SheetNames.map((name, i) => {
    const sheet = book.Sheets[name];
    const data = XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      raw: false,
      defval: "",
      range: 0,
      blankrows: true,
    });
    let width = data[0]?.length || 0;
    while (width && !data.some((row) => row[width - 1])) width--;
    for (const row of data) row.length = width;
    const mcu = data.findIndex((r) => r[0] === "SERIES" && r[1] === "EP. #");
    const arrow =
      data[0]?.join("|") === "Year|Title|Series/Film|Episode Numbers|Notes";
    const episodes = data[0]?.[4] === "Original Air Date";
    const header =
      mcu >= 0
        ? mcu
        : seed === "mcu" && name === "Earth List"
          ? 1
          : data.findIndex((r) => r.some(Boolean));
    const columns = data[header] || [];
    const find = (re: RegExp) => columns.findIndex((c) => re.test(c));
    const rows: Row[] = [];
    // The MCU legend uses font styles, which SheetJS omits from individual cells.
    const fonts = new Map<number, any>();
    if (mcu >= 0) {
      const raw = book as any;
      const xml =
        raw.files?.["xl/worksheets/sheet" + (i + 1) + ".xml"]?.content;
      if (xml)
        for (const [, num, id] of new TextDecoder()
          .decode(xml)
          .matchAll(/<c r="A(\d+)" s="(\d+)"/g))
          fonts.set(+num, raw.Styles.Fonts[raw.Styles.CellXf[id].fontId]);
    }
    data.forEach((cells, r) => {
      if (r <= header || !cells.some(Boolean)) return;
      const row: Row = { id: String(r + 1), cells };
      const font = fonts.get(r + 1);
      if (mcu >= 0) {
        if (cells.filter(Boolean).length === 1) row.heading = true;
        else
          row.kind = font?.strike
            ? "Clip / short"
            : font?.bold
              ? "Film"
              : font?.italic
                ? "TV show"
                : undefined;
        if (sheet["A" + (r + 1)]?.s?.fgColor?.rgb === "CCCCCC") row.grey = true;
      }
      if (episodes) row.kind = "Episode";
      if (arrow && !cells[2] && !cells[3] && !cells[4]) row.heading = true;
      cells.forEach((v, c) => {
        if (!v) return;
        const cell = sheet[XLSX.utils.encode_cell({ r, c })];
        if (/^https?:\/\//i.test(cell?.l?.Target))
          (row.links ??= {})[c] = cell.l.Target;
        if (
          cell?.s?.fgColor?.rgb === "FF0000" ||
          (/notes/i.test(columns[c]) && /crossover/i.test(v))
        )
          (row.red ??= []).push(c);
      });
      rows.push(row);
    });
    return {
      id: seed ? seed + "-" + i : crypto.randomUUID(),
      reference: seed === "mcu" && mcu < 0,
      name,
      columns,
      rows,
      source,
      intro: data.slice(0, Math.max(0, header)).flat().filter(Boolean),
      series: find(/^(series|title|show|name)$/i),
      year: find(/^(year|date|original air date|release date)$/i),
      type: find(/^(type|content type|series\/film|format)$/i),
    };
  }).filter((t) => t.columns.length);
}
