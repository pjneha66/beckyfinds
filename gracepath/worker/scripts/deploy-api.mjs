import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const distDir = resolve(rootDir, ".dist");

let API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
let ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const WORKER_NAME = process.env.WORKER_NAME || "gracepath-ai-worker";
const WRANGLER_CLIENT_ID = "54d11594-84e4-41aa-b438-e81b8fa78ee7";

async function resolveAuthToken() {
  if (API_TOKEN) return API_TOKEN;

  const tomlPath = resolve(homedir(), ".config/.wrangler/config/default.toml");
  if (!existsSync(tomlPath)) {
    throw new Error(
      "Missing CLOUDFLARE_API_TOKEN and no Wrangler login found at ~/.config/.wrangler/config/default.toml"
    );
  }

  const toml = readFileSync(tomlPath, "utf8");
  const oauthMatch = toml.match(/oauth_token\s*=\s*"([^"]+)"/);
  const refreshMatch = toml.match(/refresh_token\s*=\s*"([^"]+)"/);
  const expMatch = toml.match(/expiration_time\s*=\s*"([^"]+)"/);

  let token = oauthMatch?.[1];
  const expired = !expMatch || new Date(expMatch[1]).getTime() <= Date.now() + 60_000;

  if ((!token || expired) && refreshMatch?.[1]) {
    console.log("Refreshing Wrangler OAuth token...");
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
    if (!res.ok || !data.access_token) {
      throw new Error(`Failed to refresh Wrangler OAuth token: ${JSON.stringify(data)}`);
    }
    token = data.access_token;
    const newExp = new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString();
    let updated = toml.replace(/oauth_token\s*=\s*"[^"]+"/, `oauth_token = "${token}"`);
    updated = updated.replace(/expiration_time\s*=\s*"[^"]+"/, `expiration_time = "${newExp}"`);
    if (data.refresh_token) {
      updated = updated.replace(
        /refresh_token\s*=\s*"[^"]+"/,
        `refresh_token = "${data.refresh_token}"`
      );
    }
    writeFileSync(tomlPath, updated, "utf8");
    console.log("Refreshed Wrangler OAuth token.");
  }

  if (!token) {
    throw new Error("No usable Cloudflare token found.");
  }
  return token;
}

let authHeaders = {};

async function resolveAccountId() {
  if (ACCOUNT_ID) return ACCOUNT_ID;
  const res = await fetch("https://api.cloudflare.com/client/v4/accounts", {
    headers: authHeaders,
  });
  const data = await res.json();
  if (!data.success || !data.result?.length) {
    throw new Error(`Could not resolve Cloudflare Account ID: ${JSON.stringify(data.errors)}`);
  }
  ACCOUNT_ID = data.result[0].id;
  console.log(`Using account: ${data.result[0].name || ACCOUNT_ID} (${ACCOUNT_ID})`);
  return ACCOUNT_ID;
}

async function deploy() {
  API_TOKEN = await resolveAuthToken();
  authHeaders = { Authorization: `Bearer ${API_TOKEN}` };
  const accountId = await resolveAccountId();
  const cfApi = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;

  const indexJs = readFileSync(resolve(distDir, "index.js"), "utf8");

  const metadata = {
    main_module: "index.js",
    compatibility_date: "2025-04-01",
    bindings: [{ type: "ai", name: "AI" }],
    observability: { enabled: true },
  };

  const form = new FormData();
  form.append(
    "metadata",
    new Blob([JSON.stringify(metadata)], { type: "application/json" })
  );
  form.append(
    "index.js",
    new Blob([indexJs], { type: "application/javascript+module" }),
    "index.js"
  );

  const res = await fetch(`${cfApi}/workers/scripts/${WORKER_NAME}`, {
    method: "PUT",
    headers: authHeaders,
    body: form,
  });
  const data = await res.json();
  if (!data.success) {
    throw new Error(`Deploy failed: ${JSON.stringify(data.errors)}`);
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
    console.log(`Worker URL: https://${WORKER_NAME}.${subdomain}.workers.dev`);
  }
}

deploy().catch((err) => {
  console.error(err);
  process.exit(1);
});
