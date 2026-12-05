import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join } from "node:path";

const name = "moksha-flocks";
const subdomain = process.env.CLOUDFLARE_SUBDOMAIN;
const config = process.env.CLOUDFLARE_API_TOKEN ? "" :
  await readFile(join(homedir(), ".config/.wrangler/config/default.toml"), "utf8").catch(() => "");
const token = process.env.CLOUDFLARE_API_TOKEN || config.match(/^oauth_token\s*=\s*"([^"]+)"/m)?.[1];
if (!token || !subdomain) throw new Error("Set CLOUDFLARE_SUBDOMAIN and provide Cloudflare credentials.");

async function api(path, { method = "GET", body, auth = token } = {}) {
  const headers = { Authorization: `Bearer ${auth}` };
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method, headers, body, signal: AbortSignal.timeout(120000),
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(`Cloudflare ${method} returned ${response.status}: ${data.errors?.map((error) => `${error.code} ${error.message}`).join("; ")}`);
  }
  return data.result;
}

const accounts = process.env.CLOUDFLARE_ACCOUNT_ID
  ? [{ id: process.env.CLOUDFLARE_ACCOUNT_ID }]
  : await api("/accounts");
const domains = await Promise.all(accounts.map(async ({ id }) => ({
  id, domain: await api(`/accounts/${id}/workers/subdomain`).catch(() => null),
})));
const account = domains.find(({ domain }) => domain?.subdomain === subdomain);
if (!account) throw new Error("No accessible Cloudflare account matches CLOUDFLARE_SUBDOMAIN.");

const scope = `/accounts/${account.id}/workers`;
const script = `${scope}/scripts/${name}`;
const enableAi = process.env.ENABLE_GITA_AI === "true";
if (enableAi && (await api(`${scope}/settings`)).free_tier !== true) {
  throw new Error("Ask the Gita model inference requires a confirmed Workers Free account for this deployment.");
}
const manifest = {};
const assets = new Map();
const types = {
  ".html": "text/html; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".css": "text/css",
  ".js": "application/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".xml": "application/xml", ".woff2": "font/woff2",
};
for (const entry of await readdir("out", { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name).slice(3);
  const bytes = await readFile(`out${path}`);
  const ext = extname(path);
  const encoded = bytes.toString("base64");
  const hash = createHash("sha256").update(encoded + ext.slice(1)).digest("hex").slice(0, 32);
  manifest[path] = { hash, size: bytes.length };
  assets.set(hash, { encoded, type: types[ext] || "application/octet-stream" });
}
if (!manifest["/index.html"] || !manifest["/sw.js"] || !manifest["/offline-index.json"]) throw new Error("Run the production build first.");
console.log(`Uploading ${Object.keys(manifest).length} paths to ${name}.${subdomain}.workers.dev`);
const session = await api(`${script}/assets-upload-session`, { method: "POST", body: { manifest } });
let completion = session.jwt;
for (const bucket of session.buckets ?? []) {
  const body = new FormData();
  for (const hash of bucket) {
    const { encoded, type } = assets.get(hash);
    body.append(hash, new Blob([encoded], { type }), hash);
  }
  const result = await api(`${scope}/assets/upload?base64=true`, { method: "POST", body, auth: session.jwt });
  if (result?.jwt) completion = result.jwt;
}
const moduleName = "worker.mjs";
const body = new FormData();
body.append("metadata", new Blob([JSON.stringify({
  main_module: moduleName,
  compatibility_date: "2026-12-05",
  assets: { jwt: completion, config: { html_handling: "force-trailing-slash", not_found_handling: "404-page" } },
  bindings: [
    { name: "ASSETS", type: "assets" },
    { name: "AI", type: "ai" },
    ...(enableAi ? [{ name: "ENABLE_GITA_AI", type: "plain_text", text: "true" }] : []),
  ],
})], { type: "application/json" }));
body.append(moduleName, new Blob([await readFile(moduleName)], { type: "application/javascript+module" }), moduleName);
await api(script, { method: "PUT", body });
const route = await api(`${script}/subdomain`);
if (!route.enabled) await api(`${script}/subdomain`, { method: "POST", body: { enabled: true, previews_enabled: false } });
console.log(`https://${name}.${subdomain}.workers.dev/`);
