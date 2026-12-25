import { execFileSync } from 'node:child_process';

const account = '0e7c6b3c64cbadab842a9d110c2ad444';
const base = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/browser-run/devtools/browser';
const { token } = JSON.parse(execFileSync('npx', ['--offline', 'wrangler@4', 'auth', 'token', '--json']));
async function create(path, body) {
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'PUT',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error('Cloudflare Browser Run returned HTTP ' + res.status + '. Check Wrangler login and browser quota.');
  return res.json();
}
const { sessionId } = await create('?keep_alive=60000', {});
const [reader] = await Promise.all(['https://readcomicsonline.ru/', 'https://batcave.biz/'].map(url =>
  create('/' + sessionId + '/json/new?url=' + encodeURIComponent(url))));
const { devtoolsFrontendUrl } = await create('/' + sessionId + '/live_view', { mode: 'full', targetId: reader.id, expiresInMs: 120000 });
if (!devtoolsFrontendUrl) throw new Error('Missing Live View link');
const link = 'https://comics-flocks.prahabrowser.workers.dev/live#' + encodeURIComponent(devtoolsFrontendUrl);
execFileSync('open', [link]);
console.log('Opened Comics Flocks. Disconnect when finished to save browser time.');
