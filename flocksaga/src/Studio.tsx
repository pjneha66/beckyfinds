import { useState } from "react";
import { parseSheets, type Library, type Tab } from "./sheets";
export default function Studio({
  data,
  save,
}: {
  data: Library;
  save: (lib: Library) => void;
}) {
  const [key, password] = useState(""),
    [ok, login] = useState(false),
    [msg, say] = useState("");
  const [sync, setSync] = useState<{
    checked: string;
    results: Record<string, string>;
  } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [draft, edit] = useState(() => structuredClone(data)),
    [fi, pick] = useState(0),
    [ti, tab] = useState(0),
    [ri, row] = useState(0),
    [link, url] = useState("");
  const f = draft.items[fi],
    t = f.tabs[ti],
    r = t?.rows[ri];
  function refresh() {
    setDirty(true);
    edit({ ...draft });
    say("Unpublished changes");
  }
  async function api(path: string, body?: Library) {
    const res = await fetch("/api/" + path, {
      method: path === "sync" ? "POST" : body ? "PUT" : "GET",
      headers: { Authorization: "Bearer " + key },
      body: body && JSON.stringify(body),
    });
    if (!res.ok || res.headers.get("content-type")?.includes("html"))
      throw Error(
        res.ok
          ? "Use the Cloudflare deployment for admin access."
          : (await res.text()).slice(0, 150),
      );
    return res;
  }
  async function run(action: () => Promise<void>) {
    say("Working…");
    try {
      await action();
    } catch (e) {
      say(String(e));
    }
  }
  function append(tabs: Tab[]) {
    if (!tabs.length) throw Error("No readable sheets");
    tab(f.tabs.length);
    row(0);
    f.tabs.push(...tabs);
    refresh();
  }
  function move(to: number) {
    t.rows.splice(ri, 1);
    t.rows.splice(to, 0, r);
    row(to);
    refresh();
  }
  if (!ok)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            setSync(await (await api("login")).json());
            login(true);
            say("");
          });
        }}
      >
        <h1>Admin</h1>
        <input
          required
          type="password"
          aria-label="Admin key"
          placeholder="Admin key"
          value={key}
          onChange={(e) => password(e.target.value.trim())}
        />
        <button>Sign in</button>
        <p>{msg}</p>
      </form>
    );
  return (
    <div className="studio">
      <h1>Timeline editor</h1>
      <p>
        Changes stay in this tab until you publish. Leaving discards the draft.
      </p>
      <fieldset disabled={msg === "Working…"}>
        <legend>Google Sheets</legend>
        <p>
          Checks every 15 minutes. Changes in a linked sheet replace edits to
          that tab. Publish drafts before syncing manually.
        </p>
        {sync && (
          <p>
            Last checked {new Date(sync.checked).toLocaleString()}
            <br />
            Arrowverse · {sync.results.arrow}
            <br />
            MCU · {sync.results.mcu}
          </p>
        )}
        <button
          disabled={dirty}
          onClick={() =>
            run(async () => {
              setSync(await (await api("sync")).json());
              const latest = await (
                await fetch("/api/library", { cache: "no-store" })
              ).json();
              save(latest);
              edit(structuredClone(latest));
              row(0);
              tab(0);
              pick(0);
              say("Sheet check complete");
            })
          }
        >
          Sync now
        </button>
      </fieldset>
      <fieldset disabled={msg === "Working…"}>
        <div>
          <select
            aria-label="Franchise"
            value={fi}
            onChange={(e) => {
              pick(+e.target.value);
              tab(0);
              row(0);
            }}
          >
            {draft.items.map((x, i) => (
              <option key={x.id} value={i}>
                {x.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              const name = prompt("Franchise name")?.trim();
              if (name) {
                pick(draft.items.length);
                draft.items.push({ name, id: crypto.randomUUID(), tabs: [] });
                tab(0);
                row(0);
                refresh();
              }
            }}
          >
            Add franchise
          </button>
          <input
            aria-label="Franchise name"
            value={f.name}
            onChange={(e) => {
              f.name = e.target.value;
              refresh();
            }}
          />
          <input
            placeholder="Poster URL (https)"
            value={f.art || ""}
            onChange={(e) => {
              f.art = e.target.value;
              refresh();
            }}
          />
        </div>
        <h3>Import as new tabs</h3>
        <div>
          <input
            type="file"
            accept=".xls,.xlsx,.csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                run(async () => {
                  const tabs = parseSheets(await file.arrayBuffer());
                  if (tabs.length === 1 && tabs[0].name === "Sheet1")
                    tabs[0].name = file.name;
                  append(tabs);
                });
              e.target.value = "";
            }}
          />
          <input
            placeholder="Public Google Sheets URL"
            value={link}
            onChange={(e) => url(e.target.value)}
          />
          <button
            onClick={() =>
              run(async () => {
                const id = link.match(
                  /^https:\/\/docs.google.com\/spreadsheets\/d\/([\w-]+)/,
                )?.[1];
                if (!id) throw Error("Enter a Google Sheets link");
                append(
                  parseSheets(
                    await (await api("sheet?id=" + id)).arrayBuffer(),
                    "",
                    "https://docs.google.com/spreadsheets/d/" + id + "/edit",
                  ),
                );
              })
            }
          >
            Import Google Sheets
          </button>
          <button
            onClick={() => {
              const name = prompt("Timeline name")?.trim(),
                cols = name && prompt("Column names, separated by commas");
              if (name && cols)
                append([
                  {
                    id: crypto.randomUUID(),
                    name,
                    columns: cols.split(",").map((c) => c.trim()),
                    rows: [],
                    intro: [],
                    series: -1,
                    year: -1,
                    type: -1,
                  },
                ]);
            }}
          >
            Add timeline
          </button>
        </div>
        {t && (
          <>
            <h3>Timeline and columns</h3>
            <div>
              <select
                aria-label="Timeline"
                value={ti}
                onChange={(e) => {
                  tab(+e.target.value);
                  row(0);
                }}
              >
                {f.tabs.map((x, i) => (
                  <option key={x.id} value={i}>
                    {x.name}
                  </option>
                ))}
              </select>
              <input
                aria-label="Timeline name"
                value={t.name}
                onChange={(e) => {
                  t.name = e.target.value;
                  refresh();
                }}
              />
              <button
                onClick={() => {
                  if (confirm("Remove " + t.name + " from draft?")) {
                    f.tabs.splice(ti, 1);
                    tab(0);
                    row(0);
                    refresh();
                  }
                }}
              >
                Remove tab
              </button>
            </div>
            <div>
              {t.columns.map((c, i) => (
                <input
                  key={i}
                  aria-label={"Column " + (i + 1)}
                  value={c}
                  onChange={(e) => {
                    t.columns[i] = e.target.value;
                    refresh();
                  }}
                />
              ))}
            </div>
            <div>
              {(["series", "year", "type"] as const).map((k) => (
                <label key={k}>
                  {k} filter{" "}
                  <select
                    value={t[k]}
                    onChange={(e) => {
                      t[k] = +e.target.value;
                      refresh();
                    }}
                  >
                    <option value={-1}>None</option>
                    {t.columns.map((c, i) => (
                      <option key={i} value={i}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <h3>Records</h3>
            <div>
              <select
                aria-label="Record"
                value={ri}
                onChange={(e) => row(+e.target.value)}
              >
                {t.rows.map((x, i) => (
                  <option key={x.id} value={i}>
                    {i + 1}. {x.cells.filter(Boolean).join(" · ").slice(0, 85)}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  row(t.rows.length);
                  t.rows.push({
                    id: crypto.randomUUID(),
                    cells: t.columns.map(() => ""),
                  });
                  refresh();
                }}
              >
                Add row
              </button>
              {r && (
                <>
                  <button disabled={!ri} onClick={() => move(ri - 1)}>
                    Move up
                  </button>
                  <button
                    disabled={ri === t.rows.length - 1}
                    onClick={() => move(ri + 1)}
                  >
                    Move down
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("Remove row?")) {
                        t.rows.splice(ri, 1);
                        row(Math.max(0, ri - 1));
                        refresh();
                      }
                    }}
                  >
                    Remove row
                  </button>
                </>
              )}
            </div>
            {r && (
              <div>
                {r.cells.map((v, i) => (
                  <label key={i}>
                    {t.columns[i]}
                    <textarea
                      value={v}
                      onChange={(e) => {
                        r.cells[i] = e.target.value;
                        refresh();
                      }}
                    />
                  </label>
                ))}
              </div>
            )}
          </>
        )}
        <button
          className="publish"
          onClick={() =>
            run(async () => {
              if (
                draft.items.some(
                  (x) =>
                    !x.name.trim() ||
                    !x.tabs.length ||
                    x.tabs.some(
                      (s) =>
                        !s.name.trim() ||
                        (!s.reference &&
                          (!s.rows.length ||
                            s.rows.some(
                              (r) => !r.cells.some((v) => v.trim()),
                            ))),
                    ) ||
                    (x.art && !/^https:\/\//.test(x.art)),
                )
              )
                throw Error(
                  "Check names, empty timelines or records, and poster URLs.",
                );
              const result = await (await api("library", draft)).json();
              setDirty(false);
              draft.version = result.version;
              save(structuredClone(draft));
              say("Published to ChronoFlock");
            })
          }
        >
          Publish changes
        </button>
      </fieldset>
      <p role="status">{msg}</p>
    </div>
  );
}
