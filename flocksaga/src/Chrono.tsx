import { journey, progressKey } from "./journey";
import mcuCovers from "./data/mcuCovers.json";
import covers from "./data/covers.json";
import { Zap, Clock3, Crosshair } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  HashRouter,
  Link,
  NavLink,
  Routes,
  Route,
  useParams,
} from "react-router-dom";
import {
  ArrowRight,
  ArrowLeft,
  Layers,
  Sun,
  Moon,
  Share2,
  Search,
  Check,
  ChevronDown,
  Orbit,
  Settings2,
  Bookmark,
  LibraryBig,
  ExternalLink,
} from "lucide-react";
import type { Library, Franchise, Tab, Row } from "./sheets";
const Studio = lazy(() => import("./Studio"));
const ref = (t: Tab) => !!t.reference;
const url = (
  f: Franchise,
  t = f.tabs.find(
    (x) =>
      x.id === (f.id === "arrow" ? "arrow-1" : f.id === "mcu" ? "mcu-4" : ""),
  ) || f.tabs[0],
) => "/timeline/" + f.id + "/" + t.id;
const cardImages: Record<string, string> = {
  arrow: "./arrow-crossover.webp",
  mcu: "./mcu-endgame.webp",
};
const art = (f: Franchise, card = false) =>
  !f.art && !["arrow", "mcu", "jurassicworld"].includes(f.id)
    ? { backgroundImage: "linear-gradient(140deg,#6b59bc,#111826)" }
    : {
        backgroundImage:
          'url("' +
          (f.art || (card && cardImages[f.id]) || "./" + f.id + ".jpg") +
          '")',
      };
const label = (t: Tab) =>
  t.name === "EPISODIC RELEASE ORDER" ? "Episodic Release Order" : t.name;
