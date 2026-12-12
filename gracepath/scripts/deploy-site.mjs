import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const outDir = resolve(rootDir, "out");
const workerDistJs = resolve(rootDir, "worker/.dist/index.js");

const WORKER_NAME = process.env.SITE_WORKER_NAME || "gracepath";
const WRANGLER_CLIENT_ID = "54d11594-84e4-41aa-b438-e81b8fa78ee7";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

async function resolveAuthToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN;
  const tomlPath = [
    resolve(homedir(), "Library/Preferences/.wrangler/config/default.toml"),
    resolve(homedir(), ".config/.wrangler/config/default.toml"),
    resolve(homedir(), ".wrangler/config/default.toml"),
  ].find((candidate) => existsSync(candidate));
  if (!tomlPath) {
    throw new Error(
      "Missing CLOUDFLARE_API_TOKEN and a Wrangler auth config. Run `npx wrangler login` or set CLOUDFLARE_API_TOKEN."
    );
  }
  const toml = readFileSync(tomlPath, "utf8");
  const oauthMatch = toml.match(/oauth_token\s*=\s*"([^"]+)"/);
  const refreshMatch = toml.match(/refresh_token\s*=\s*"([^"]+)"/);
  const expMatch = toml.match(/expiration_time\s*=\s*"([^"]+)"/);
  let token = oauthMatch?.[1];
  const expired = !expMatch || new Date(expMatch[1]).getTime() <= Date.now() + 60_000;

  if ((!token || expired) && refreshMatch?.[1]) {
    const res = await fetch("https://dash.cloudflare.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshMatch[1],
        client_id: WRANGLER_CLIENT_ID,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.access_token) throw new Error("Failed to refresh Wrangler OAuth token");
    token = data.access_token;
    const newExp = new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString();
    let updated = toml.replace(/oauth_token\s*=\s*"[^"]+"/, `oauth_token = "${token}"`);
    updated = updated.replace(/expiration_time\s*=\s*"[^"]+"/, `expiration_time = "${newExp}"`);
    if (data.refresh_token) {
      updated = updated.replace(/refresh_token\s*=\s*"[^"]+"/, `refresh_token = "${data.refresh_token}"`);
    }
    writeFileSync(tomlPath, updated, "utf8");
  }
  return token;
}

function walkFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      const rel = "/" + relative(outDir, full).replace(/\\/g, "/");
      const buf = readFileSync(full);
      const b64 = buf.toString("base64");
      const ext = extname(full).slice(1);
      const hash = createHash("sha256").update(b64 + ext).digest("hex").slice(0, 32);
      results.push({
        path: rel,
        size: buf.length,
        hash,
        b64,
        contentType: MIME_TYPES[extname(full)] || "application/octet-stream",
      });
    }
  }
  return results;
}

async function main() {
  if (!existsSync(outDir)) {
    throw new Error("Missing out/ directory. Run `pnpm build` first.");
  }

  const token = await resolveAuthToken();
  const authHeaders = { Authorization: `Bearer ${token}` };

  let accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!accountId) {
    const accRes = await fetch("https://api.cloudflare.com/client/v4/accounts", { headers: authHeaders });
    const accData = await accRes.json();
    if (!accData.success || !accData.result?.length) {
      throw new Error(
        `Could not resolve Cloudflare account (${JSON.stringify(accData.errors)}). Set CLOUDFLARE_ACCOUNT_ID.`
      );
    }
    accountId = accData.result[0].id;
  }
  const cfApi = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;

  const files = walkFiles(outDir);
  const manifest = {};
  const byHash = new Map();
  for (const f of files) {
    manifest[f.path] = { hash: f.hash, size: f.size };
    byHash.set(f.hash, f);
  }
  console.log(`Collected ${files.length} static assets from out/`);

  const sessionRes = await fetch(`${cfApi}/workers/scripts/${WORKER_NAME}/assets-upload-session`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ manifest }),
  });
  const sessionData = await sessionRes.json();
  if (!sessionData.success) {
    throw new Error(`Asset upload session failed: ${JSON.stringify(sessionData.errors)}`);
  }

  let completionJwt = sessionData.result.jwt;
  const buckets = sessionData.result.buckets || [];
  console.log(`Uploading ${buckets.length} asset bucket(s)...`);

  for (const bucket of buckets) {
    const form = new FormData();
    for (const hash of bucket) {
      const f = byHash.get(hash);
      if (!f) continue;
      form.append(hash, new Blob([f.b64], { type: f.contentType }), hash);
    }
    const upRes = await fetch(`${cfApi}/workers/assets/upload?base64=true`, {
      method: "POST",
      headers: { Authorization: `Bearer ${completionJwt}` },
      body: form,
    });
    const upData = await upRes.json();
    if (!upData.success) {
      throw new Error(`Bucket upload failed: ${JSON.stringify(upData.errors)}`);
    }
    if (upData.result?.jwt) {
      completionJwt = upData.result.jwt;
    }
  }

  // Combine AI worker + static ASSETS fallback
  const aiWorkerCode = existsSync(workerDistJs)
    ? readFileSync(workerDistJs, "utf8").replace("export default {", "const aiWorker = {")
    : "";

  const entryScript = aiWorkerCode
    ? `${aiWorkerCode}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      return aiWorker.fetch(request, env);
    }
    return env.ASSETS.fetch(request);
  }
};`
    : `export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  }
};`;

  const metadata = {
    main_module: "index.js",
    compatibility_date: "2025-04-01",
    assets: {
      jwt: completionJwt,
      config: {
        html_handling: "auto-trailing-slash",
        not_found_handling: "404-page",
      },
    },
    bindings: [
      { type: "assets", name: "ASSETS" },
      { type: "ai", name: "AI" },
    ],
    observability: { enabled: true },
  };

  const deployForm = new FormData();
  deployForm.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  deployForm.append("index.js", new Blob([entryScript], { type: "application/javascript+module" }), "index.js");

  const deployRes = await fetch(`${cfApi}/workers/scripts/${WORKER_NAME}`, {
    method: "PUT",
    headers: authHeaders,
    body: deployForm,
  });
  const deployData = await deployRes.json();
  if (!deployData.success) {
    throw new Error(`Worker deploy failed: ${JSON.stringify(deployData.errors)}`);
  }

  await fetch(`${cfApi}/workers/scripts/${WORKER_NAME}/subdomain`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ enabled: true }),
  });

  const subRes = await fetch(`${cfApi}/workers/subdomain`, { headers: authHeaders });
  const subData = await subRes.json();
  const subdomain = subData?.result?.subdomain;
  console.log(`Deployed ${WORKER_NAME} successfully!`);
  if (subdomain) {
    console.log(`Live URL: https://${WORKER_NAME}.${subdomain}.workers.dev`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
