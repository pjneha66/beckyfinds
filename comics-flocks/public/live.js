let session;
const select = selector => document.querySelector(selector);
const frame = select('iframe');
const input = select('#paste input');
const viewport = select('main');
const zoom = select('#zoom');
function fit() {
  viewport.style.setProperty('--scale', Math.min(1, viewport.clientWidth / 900));
}
window.addEventListener('resize', fit);
zoom.onclick = () => {
  const fitted = viewport.classList.toggle('fit');
  zoom.textContent = fitted ? 'Zoom in' : 'Fit';
  viewport.scrollLeft = 0;
};
function connect(value) {
  try {
    const url = new URL(value);
    const socket = new URL('wss://' + url.searchParams.get('wss'));
    if (url.origin !== 'https://live.browser.run' || url.pathname !== '/ui/view' ||
        socket.origin !== 'wss://live.browser.run' || !socket.pathname.startsWith('/api/devtools/browser/') ||
        !socket.searchParams.has('jwt')) throw Error();
    select('#start').hidden = true;
    frame.hidden = select('#end').hidden = false;
    select('nav').hidden = Boolean(session);
    viewport.hidden = zoom.hidden = false;
    zoom.textContent = 'Zoom in';
    viewport.classList.add('fit');
    fit();
    frame.src = url.href;
  } catch {
    select('[role=alert]').textContent = 'Use a complete Cloudflare Live View link.';
  }
}
select('#paste').onsubmit = event => {
  event.preventDefault();
  connect(input.value);
  input.value = '';
};

for (const button of document.querySelectorAll('[data-url]')) {
  button.onclick = async () => {
    const status = select('[role=status]');
    try {
      await navigator.clipboard.writeText(button.dataset.url);
      status.textContent = 'Copied. Paste in the remote address bar and press Enter.';
    } catch {
      status.textContent = button.dataset.url;
    }
  };
}
if (location.hash) {
  const fragment = location.hash.slice(1);
  history.replaceState(null, '', location.pathname);
  connect(new URLSearchParams('link=' + fragment).get('link'));
}

const site = select('#site');
const alertBox = select('[role=alert]');
const target = URL.parse(new URLSearchParams(location.search).get('url'));
async function send(body) {
  return fetch('/api/live', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), keepalive: true
  });
}
select('#launch').onsubmit = async event => {
  event?.preventDefault();
  const button = select('#launch button');
  if (button.disabled) return;
  button.disabled = true;
  alertBox.textContent = 'Opening private browser…';
  try {
    const response = await send({ url: site.value });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Live View unavailable.');
    session = data.session;
    connect(data.link);
  } catch (error) {
    alertBox.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};
async function disconnect(message) {
  const token = session;
  session = undefined;
  frame.removeAttribute('src');
  viewport.hidden = zoom.hidden = select('#end').hidden = select('nav').hidden = true;
  if (message) {
    select('#start').hidden = false;
    alertBox.textContent = message;
  }
  if (token) await send({ close: token }).catch(() => {});
}
select('#end').onclick = async () => {
  await disconnect();
  location.replace('/live');
};
window.addEventListener('pagehide', () => {
  if (session) disconnect('Live View ended.');
});
function updateDeviceLink() {
  const url = URL.parse(site.value);
  const device = select('#device');
  const link = select('#device a');
  const labels = { 'https://batcave.biz': 'BatCave', 'https://readcomicsonline.ru': 'Read Comics Online' };
  const label = url && labels[url.origin];
  device.hidden = !label;
  if (label) {
    link.href = url.href;
    link.textContent = 'Open ' + label + ' on this device';
  }
}
site.addEventListener('change', updateDeviceLink);
if (!frame.src && target && [...site.options].some(option => option.value === target.origin + '/')) {
  if (target.pathname !== '/') site.add(new Option('Selected issue', target.href));
  site.value = target.href;
  const issue = select('#issue');
  issue.textContent = target.hostname + target.pathname;
  site.onchange = () => { issue.hidden = target.pathname === '/' || site.value !== target.href; };
  site.onchange();
  updateDeviceLink();
  if (sessionStorage.getItem('launchLive') === target.href) {
    sessionStorage.removeItem('launchLive');
    select('#launch').requestSubmit();
  }
} else {
  updateDeviceLink();
}