type Progress = Record<string, boolean>;
function count(t: Tab, done: Progress) {
  const rows = t.rows.filter((r) => !r.heading);
  const n = rows.filter((r) => done[progressKey(t, r)]).length;
  return {
    n,
    total: rows.length,
    percent: Math.round((n * 100) / (rows.length || 1)),
  };
}
function Home({
  items,
  done,
  progress = false,
}: {
  items: Franchise[];
  done: Progress;
  progress?: boolean;
}) {
  const started = items.flatMap((f) =>
    f.tabs
      .filter((t) => count(t, done).n)
      .map((t) => ({ f, t, ...count(t, done) })),
  );
  return (
    <>
      <div className="intro">
        <small>Movies Flock</small>
        <h1>
          {progress ? "My progress" : "Choose your universe"}
          <em>.</em>
        </h1>
        <p>
          {progress
            ? "Watched entries are saved in this browser."
            : "Explore watch orders, follow crossovers and track your progress."}
        </p>
      </div>
      {!progress && (
        <div className="cards">
          {items.map((f) => {
            const n = f.tabs.filter((t) => !ref(t)).length;
            return (
              <Link
                to={url(f)}
                key={f.id}
                className="poster"
                style={art(f, true)}
              >
                <span className="tag">
                  <Layers size={16} />
                  {n} timeline{n !== 1 ? "s" : ""}
                </span>
                <div>
                  <h2>{f.name}</h2>
                  <span>
                    Explore timelines <ArrowRight size={19} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      {progress && !started.length && (
        <p>
          Mark a row as watched to see it here.{" "}
          <Link to="/">Browse franchises</Link>
        </p>
      )}
      {!!started.length && (
        <section>
          <h3>Continue watching</h3>
          {started.map(({ f, t, n, total, percent }) => (
            <Link className="resume" to={url(f, t)} key={t.id}>
              <div className="thumb" style={art(f)} />
              <div>
                {f.name} · {label(t)}
                <progress value={n} max={total} />
              </div>
              {n}/{total} · {percent}% <ArrowRight />
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
function Journey({ t, done }: { t: Tab; done: Progress }) {
  const { time, left, missing, estimated } = journey(t, done);
  return (
    <details className="journey">
      <summary>
        <Clock3 aria-hidden="true" />
        <span aria-live="polite">
          <b>{estimated && "≈ "}{time}{missing && time !== "Unknown" ? "+" : ""}</b>
          Watch time left
        </span>
        <span><b>{left}</b>Stops left</span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <p>
        Journey left covers this entire order, including filtered-out entries.
        Books and comics count as stops only.
        {estimated && " Estimates use 42 minutes per episode, 2 hours per film and 5 minutes per short when runtimes are missing."}
        {!!missing && " Excluded from watch time due to missing durations or episode counts: " + missing + "."}
        {t.id.startsWith("jurassicworld-") && (
          <> Story order uses in-universe years. Release order uses release years.
            {" "}Season runtimes from TVmaze for{" "}
            <a href="https://www.tvmaze.com/shows/42435/jurassic-world-camp-cretaceous">Camp Cretaceous</a>
            {" "}and{" "}
            <a href="https://www.tvmaze.com/shows/74883/jurassic-world-chaos-theory">Chaos Theory</a>.
          </>
        )}
      </p>
    </details>
  );
}

function Reader({
  items,
  done,
  mark,
}: {
  items: Franchise[];
  done: Progress;
  mark: (id: string) => void;
}) {
  const { fid, tid } = useParams();
  useEffect(() => {
    window.scrollTo(0, 0);
    const nav = document.querySelector<HTMLElement>(".tabs");
    const selected =
      nav?.querySelector<HTMLElement>(".active") ||
      nav?.querySelector("select");
    if (nav && selected)
      nav.scrollLeft =
        selected.offsetLeft - (nav.clientWidth - selected.offsetWidth) / 2;
  }, [fid, tid]);
  const f = items.find((f) => f.id === fid),
    t = f?.tabs.find((t) => t.id === tid);
  if (!f || !t)
    return <Link to="/">Timeline unavailable · Return to library</Link>;
  return (
    <div className={f.id}>
      <div className="banner" style={art(f)}>
        <Link to="/">
          <ArrowLeft /> All franchises
        </Link>
        {fid === "mcu" && (
          <div className="agency">
            <Clock3 /> TVA · Time Variance Authority
          </div>
        )}
        {fid === "arrow" && (
          <div className="agency">
            <Crosshair /> S.T.A.R. Labs
          </div>
        )}
        <h1>{f.name}</h1>
        {fid === "mcu" && (
          <img
            className="loki-art"
            src="/loki.svg"
            alt="Loki seated, holding the branching timelines in both hands"
          />
        )}
        {!ref(t) && <Journey t={t} done={done} />}
        {fid === "arrow" && (
          <svg
            className="speed"
            aria-hidden="true"
            viewBox="0 0 300 100"
            preserveAspectRatio="none"
          >
            <path d="M0 85L55 68 41 81 152 36 134 55 225 13 210 32 300 0M135 53L222 40 211 52 273 35M210 32L256 61 249 49 300 82" />
            <path
              d="M200 17L180 53H197L182 88 226 39H207L222 17Z"
              fill="currentColor"
            />
          </svg>
        )}
      </div>
      <div className="tabs">
        {f.tabs
          .filter((x) => !ref(x))
          .map((x) => (
            <NavLink key={x.id} to={url(f, x)}>
              <span>{label(x)}</span>
              <span>
                {label(x)
                  .replace("Arrowverse ", "")
                  .replace("Multiverse Order", "Multiverse")
                  .replace("Watch Order Only", "Watch Order")
                  .replace("Episodic Release Order", "Episodic")}
              </span>
            </NavLink>
          ))}
        {f.tabs.some(ref) && (
          <select
            aria-label="Reference sheets"
            value={ref(t) ? url(f, t) : ""}
            onChange={(e) => (location.hash = e.target.value)}
          >
            <option disabled value="">
              References
            </option>
            {f.tabs.filter(ref).map((x) => (
              <option key={x.id} value={url(f, x)}>
                {x.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <Sheet key={t.id} t={t} done={done} mark={mark} />
    </div>
  );
}
function mcuPoster(row: Row) {
  const series = row.kind === "TV show";
  const catalog: Record<string, string> = series
    ? mcuCovers.series
    : mcuCovers.movie;
  const name = series
    ? row.cells[0].replace(/[ *]+$/, "").replace(/ S\d+$/, "")
    : row.cells[2]?.split(/\s+\d+:\d+|\s+\*/)[0].trim();
  if (Object.hasOwn(catalog, name))
    return `./posters/mcu/${catalog[name]}.webp`;
}

function TrailDinosaur() {
  return (
    <svg className="trail-dino" viewBox="0 0 48 44" aria-hidden="true">
      <g stroke="#251910" strokeWidth="1.8" strokeLinejoin="round">
        <path fill="#d88a31" d="M22 26l7 6-3 6 5 2v2h-9l1-8-7-4z" />
        <path fill="#80d6ae" d="M9 22l2-6 5 3 1-7 5 3 1-7 6 5-8 11z" />
        <path fill="#ffbf51" d="M2 14q8 11 16 4l6-6Q24 1 33 2l8 2q5 1 5 7v3H34l8 3q-2 4-10 3l-2 4 5 1-1 4-6-2Q17 39 6 26z" />
        <path fill="#ffbf51" d="M19 24q-8 1-4 9l-5 5v3h10l-2-4 5-7" />
      </g>
      <circle cx="33" cy="9" r="2.6" fill="#251910" />
      <circle cx="34" cy="8" r=".9" fill="white" />
      <circle cx="42" cy="10" r="1" fill="#251910" />
    </svg>
  );
}

function Sheet({
  t,
  done,
  mark,
}: {
  t: Tab;
  done: Progress;
  mark: (id: string) => void;
}) {
  const [q, search] = useState(""),
    [filters, set] = useState(["", "", ""]),
    [copied, copy] = useState(false);
  const [collapsed, collapse] = useState(false);
  const { n, total, percent } = count(t, done);
  const options = [new Set<string>(), new Set<string>(), new Set<string>()];
  const groups: { name: string; rows: Row[]; id: string }[] = [];
  let year = "",
    section = "",
    matches = 0;
  const reference = ref(t);
  const earth = t.id.startsWith("mcu-") ? t.columns.indexOf("EARTH") : -1;
  const query = q.trim().toLowerCase();
  const active = !!q || filters.some(Boolean);
  useEffect(() => collapse(false), [q, filters]);
  useEffect(() => {
    if (!t.id.startsWith("mcu-") || reference) return;
    let observer: IntersectionObserver;
    function observeBranches() {
      observer?.disconnect();
      if (
        !matchMedia(
          "(max-width: 780px) and (prefers-reduced-motion: no-preference)",
        ).matches
      )
        return;
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            entry.target.classList.toggle("charged", entry.isIntersecting);
        },
        { rootMargin: `-${innerHeight * 0.28}px 0px -${innerHeight * 0.32}px` },
      );
      document
        .querySelectorAll(".mcu .group summary")
        .forEach((node) => observer.observe(node));
    }
    observeBranches();
    window.addEventListener("resize", observeBranches);
    return () => {
      window.removeEventListener("resize", observeBranches);
      observer?.disconnect();
    };
  }, [t, reference, q, filters, collapsed]);
  for (const row of t.rows) {
    const mainEarth = row.cells[earth] === "199999";
    const c = mainEarth ? row.cells.slice() : row.cells;
    if (mainEarth) c[earth] = "616 / 199999";
    if (row.heading && c[0]) {
      section = c[0];
      year = "";
    }
    const date = c[t.year];
    if (!row.heading && t.year >= 0)
      year = /^year$/i.test(t.columns[t.year])
        ? date || year
        : date?.match(/\b\d{4}\b(?: BC)?/)?.[0] || date || "Undated";
    const fields = [
      c[t.series]?.replace(/\s+season\s+\d+.*$/i, ""),
      year,
      c[t.type] || row.kind,
    ];
    if (!row.heading) fields.forEach((v, i) => v && options[i].add(v));
    if (
      filters.some((v, i) => v && v !== fields[i]) ||
      (!(mainEarth && /^(earth[- ]?)(616|199999)$/.test(query)) &&
        !c.join(" ").toLowerCase().includes(query))
    )
      continue;
    const name = row.heading && c[0] ? section : year || t.name;
    if (groups.at(-1)?.name !== name)
      groups.push({ name, rows: [], id: row.id });
    groups.at(-1)!.rows.push(mainEarth ? { ...row, cells: c } : row);
    matches++;
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      copy(true);
      setTimeout(() => copy(false), 2000);
    } catch {
      prompt("Copy timeline link", location.href);
    }
  }
  return (
    <>
      <div className="meter">
        {!reference && (
          <>
            <strong>{percent}%</strong>
            <progress value={n} max={total || 1} />
            <span>
              {n} / {total} {t.id.startsWith("jurassicworld-") ? "complete" : "watched"}
            </span>
          </>
        )}
        <button onClick={share}>
          <Share2 />
          {copied ? "Copied" : "Share"}
        </button>
      </div>
      {earth >= 0 && (
        <aside className="earth-note">
          <strong>Earth-616</strong> and <strong>Earth-199999</strong> both
          refer to the main MCU timeline in this guide.
          <details>
            <summary>
              <ChevronDown aria-hidden="true" /> Why two numbers?
            </summary>
            <p>
              <strong>Earth-616</strong> is the label Marvel Studios uses for
              the MCU’s Sacred Timeline in{" "}
              <em>Doctor Strange in the Multiverse of Madness</em>,{" "}
              <em>Deadpool &amp; Wolverine</em>, and{" "}
              <em>The Marvel Cinematic Universe: An Official Timeline</em>.
            </p>
            <p>
              <strong>Earth-199999</strong> is the number Marvel Comics assigned
              to the MCU in the 2008{" "}
              <em>Official Handbook of the Marvel Universe A to Z</em>. You’ll
              also hear it in <em>Spider-Man: Across the Spider-Verse</em>.
            </p>
            <p>
              Marvel Comics has long used Earth-616 for its main continuity.
              That’s why some fans, databases, and even MCU actor Iman Vellani
              use Earth-199999 to distinguish the films from the comics.
            </p>
          </details>
        </aside>
      )}
      {t.intro.length > 0 && (
        <details className="notes">
          <summary>Sheet notes & legend</summary>
          {t.intro.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </details>
      )}
      {!!t.rows.length && (
        <div className="filters">
          <label>
            <Search />
            <input
              type="search"
              placeholder="Search this timeline"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {options.map(
            (o, i) =>
              o.size > 0 && (
                <select
                  aria-label={["Series", "Year", "Content type"][i]}
                  key={i}
                  value={filters[i]}
                  onChange={(e) =>
                    set(filters.map((v, j) => (j === i ? e.target.value : v)))
                  }
                >
                  <option value="">
                    All {["series", "years", "types"][i]}
                  </option>
                  {[...o].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ),
          )}
          {active && (
            <button
              onClick={() => {
                search("");
                set(["", "", ""]);
              }}
            >
              Clear
            </button>
          )}
        </div>
      )}
      <div className="tools">
        {active && <span>{matches} results</span>}
        {t.source && (
          <a target="_blank" rel="noreferrer" href={t.source}>
            Original sheet <ExternalLink size={14} />
          </a>
        )}
        {groups.length > 1 && (
          <button onClick={() => collapse(!collapsed)}>
            {collapsed ? "Expand all" : "Collapse all"}
          </button>
        )}
      </div>
      {!t.rows.length && <p className="guide">{t.columns.join(" ")}</p>}
      <div className={reference ? "rail reference" : "rail"}>
        {t.id.startsWith("jurassicworld-") && matches > 0 && <TrailDinosaur />}
        {groups.map((g) => {
          const rows = g.rows.filter(
            (r) => !(r.heading && r.cells[0] === g.name),
          );
          if (!rows.length) return <h3 key={g.id}>{g.name}</h3>;
          return (
            <details
              className="group"
              key={g.id + collapsed + active}
              open={!collapsed}
            >
              <summary>
                <ChevronDown />
                {g.name}
                <span>{rows.filter((r) => !r.heading).length}</span>
              </summary>
              <table>
                <thead>
                  <tr>
                    {!reference && <th aria-label="Watched" />}
                    {t.columns.map((s, i) => (
                      <th key={i}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const id = progressKey(t, r);
                    const title = r.cells[t.series];
                    const cover =
                      !reference && !r.heading && t.id.startsWith("mcu-")
                        ? mcuPoster(r)
                        : t.id.startsWith("arrow-") &&
                            Object.hasOwn(covers, title)
                          ? covers[title as keyof typeof covers]
                          : undefined;
                    return (
                      <tr key={id} className={done[id] ? "watched" : ""}>
                        {!reference && (
                          <td>
                            {!r.heading && (
                              <button
                                className="check"
                                aria-label={(r.cells[t.type] === "Book" ? "Read " : "Watched ") + r.cells.join(" ")}
                                aria-pressed={!!done[id]}
                                onClick={() => mark(id)}
                              >
                                {done[id] && <Check />}
                              </button>
                            )}
                          </td>
                        )}
                        {r.cells.map((s, i) => (
                          <td
                            key={i}
                            data-col={t.columns[i]}
                            className={[
                              r.red?.includes(i) ||
                              (/notes/i.test(t.columns[i]) &&
                                /crossover/i.test(s))
                                ? "red"
                                : "",
                              i === t.series ? "title" : "",
                              !s ? "empty" : "",
                              i === t.year && s === g.name ? "same-year" : "",
                              i === 0 && r.kind === "TV show" ? "italic" : "",
                              r.grey ? "grey" : "",
                              r.kind === "Clip / short" && i === 0
                                ? "short"
                                : "",
                            ].join(" ")}
                          >
                            {i === t.series && cover && (
                              <img
                                loading="lazy"
                                className="cover"
                                alt=""
                                src={cover}
                              />
                            )}
                            {r.red?.includes(i) && /crossover/i.test(s) && (
                              <Zap aria-hidden="true" className="bolt" />
                            )}
                            {r.links?.[i] ? (
                              <a
                                href={r.links[i]}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {s}
                              </a>
                            ) : (
                              s
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </details>
          );
        })}
      </div>
    </>
  );
}
export default function Chrono() {
  const [data, save] = useState<Library>(),
    [error, fail] = useState(false);
  const [light, toggle] = useState(localStorage.theme === "light");
  const [done, update] = useState<Progress>(() =>
    JSON.parse(localStorage.chronoDone || "{}"),
  );
  useEffect(() => {
    let version = "";
    let busy = false;
    const controller = new AbortController();
    async function refresh() {
      if (
        busy ||
        (version && (document.hidden || location.hash.startsWith("#/admin")))
      )
        return;
      busy = true;
      try {
        const response = await fetch(
          import.meta.env.DEV ? "./library.json" : "/api/library",
          {
            headers: version ? { "If-None-Match": '"' + version + '"' } : {},
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (response.status === 304) return;
        if (!response.ok) throw Error("Library unavailable");
        const next = await response.json();
        if (next.version !== version) save(next);
        version = next.version;
        fail(false);
      } catch {
        if (!version && !controller.signal.aborted) fail(true);
      } finally {
        busy = false;
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = localStorage.theme = light
      ? "light"
      : "dark";
  }, [light]);
  function mark(id: string) {
    const next = { ...done };
    if (next[id]) delete next[id];
    else next[id] = true;
    localStorage.chronoDone = JSON.stringify(next);
    update(next);
  }
  return (
    <HashRouter>
      <header>
        <nav>
          <Link className="brand" to="/">
            <Orbit />
            Chrono<b>Flock</b>
          </Link>
          <NavLink to="/" aria-label="Library">
            <LibraryBig />
            <span>Library</span>
          </NavLink>
          <NavLink to="/progress" aria-label="My progress">
            <Bookmark />
            <span>My progress</span>
          </NavLink>
          <button aria-label="Toggle theme" onClick={() => toggle(!light)}>
            {light ? <Moon /> : <Sun />}
          </button>
        </nav>
      </header>
      <main>
        {data ? (
          <Routes>
            <Route path="/" element={<Home items={data.items} done={done} />} />
            <Route
              path="/progress"
              element={<Home items={data.items} done={done} progress />}
            />
            <Route
              path="/timeline/:fid/:tid"
              element={<Reader items={data.items} done={done} mark={mark} />}
            />
            <Route
              path="/admin"
              element={
                <Suspense fallback="Loading editor…">
                  <Studio data={data} save={save} />
                </Suspense>
              }
            />
            <Route path="*" element={<Link to="/">Return to library</Link>} />
          </Routes>
        ) : error ? (
          "Unable to load timelines. Please reload."
        ) : (
          "Loading timelines…"
        )}
      </main>
      <footer>
        <span>ChronoFlock · A Movies Flock project</span>
        <Link to="/admin">
          <Settings2 /> Admin
        </Link>
      </footer>
    </HashRouter>
  );
}
