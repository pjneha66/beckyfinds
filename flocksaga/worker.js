import { readUpdates, keepProgress } from "./src/sync.ts";
import { DurableObject } from "cloudflare:workers";

export class Catalog extends DurableObject {
  async sync() {
    const seed = await (
      await this.env.ASSETS.fetch(
        "https://flocksaga.prahabrowser.workers.dev/library.json",
      )
    ).json();
    const results = {};
    for (const f of seed.items.filter((item) =>
      ["arrow", "mcu"].includes(item.id),
    )) {
      try {
        const response = await fetch(
          f.tabs[0].source.replace(/\/edit$/, "/export?format=xlsx"),
          {
            signal: AbortSignal.timeout(30000),
          },
        );
        if (!response.ok)
          throw Error("Google Sheets returned " + response.status);
        const bytes = await response.arrayBuffer();
        if (
          bytes.byteLength > 5000000 ||
          new DataView(bytes).getUint32(0) !== 0x504b0304
        )
          throw Error("Invalid workbook download");
        const tabs = readUpdates(f, bytes);
        results[f.id] = this.ctx.storage.transactionSync(() => {
          const sql = this.ctx.storage.sql;
          sql.exec(
            "CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, body TEXT)",
          );
          const current = this.current();
          const library = current
            ? JSON.parse(current.body)
            : structuredClone(seed);
          const item = library.items.find((item) => item.id === f.id);
          let changes = 0;
          for (const tab of tabs) {
            const index = item?.tabs.findIndex((t) => t.id === tab.id);
            if (index == null || index < 0) continue;
            const raw = JSON.stringify(tab);
            const before =
              sql
                .exec("SELECT body FROM sources WHERE id=?", tab.id)
                .toArray()[0]?.body ??
              JSON.stringify(f.tabs.find((t) => t.id === tab.id));
            if (raw === before) continue;
            keepProgress(item.tabs[index], tab);
            item.tabs[index] = tab;
            sql.exec("INSERT OR REPLACE INTO sources VALUES(?,?)", tab.id, raw);
            changes++;
          }
          if (changes) {
            const version = crypto.randomUUID();
            const body = JSON.stringify({ ...library, version });
            if (new TextEncoder().encode(body).length > 1900000)
              throw Error("Library exceeds 1.9 MB");
            sql.exec(
              "INSERT OR REPLACE INTO catalog VALUES(1,?,?)",
              version,
              body,
            );
          }
          return changes ? changes + (changes === 1 ? " tab updated" : " tabs updated") : "Up to date";
        });
      } catch (error) {
        console.error(f.id, error.message);
        results[f.id] = "Sync failed. Last published data retained.";
      }
    }
    const status = { checked: new Date().toISOString(), results };
    await this.ctx.storage.put("sync", status);
    return status;
  }
  async status() {
    return (await this.ctx.storage.get("sync")) ?? null;
  }
  current() {
    const sql = this.ctx.storage.sql;
    sql.exec(
      "CREATE TABLE IF NOT EXISTS catalog (id INTEGER PRIMARY KEY, version TEXT, body TEXT)",
    );
    return sql.exec("SELECT version,body FROM catalog WHERE id=1").toArray()[0];
  }
  async fetch(request) {
    const sql = this.ctx.storage.sql;
    const current = this.current();
    if (request.method === "GET") {
      if (
        request.headers.get("If-None-Match") ===
        '"' + (current?.version ?? "seed") + '"'
      )
        return new Response(null, { status: 304 });
      return current
        ? new Response(current.body, {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            },
          })
        : this.env.ASSETS.fetch(new URL("/library.json", request.url));
    }
    const draft = await request.json();
    const version = crypto.randomUUID();
    if (!Array.isArray(draft.items) || !draft.items.length)
      return new Response("Invalid library", { status: 400 });
    const body = JSON.stringify({ ...draft, version });
    if (new TextEncoder().encode(body).length > 1900000)
      return new Response("Library exceeds 1.9 MB", { status: 413 });
    const result = sql.exec(
      "INSERT INTO catalog VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version, body=excluded.body WHERE catalog.version=?",
      version,
      body,
      draft.version,
    );
    if (!result.rowsWritten)
      return new Response("Another editor published. Reload before editing.", {
        status: 409,
      });
    return Response.json({ version });
  }
}
export default {
  async scheduled(event, env) {
    await env.CATALOG.getByName("published").sync();
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== "/api/library" || req.method !== "GET") {
      if (
        !env.ADMIN_KEY ||
        req.headers.get("Authorization") !== "Bearer " + env.ADMIN_KEY
      )
        return new Response("Invalid admin key", { status: 401 });
      if (url.pathname === "/api/login")
        return Response.json(await env.CATALOG.getByName("published").status());
      if (url.pathname === "/api/sync" && req.method === "POST")
        return Response.json(await env.CATALOG.getByName("published").sync());
      if (url.pathname === "/api/sheet") {
        const id = url.searchParams.get("id");
        if (!/^[\w-]{15,120}$/.test(id || ""))
          return new Response("Invalid sheet ID", { status: 400 });
        const file = await fetch(
          "https://docs.google.com/spreadsheets/d/" +
            id +
            "/export?format=xlsx",
        );
        if (!file.ok || file.headers.get("content-type")?.includes("html"))
          return new Response("Enable public viewing or upload the workbook.", {
            status: 400,
          });
        return new Response(file.body);
      }
      if (req.method !== "PUT" || url.pathname !== "/api/library")
        return new Response("Not found", { status: 404 });
    }
    return env.CATALOG.getByName("published").fetch(req);
  },
};
