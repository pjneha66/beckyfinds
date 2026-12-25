import { randomBytes } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLiveHostServer } from './live-host/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.LIVE_HOST_PORT || 4199);
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '0e7c6b3c64cbadab842a9d110c2ad444';
const SECRET_FILE = path.join(__dirname, '.live-host-secret');

function loadOrCreateSecret() {
  if (existsSync(SECRET_FILE)) {
    const existing = readFileSync(SECRET_FILE, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const secret = randomBytes(32).toString('hex');
  writeFileSync(SECRET_FILE, secret + '\n', { mode: 0o600 });
  return secret;
}

function wranglerEnv() {
  return {
    ...process.env,
    CLOUDFLARE_ACCOUNT_ID: ACCOUNT_ID,
    WRANGLER_HIDE_BANNER: 'true',
  };
}

function putSecret(name, value) {
  execFileSync('npx', ['--offline', 'wrangler@4', 'secret', 'put', name, '-c', 'wrangler.toml'], {
    cwd: __dirname,
    env: wranglerEnv(),
    input: value,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
}

function deleteSecret(name) {
  try {
    execFileSync('npx', ['--offline', 'wrangler@4', 'secret', 'delete', name, '-c', 'wrangler.toml', '--force'], {
      cwd: __dirname,
      env: wranglerEnv(),
      stdio: 'ignore',
    });
  } catch {
    // Ignore cleanup errors on exit.
  }
}

function startTunnel() {
  return new Promise((resolve, reject) => {
    const child = spawn('cloudflared', ['tunnel', '--url', `http://127.0.0.1:${PORT}`, '--no-autoupdate'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        child.kill('SIGTERM');
        reject(new Error('Timed out waiting for Cloudflare Quick Tunnel URL.'));
      }
    }, 30000);
    const scan = chunk => {
      const text = chunk.toString('utf8');
      const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match && !resolved) {
        resolved = true;
        clearTimeout(timeout);
        resolve({ child, url: match[0] });
      }
    };
    child.stdout.on('data', scan);
    child.stderr.on('data', scan);
    child.on('exit', code => {
      if (!resolved) {
        clearTimeout(timeout);
        reject(new Error(`cloudflared exited with code ${code}`));
      }
    });
  });
}

async function waitHealthy(baseUrl) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(baseUrl + '/healthz', { signal: AbortSignal.timeout(2500) });
      if (res.ok) return;
    } catch {
      // Retry until tunnel edge route propagates.
    }
    await new Promise(r => setTimeout(r, 800));
  }
  throw new Error('Tunnel did not become reachable.');
}

const secret = loadOrCreateSecret();
let publicUrl = '';
const host = createLiveHostServer({
  secret,
  getPublicUrl: () => publicUrl,
});

await new Promise(resolve => host.server.listen(PORT, '127.0.0.1', resolve));
console.log(`Local browser host listening on http://127.0.0.1:${PORT}`);

const { child: tunnel, url } = await startTunnel();
publicUrl = url;
await waitHealthy(url);
console.log(`Cloudflare Quick Tunnel ready: ${url}`);

putSecret('LIVE_HOST_SECRET', secret);
putSecret('LIVE_HOST_URL', url);
console.log('Updated Comics Flocks Worker. Keep this window open while reading on mobile. Press Ctrl+C to stop.');

let stopping = false;
async function cleanup() {
  if (stopping) return;
  stopping = true;
  console.log('\nStopping Live Host...');
  deleteSecret('LIVE_HOST_URL');
  tunnel.kill('SIGTERM');
  await host.shutdown();
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
tunnel.on('exit', () => {
  if (!stopping) cleanup();
});
