const scope = 'https://www.googleapis.com/auth/youtube.force-ssl';
const channels = new Map();
const connect = document.querySelector('#connect');
const disconnect = document.querySelector('#disconnect');
const picker = document.querySelector('#channels');
const rememberChannel = document.querySelector('#remember-channel');
const status = document.querySelector('#status');
const selection = document.querySelector('#selection');
const video = document.querySelector('#camera');
const startCamera = document.querySelector('#start-camera');
const cameraFacing = document.querySelector('#camera-facing');
const stopCamera = document.querySelector('#stop-camera');
const cameraStatus = document.querySelector('#camera-status');
const clientId = globalThis.CRIC_FLOCKS_STUDIO?.youtubeClientId || '';
let preview;
let activeFacing;
let cameraRequest = 0;
let expiryTimer;
const channelSessionKey = 'cric-youtube-channels:' + clientId;
const broadcastSessionKey = 'cric-youtube-broadcast:' + clientId;
const rememberKey = channelSessionKey + ':remember';

function sessionValue(key) {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
}

function saveSession(key, value) {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,JSON.stringify(value));
  } catch {}
}

function rememberedChannels() {
  try {
    rememberChannel.checked = localStorage.getItem(rememberKey) === '1';
    return rememberChannel.checked ? JSON.parse(localStorage.getItem(channelSessionKey)) : null;
  } catch { return null; }
}

function saveChannels(value) {
  saveSession(channelSessionKey,value);
  try {
    if (rememberChannel.checked) localStorage.setItem(rememberKey,'1');
    else localStorage.removeItem(rememberKey);
    if (rememberChannel.checked && value) localStorage.setItem(channelSessionKey,JSON.stringify(value));
    else localStorage.removeItem(channelSessionKey);
  } catch {}
}

function restoreChannels() {
  const remembered = rememberedChannels();
  const saved = sessionValue(channelSessionKey);
  for (const channel of [...(remembered?.channels ?? []),...(saved?.channels ?? [])]) {
    if (channel.id && channel.token && channel.expires > Date.now() && (channels.get(channel.id)?.expires ?? 0) < channel.expires) {
      channels.set(channel.id,channel);
    }
  }
  refreshPicker(saved?.selected || remembered?.selected || '');
  if (channels.size) status.textContent = 'YouTube sign-in restored.';
}

function refreshPicker(preferred = picker.value) {
  const now = Date.now();
  for (const [id, channel] of channels) {
    if (channel.expires <= now) channels.delete(id);
  }
  const options = [...channels.values()].map(channel => new Option(channel.title + (channel.handle ? ' · ' + channel.handle : ''), channel.id));
  picker.replaceChildren(...options);
  if (channels.has(preferred)) picker.value = preferred;
  document.querySelector('#channel-field').hidden = channels.size === 0;
  disconnect.hidden = channels.size === 0;
  const channel = channels.get(picker.value);
  connect.textContent = channels.size ? 'Add another YouTube channel' : 'Sign in to YouTube';
  selection.textContent = channel ? 'Selected channel · ' + channel.title + (channel.handle ? ' · ' + channel.handle : '') : '';
  saveChannels(channels.size ? {selected:picker.value,channels:[...channels.values()]} : null);
  clearTimeout(expiryTimer);
  if (channels.size) {
    const nextExpiry = Math.min(...[...channels.values()].map(channel => channel.expires));
    expiryTimer = setTimeout(() => refreshPicker(), Math.max(0, nextExpiry - Date.now()) + 25);
  }
}

async function authorizedChannels(token) {
  const result = [];
  let pageToken;
  do {
    const url = new URL('https://www.googleapis.com/youtube/v3/channels');
    url.search = new URLSearchParams({part:'snippet', mine:'true', maxResults:'50'});
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const response = await fetch(url, {headers:{Authorization:'Bearer ' + token}, signal:AbortSignal.timeout(10000)});
    const data = await response.json();
    if (!response.ok) throw Error(data.error?.message || 'YouTube could not load the authorized channels.');
    for (const item of data.items ?? []) {
      if (item.id && item.snippet?.title) result.push({id:item.id, title:item.snippet.title, handle:item.snippet.customUrl});
    }
    pageToken = data.nextPageToken;
  } while (pageToken);
  return result;
}

function showError(message) {
  status.textContent = message;
  connect.disabled = false;
}

picker.onchange = () => refreshPicker();
rememberChannel.onchange = () => refreshPicker();
disconnect.onclick = () => {
  channels.delete(picker.value);
  refreshPicker();
  status.textContent = 'Channel removed from this session.';
};
connect.onclick = () => {
  if (!clientId) {showError('YouTube sign-in is awaiting activation.');return;}
  const oauth = globalThis.google?.accounts?.oauth2;
  if (!oauth) {showError('Google sign-in is still loading. Try again.');return;}
  connect.disabled = true;
  status.textContent = 'Waiting for Google to authorize a channel…';
  try {
    oauth.initTokenClient({
      client_id: clientId,
      scope,
      include_granted_scopes: false,
      callback: async response => {
        if (response.error || !response.access_token) {showError('Channel authorization was declined or unavailable.');return;}
        try {
          const owned = await authorizedChannels(response.access_token);
          if (!owned.length) {showError('YouTube returned no channel for this authorization. Try choosing a different channel.');return;}
          const expires = Date.now() + Math.max(1, Number(response.expires_in) || 1) * 1000;
          for (const channel of owned) channels.set(channel.id, {...channel, expires, token:response.access_token});
          refreshPicker(owned[0].id);
          recoverBroadcast();
          status.textContent = owned.length === 1 ? 'Connected ' + owned[0].title + '.' : 'YouTube channels connected.';
        } catch (error) {showError(error.message);}
        finally {connect.disabled = false;}
      },
      error_callback: error => showError(error.type === 'popup_closed' ? 'Google’s authorization window was closed.' :
        'Could not open Google sign-in. Check whether your browser blocks pop-ups.')
    }).requestAccessToken({prompt:'select_account'});
  } catch {showError('Google sign-in could not start. Check the OAuth client configuration.');}
};

function releasePreview() {
  for (const track of preview?.getTracks() ?? []) track.stop();
  video.srcObject = null;
  preview = null;
  activeFacing = undefined;
}

function stopPreview() {
  cameraRequest++;
  releasePreview();
  stopCamera.hidden = true;
  startCamera.disabled = cameraFacing.disabled = false;
  cameraStatus.textContent = 'Preview stays on this device.';
  refreshComposition();
}

async function openPreview(facing) {
  const request = ++cameraRequest;
  const previous = activeFacing;
  startCamera.disabled = cameraFacing.disabled = true;
  cameraStatus.textContent = previous ? 'Switching cameras…' : 'Opening camera and microphone…';
  // Mobile devices can require the existing camera to be released before changing lenses.
  releasePreview();
  try {
    let stream;
    let chosenFacing = facing;
    try {
      stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:facing}},audio:true});
    } catch (error) {
      if (request !== cameraRequest || !previous) throw error;
      chosenFacing = previous;
      stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:previous}},audio:true});
    }
    if (request !== cameraRequest) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    preview = stream;
    activeFacing = chosenFacing;
    cameraFacing.value = chosenFacing;
    video.srcObject = stream;
    refreshComposition();
    stopCamera.hidden = false;
    const name = chosenFacing === 'user' ? 'Front camera' : 'Rear camera';
    cameraStatus.textContent = chosenFacing === facing ? name + ' preview is on.' : 'Could not switch cameras. ' + name + ' restored.';
  } catch {
    if (request !== cameraRequest) return;
    stopCamera.hidden = true;
    cameraStatus.textContent = 'Could not open this camera. Choose the other camera or check browser permissions.';
  } finally {
    if (request === cameraRequest) {
      cameraFacing.disabled = false;
      startCamera.disabled = !!preview;
    }
  }
}

startCamera.onclick = () => openPreview(cameraFacing.value);
cameraFacing.onchange = () => { if (preview) openPreview(cameraFacing.value); };
stopCamera.onclick = stopPreview;
window.addEventListener('pagehide', stopPreview);

const relay = 'http://127.0.0.1:47843';
const matchField = document.querySelector('#live-match');
const liveButton = document.querySelector('#go-live');
const endButton = document.querySelector('#end-live');
const liveStatus = document.querySelector('#live-status');
const liveLink = document.querySelector('#live-link');
const eligibility = document.querySelector('#live-eligibility');
const liveTitle = document.querySelector('#live-title');
const livePrivacy = document.querySelector('#live-privacy');
const audience = document.querySelector('#live-audience');
const liveCanvas = document.querySelector('#live-canvas');
const orientation = document.querySelector('#broadcast-orientation');
const broadcastTheme = document.querySelector('#broadcast-theme');
const broadcastThemes = {
  blue: {panel:'#122956', score:'#204784', highlight:'#b9e5ff', text:'#ffffff', line:'#8ad7ff'},
  green: {panel:'#102e27', score:'#1b5444', highlight:'#b9ffcb', text:'#ffffff', line:'#8bf5aa'},
  gold: {panel:'#302511', score:'#60420e', highlight:'#ffdf8a', text:'#fffaf0', line:'#ffd467'}
};
const headshotPlayer = document.querySelector('#headshot-player');
const headshotFile = document.querySelector('#headshot-file');
const headshotRemove = document.querySelector('#headshot-remove');
const headshotStatus = document.querySelector('#headshot-status');
const headshotFind = document.querySelector('#headshot-find');
const headshotCandidate = document.querySelector('#headshot-candidate');
const headshotPreview = document.querySelector('#headshot-preview');
const headshotCredit = document.querySelector('#headshot-credit');
const headshotUse = document.querySelector('#headshot-use');
const headshotCredits = document.querySelector('#headshot-credits');
const playerPhotos = new Map();
const photoCredits = new Set();
const autoPhotoAttempts = new Set();
const removedPhotos = new Set();
const savedPhotoPrefix = 'cric-studio-player-photo:';

function readSavedPhoto(id) {
  try { return localStorage.getItem(savedPhotoPrefix + id); } catch { return null; }
}

async function restorePlayerPhoto(player) {
  if (playerPhotos.has(player.id)) return;
  const source = readSavedPhoto(player.id);
  if (!source?.startsWith('data:image/')) return;
  try {
    const photo = new Image();
    photo.src = source;
    await photo.decode();
    if (playerPhotos.has(player.id) || readSavedPhoto(player.id) !== source) return;
    playerPhotos.set(player.id,photo);
    headshotRemove.disabled = !playerPhotos.has(headshotPlayer.value);
    paintBroadcast(broadcast || previewScene);
  } catch {}
}

let photoCandidate;
let lookupRequest = 0;

function resetPhotoLookup() {
  lookupRequest++;
  photoCandidate = undefined;
  headshotCandidate.hidden = true;
  headshotPreview.removeAttribute('src');
  headshotFind.disabled = !headshotPlayer.value;
}

async function mediaWiki(host, params) {
  const query = new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',...params});
  const response = await fetch('https://' + host + '/w/api.php?' + query, {
    credentials:'omit', signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Photo lookup is temporarily unavailable.');
  const result = await response.json();
  if (result.error) throw new Error('Photo lookup is temporarily unavailable.');
  return result.query?.pages?.[0];
}

async function findWikipediaPhoto(player) {
  const article = await mediaWiki('en.wikipedia.org', {
    titles:player.name, redirects:'1', prop:'pageimages|description', piprop:'name|thumbnail',
    pilicense:'free', pithumbsize:'320'
  });
  if (!article?.pageimage || !/cricket/i.test(article.description ?? '')) return null;
  return commonsPlayerPhoto(article.title,article.pageimage);
}

async function commonsPlayerPhoto(articleTitle, fileName) {
  const file = await mediaWiki('commons.wikimedia.org', {
    titles:'File:' + fileName, prop:'imageinfo', iiprop:'url|extmetadata|mime', iiurlwidth:'320',
    iiextmetadatafilter:'Artist|Attribution|License|LicenseShortName|LicenseUrl'
  });
  const info = file?.imageinfo?.[0];
  const metadata = info?.extmetadata;
  const license = metadata?.License?.value ?? '';
  if (!/^(?:cc-by(?:-sa)?-[234]\.0|cc-zero|pd)$/.test(license)) return null;
  const creditHtml = metadata.Attribution?.value || metadata.Artist?.value || '';
  const credit = new DOMParser().parseFromString(creditHtml,'text/html').body.textContent.trim();
  if (license.startsWith('cc-by') && (!credit || !metadata.LicenseUrl?.value)) return null;
  if (!info.thumburl || !info.descriptionurl || !/^image\/(?:jpeg|png|webp)$/.test(info.mime)) return null;
  const imageUrl = new URL(info.thumburl);
  const source = new URL(info.descriptionurl);
  if (imageUrl.protocol !== 'https:' || !['thumb.wikimedia.org','upload.wikimedia.org'].includes(imageUrl.hostname) ||
      source.protocol !== 'https:' || source.hostname !== 'commons.wikimedia.org') return null;
  const response = await fetch(imageUrl,{credentials:'omit',signal:AbortSignal.timeout(8000)});
  if (!response.ok) throw new Error('Could not load the matching photo.');
  const blob = await response.blob();
  return {blob,credit,source:source.href,articleTitle,fileName,license:metadata.LicenseShortName?.value || license,
    licenseUrl:metadata.LicenseUrl?.value || ''};
}
function photoName(value) {
  return value.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
}

async function findOpenversePhoto(player) {
  const query = new URLSearchParams({q:player.name,
    license:'by,by-sa,cc0,pdm',page_size:'12',filter_dead:'true'});
  const response = await fetch('https://api.openverse.org/v1/images/?' + query, {
    credentials:'omit',signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Openverse photo search is temporarily unavailable.');
  const {results} = await response.json();
  const name = photoName(player.name);
  const matches = (results ?? []).filter(item => typeof item.title === 'string' &&
    photoName(item.title) === name && ['by','by-sa','cc0','pdm'].includes(item.license));
  if (matches.length !== 1) return null;
  const item = matches[0];
  if (item.provider === 'wikimedia') {
    const url = new URL(item.url);
    if (url.origin !== 'https://upload.wikimedia.org' || !url.pathname.startsWith('/wikipedia/commons/')) return null;
    return commonsPlayerPhoto(player.name,decodeURIComponent(url.pathname.split('/').at(-1)));
  }
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item.id)) return null;
  const source = new URL(item.foreign_landing_url);
  const license = new URL(item.license_url);
  if (source.protocol !== 'https:' || license.origin !== 'https://creativecommons.org' ||
      (item.license.startsWith('by') && !item.creator?.trim())) return null;
  const thumbnail = await fetch('https://api.openverse.org/v1/images/' + item.id + '/thumb/', {
    credentials:'omit',signal:AbortSignal.timeout(8000)
  });
  if (!thumbnail.ok || !/^image\/(?:jpeg|png|webp)\b/.test(thumbnail.headers.get('content-type') ?? '')) return null;
  return {blob:await thumbnail.blob(),credit:item.creator?.trim() ?? '',source:source.href,
    articleTitle:player.name,fileName:item.title,license:'CC ' + item.license.toUpperCase(),
    licenseUrl:license.href};
}

async function findEspnPhoto(player) {
  const rosterUrl = player.headshot;
  const id = /^\d{1,12}$/.test(player.id) ? player.id : '';
  const expected = id ? 'https://a.espncdn.com/i/headshots/cricket/players/full/' + id + '.png' : '';
  if (expected && (!rosterUrl || rosterUrl === expected)) {
    try {
      const response = await fetch(expected,{credentials:'omit',signal:AbortSignal.timeout(4500)});
      if (response.ok && /^image\/(?:png|jpeg|webp)\b/i.test(response.headers.get('content-type') ?? '')) {
        return {blob:await response.blob(),credit:'ESPN',source:expected,articleTitle:player.name,fileName:player.name};
      }
    } catch {}
  }
  return null;
}

async function findBundledPhoto(player) {
  if (photoName(player.name) === 'tristanstubbs') {
    const url = './tristan-stubbs.jpg';
    const response = await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(7000)});
    if (response.ok && /^image\/jpeg\b/i.test(response.headers.get('content-type') ?? '')) {
      return {blob:await response.blob(),credit:'Cricbuzz',source:'https://www.cricbuzz.com/profiles/19243/triston-stubbs',
        articleTitle:player.name,fileName:player.name};
    }
  }
  return null;
}

async function findPlayerPhoto(player, automatic = false) {
  const espn = await findEspnPhoto(player);
  if (espn) return espn;
  let wikipedia;
  try { wikipedia = await findWikipediaPhoto(player); } catch {}
  if (wikipedia && (!automatic || matchesAutomaticPhoto(player,wikipedia))) return wikipedia;
  let openverse;
  try { openverse = await findOpenversePhoto(player); } catch {}
  return openverse || findBundledPhoto(player);
}

function matchesAutomaticPhoto(player, result) {
  const name = photoName(player.name);
  if (!name || photoName(result.articleTitle) !== name) return false;
  const file = photoName(result.fileName);
  return file.includes(name) || (name === 'mehidyhasanmiraz' &&
    result.fileName === 'মেহেদী_হাসান_মিরাজ_(cropped).jpg');
}

async function preparePlayerPhoto(player, result) {
  const image = await createImageBitmap(result.blob);
  const photo = document.createElement('canvas');
  photo.width = photo.height = 128;
  const scale = 128 / Math.max(image.width,image.height);
  const width = image.width*scale, height = image.height*scale;
  photo.getContext('2d').drawImage(image,(128-width)/2,(128-height)/2,width,height);
  image.close();
  return {id:player.id,photo,credit:[player.name + ' photo',result.credit,result.license,
    result.licenseUrl,result.source,'Resized for broadcast'].filter(Boolean).join(' · ')};
}

function applyPlayerPhoto(candidate) {
  playerPhotos.set(candidate.id,candidate.photo);
  photoCredits.add(candidate.credit);
  headshotCredits.value = [...photoCredits].join('\n');
  document.querySelector('#headshot-credits-label').hidden = false;
  headshotRemove.disabled = !playerPhotos.has(headshotPlayer.value);
  paintBroadcast(broadcast || previewScene);
}

async function loadAutomaticPhoto(player) {
  if (readSavedPhoto(player.id)) {
    await restorePlayerPhoto(player);
    return;
  }
  if (autoPhotoAttempts.has(player.id) || playerPhotos.has(player.id)) return;
  autoPhotoAttempts.add(player.id);
  try {
    const result = await findPlayerPhoto(player,true);
    if (!result || !matchesAutomaticPhoto(player,result)) return;
    const candidate = await preparePlayerPhoto(player,result);
    if (!playerPhotos.has(player.id) && !removedPhotos.has(player.id)) applyPlayerPhoto(candidate);
  } catch {
    autoPhotoAttempts.delete(player.id);
  }
}

let headshotPlayers = [];
let photoRequest = 0;

function updateHeadshotPlayers(players) {
  if (players.length === headshotPlayers.length &&
      players.every((player,index) => player.id === headshotPlayers[index].id && player.role === headshotPlayers[index].role)) return;
  const previous = headshotPlayer.value;
  headshotPlayers = players;
  headshotPlayer.replaceChildren(...(players.length
    ? players.map(player => new Option(player.role ? player.name + ' · ' + player.role : player.name, player.id))
    : [new Option('Waiting for the match roster', '')]));
  if (players.some(player => player.id === previous)) headshotPlayer.value = previous;
  headshotPlayer.disabled = headshotFile.disabled = !players.length;
  if (previous !== headshotPlayer.value) resetPhotoLookup();
  const selected = players.find(player => player.id === headshotPlayer.value);
  if (selected) void restorePlayerPhoto(selected);
  headshotRemove.disabled = !playerPhotos.has(headshotPlayer.value);
}

function activePlayers(summary, competition, deliveries) {
  const status = competition.status;
  if (status?.type?.state !== 'in') return [];
  const delivery = deliveries.find(item => item.bowler && item.over &&
    (status.period == null || Number(item.period) === Number(status.period)));
  const allPlayers = (summary.rosters ?? []).flatMap(group => group.roster ?? []);
  const roster = (summary.rosters ?? []).filter(group => !status.battingTeamId ||
    String(group.team?.id) === String(status.battingTeamId)).flatMap(group => group.roster ?? []);
  function card(athlete, role, stats) {
    const name = athlete?.displayName || athlete?.shortName || athlete?.name;
    if (athlete?.id == null || !name) return null;
    const id = String(athlete.id);
    const rosterAthlete = allPlayers.find(entry => String(entry.athlete?.id) === id)?.athlete;
    return {id,name,role,stats,headshot:rosterAthlete?.headshot?.href || athlete.headshot?.href};
  }
  function batter(role, feedPlayer) {
    const entry = roster.find(item => item.active && item.activeName?.trim().toLowerCase() === role.toLowerCase());
    const athlete = entry?.athlete || feedPlayer?.athlete;
    const deliveryStats = athlete?.id != null && String(athlete.id) === String(feedPlayer?.athlete?.id) ? feedPlayer : null;
    const inning = [...(entry?.linescores ?? [])].reverse().find(line => Number(line.period) === Number(status.period));
    const stats = (inning?.statistics?.categories ?? []).flatMap(category => category.stats ?? []);
    const runs = stats.find(stat => stat.name === 'runs')?.value ?? deliveryStats?.totalRuns;
    const faced = stats.find(stat => stat.name === 'ballsFaced')?.value ?? deliveryStats?.faced;
    return card(athlete,role,Number.isFinite(runs) && Number.isFinite(faced) ? runs + ' (' + faced + ')' : '—');
  }
  const bowler = delivery?.bowler;
  const bowling = Number.isFinite(bowler?.wickets) && Number.isFinite(bowler?.conceded)
    ? bowler.wickets + '–' + bowler.conceded + (Number.isFinite(bowler.overs) ? ' (' + bowler.overs + ' ov)' : '') : '—';
  return [
    batter('Striker',delivery?.dismissal?.dismissal ? null : delivery?.batsman),
    batter('Non-striker',delivery?.dismissal?.dismissal ? null : delivery?.otherBatsman),
    card(bowler?.athlete,'Bowler',bowling)
  ].filter(Boolean);
}

function paintPlayers(ctx, players, theme, width, y, text) {
  const cardWidth = (width - 44) / 3;
  for (const [index,player] of players.entries()) {
    const x = 14 + index * (cardWidth + 8);
    ctx.fillStyle = theme.score;
    ctx.fillRect(x,y,cardWidth,55);
    const photo = playerPhotos.get(player.id);
    if (photo) ctx.drawImage(photo,x+5,y+7,40,40);
    else {
      ctx.fillStyle = theme.panel;
      ctx.fillRect(x+5,y+7,40,40);
      const initials = player.name.trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase();
      text(initials,x+10,y+33,17,30,theme.highlight);
    }
    text(player.role,x+51,y+13,12,cardWidth-56,theme.highlight);
    text(player.name,x+51,y+30,17,cardWidth-56);
    text(player.stats,x+51,y+49,18,cardWidth-56);
  }
}

const liveInputs = [picker,cameraFacing,stopCamera,connect,disconnect,liveTitle,livePrivacy,audience,matchField,orientation];
let scheduled = [];
let broadcast;

async function relayCall(path, options = {}, session) {
  const headers = {...options.headers};
  if (session) headers['X-Cric-Session'] = session;
  const response = await fetch(relay + path, {...options, headers, targetAddressSpace:'loopback',
    signal:AbortSignal.timeout(8000)});
  const value = await response.json();
  if (!response.ok) throw Error(value.error || 'The phone encoder could not complete the request.');
  return value;
}

async function youtube(token, path, query, method = 'GET', body) {
  const url = new URL('https://www.googleapis.com/youtube/v3/' + path);
  url.search = new URLSearchParams(query);
  const response = await fetch(url,{method,headers:{Authorization:'Bearer ' + token,
    ...(body ? {'Content-Type':'application/json'} : {})},body:body ? JSON.stringify(body) : undefined,
    signal:AbortSignal.timeout(10000)});
  if (response.status === 204) return {};
  const data = await response.json();
  if (!response.ok) {
    const reason = data.error?.errors?.[0]?.reason;
    const error = Error(data.error?.message || 'YouTube rejected the request.');
    error.reason = reason;
    error.status = response.status;
    throw error;
  }
  return data;
}

async function loadBroadcastMatches() {
  try {
    const response = await fetch('https://site.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket&region=in&lang=en&limit=100',
      {signal:AbortSignal.timeout(10000)});
    if (!response.ok) return;
    const data = await response.json();
    for (const league of data.sports?.find(sport=>sport.name.toLowerCase()==='cricket')?.leagues ?? []) {
      for (const event of league.events ?? []) {
        if (event.competitors?.length >= 2 && event.status !== 'post') scheduled.push({...event,leagueId:league.id});
      }
    }
    scheduled.sort((a,b)=>Number(b.status==='in')-Number(a.status==='in'));
    for (const event of scheduled) matchField.add(new Option(event.name || event.shortName,event.id));
    const params = new URLSearchParams(location.search);
    const selected = scheduled.find(event=>event.id===params.get('match') && String(event.leagueId)===params.get('series'));
    if (selected && !matchField.value) matchField.value=selected.id;
    refreshComposition();
  } catch {}
}

function battingIndicators(summary, competition, deliveries) {
  const status = competition.status;
  if (status?.type?.state !== 'in') return {};
  const team = competition.competitors.find(item=>String(item.team?.id ?? item.id)===String(status.battingTeamId));
  const activeInnings = (team?.linescores ?? []).find(inning=>inning.isCurrent && inning.isBatting) ||
    (team?.linescores ?? []).filter(inning=>inning.isBatting).at(-1) ||
    competition.competitors.flatMap(item=>item.linescores ?? []).find(inning=>inning.isCurrent && inning.isBatting);
  const overs = String(activeInnings?.overs ?? '').match(/^(\d+)(?:\.([0-6]))?$/);
  const balls = overs ? Number(overs[1])*6+Number(overs[2] || 0) : 0;
  const latest = deliveries[0];
  const runRate = balls && Number.isFinite(activeInnings?.runs) ? activeInnings.runs*6/balls :
    latest && (status.period == null || Number(latest.period) === Number(status.period)) ? latest.innings?.runRate : undefined;
  const eligible = (summary.rosters ?? []).filter(group=>!status.battingTeamId || String(group.team?.id)===String(status.battingTeamId));
  const roster = eligible.flatMap(group=>group.roster ?? []);
  function batter(role) {
    const player = roster.find(entry=>entry.active && entry.activeName?.trim().toLowerCase()===role);
    const athlete = player?.athlete;
    if (!athlete) return undefined;
    const name = athlete.displayName || athlete.shortName || athlete.name;
    if (!name) return undefined;
    const inning = [...(player.linescores ?? [])].reverse().find(line=>Number(line.period)===Number(status.period));
    const stats = (inning?.statistics?.categories ?? []).flatMap(category=>category.stats ?? []);
    const runs = stats.find(stat=>stat.name==='runs')?.value;
    const faced = stats.find(stat=>stat.name==='ballsFaced')?.value;
    return name + (Number.isFinite(runs) && Number.isFinite(faced) ? '  '+runs+' ('+faced+')' : '');
  }
  return {runRate:Number.isFinite(runRate) ? runRate.toFixed(2) : undefined,
    striker:batter('striker'), nonStriker:batter('non-striker')};
}

async function updateBroadcastMatch(session) {
  if (!session.match) return;
  try {
    const url = new URL('https://site.web.api.espn.com/apis/site/v2/sports/cricket/' + encodeURIComponent(session.match.leagueId) + '/summary');
    url.search = new URLSearchParams({event:session.match.id,lang:'en',region:'in'});
    const response = await fetch(url,{signal:AbortSignal.timeout(6000)});
    if (!response.ok) return;
    const summary = await response.json();
    const competition = summary.header?.competitions?.[0];
    if (!competition?.competitors?.length) return;
    const balls = Object.values(competition.commentaries ?? {}).flat()
      .filter(item=>item?.shortText || item?.text).sort((a,b)=>b.period-a.period || b.sequence-a.sequence);
    const latest = balls[0]?.period;
    trackDeliveries(session, balls, competition.status?.type?.state === 'in');
    const players = activePlayers(summary, competition, balls);
    session.graphics = {
      players,
      ...battingIndicators(summary,competition,balls),
      live:competition.status?.type?.state === 'in',
      scores:competition.competitors.map(team=>[team.team?.abbreviation || team.team?.displayName || 'Team',team.score || '—']),
      status:competition.status?.summary || competition.status?.type?.detail || 'Live match updates',
      headlines:balls.slice(0,3).map(item=>item.shortText || item.text),
      points:balls.filter(item=>item.period===latest && Number.isFinite(item.innings?.balls) && Number.isFinite(item.innings?.runs))
        .slice(0,30).reverse().map(item=>item.innings.runs)
    };
    if ((broadcast || previewScene) === session) {
      const roster = new Map(players.map(player => [player.id,player]));
      for (const group of summary.rosters ?? []) {
        for (const entry of group.roster ?? []) {
          const athlete = entry.athlete;
          const id = athlete?.id == null ? '' : String(athlete.id);
          const name = athlete?.displayName || athlete?.shortName || athlete?.name;
          if (id && name && !roster.has(id)) roster.set(id,{id,name,headshot:athlete.headshot?.href});
        }
      }
      updateHeadshotPlayers([...roster.values()]);
      for (const player of players) void loadAutomaticPhoto(player);
    }
  } catch {}
}

function trackDeliveries(session, commentaries, live) {
  const deliveries = commentaries.filter(item => item.bowler && item.over &&
    Number.isFinite(item.period) && Number.isFinite(item.sequence));
  const latest = deliveries[0];
  if (!latest) return;
  const previous = session.lastDelivery;
  const newer = item => item.period > previous.period ||
    (item.period === previous.period && item.sequence > previous.sequence);
  if (previous && !newer(latest)) return;
  session.lastDelivery = latest;
  if (!live || !previous) return;
  const fresh = deliveries.filter(newer).reverse();
  session.pendingDeliveries ??= [];
  for (const item of fresh) {
    const summary = item.shortText || item.text;
    session.pendingDeliveries.push({
      title: item.dismissal?.dismissal ? 'WICKET' : item.boundary && item.scoreValue === 6 ? 'SIX' :
        item.boundary && item.scoreValue === 4 ? 'FOUR' : 'BALL UPDATE',
      summary
    });
  }
}

function paintDelivery(ctx, session, theme, width, text) {
  const now = performance.now();
  if (!session.delivery || now - session.delivery.started >= 1800) {
    const next = session.pendingDeliveries?.shift();
    session.delivery = next ? {...next, started:now} : null;
  }
  if (!session.delivery) return;
  const {title, summary, started} = session.delivery;
  const progress = Math.min((now - started) / 460, 1);
  const x = 38 + 36 * (1 - progress) ** 2;
  const y = 54 - 16 * Math.sin(Math.PI * progress);
  ctx.fillStyle = theme.panel;
  ctx.fillRect(14, 14, width - 28, 80);
  ctx.fillStyle = theme.highlight;
  ctx.fillRect(14, 14, width - 28, 4);
  ctx.fillStyle = '#c82e3d';
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 8);
  ctx.lineTo(x + 6, y - 8);
  ctx.stroke();
  text(title, 96, 46, 23, width - 120, theme.highlight);
  text(summary, 96, 74, 20, width - 120);
}

function configureCanvas() {
  const vertical = orientation.value === 'portrait';
  liveCanvas.width = vertical ? 720 : 1280;
  liveCanvas.height = vertical ? 1280 : 720;
  liveCanvas.style.aspectRatio = vertical ? '9 / 16' : '16 / 9';
}

function seedGraphics(match) {
  if (!match) return null;
  return {
    live:(match.fullStatus?.type?.state || match.status) === 'in',
    scores:match.competitors.map(team=>[team.abbreviation || team.displayName || team.name,team.score || '—']),
    status:match.fullStatus?.longSummary || match.summary || 'Match updates',
    headlines:[],points:[]
  };
}

function paintCamera(ctx, x, y, boxWidth, boxHeight, portrait, text) {
  if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    if (portrait) {
      const scale = Math.min(boxWidth / sourceWidth, boxHeight / sourceHeight);
      const fittedWidth = sourceWidth * scale;
      const fittedHeight = sourceHeight * scale;
      ctx.drawImage(video, x + (boxWidth - fittedWidth) / 2, y + (boxHeight - fittedHeight) / 2, fittedWidth, fittedHeight);
    } else {
      // Fill the landscape camera area without stretching or rotating the image.
      const scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight);
      const cropWidth = boxWidth / scale;
      const cropHeight = boxHeight / scale;
      ctx.drawImage(video, (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2,
        cropWidth, cropHeight, x, y, boxWidth, boxHeight);
    }
  } else {
    text('Start camera preview',x+20,y+boxHeight/2,22,boxWidth-40,'#b2bdd1');
  }
}

function paintMatchDesk(ctx, session, theme, text) {
  const {graphics} = session;
  const players = graphics.players ?? [];
  const [home, away] = graphics.scores;
  const panel = (x,y,w,h,fill = theme.panel) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x,y,w,h);
  };

  panel(8,8,944,72);
  panel(8,8,300,72,theme.score);
  panel(652,8,300,72,theme.score);
  panel(8,8,944,3,theme.line);
  for (const [index, score] of [home,away].entries()) {
    if (!score) continue;
    const x = index ? 668 : 24;
    text(score[0],x,32,18,266,theme.highlight);
    text(score[1],x,65,34,266);
  }
  text('CRIC FLOCKS',326,32,20,310,theme.highlight);
  text(graphics.runRate == null ? 'Match centre' : 'Run rate ' + graphics.runRate,326,61,20,310);

  panel(8,88,236,228);
  panel(252,88,244,410);
  panel(8,324,236,174);
  panel(504,88,448,410,'#090b10');
  paintCamera(ctx,504,88,448,410,false,text);
  ctx.save();
  ctx.translate(504,88);
  paintDelivery(ctx,session,theme,448,text);
  ctx.restore();

  text('RUN PROGRESSION',20,117,17,212,theme.highlight);
  const points = graphics.points;
  if (points.length >= 2) {
    const left = 50, right = 229, top = 139, bottom = 275;
    const min = Math.min(...points), max = Math.max(...points);
    ctx.strokeStyle = theme.score;
    ctx.lineWidth = 1;
    for (const y of [top,(top+bottom)/2,bottom]) {
      ctx.beginPath();
      ctx.moveTo(left,y);
      ctx.lineTo(right,y);
      ctx.stroke();
    }
    text(String(max),20,top+5,13,27);
    text(String(min),20,bottom+5,13,27);
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 4;
    ctx.beginPath();
    points.forEach((runs,index) => {
      const x = left + (right-left)*index/(points.length-1);
      const y = bottom - (bottom-top)*(runs-min)/Math.max(max-min,1);
      if (index === 0) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    });
    ctx.stroke();
    text('Recent deliveries',20,302,15,211);
  } else text('Waiting for scoring data',20,155,16,212);

  text('RECENT BALLS',20,352,17,212,theme.highlight);
  const headlines = graphics.headlines.length ? graphics.headlines : ['Waiting for delivery updates'];
  headlines.slice(0,3).forEach((headline,index) => {
    const y = 367 + index*41;
    panel(19,y,213,32,theme.score);
    text(headline,26,y+22,16,197);
  });

  text('ACTIVE PLAYERS',267,117,17,212,theme.highlight);
  if (!players.length) text('Waiting for player data',267,155,16,212);
  players.forEach((player,index) => {
    const y = 133 + index*118;
    panel(263,y,222,108,theme.score);
    const photo = playerPhotos.get(player.id);
    if (photo) ctx.drawImage(photo,271,y+18,68,68);
    else {
      panel(271,y+18,68,68);
      const initials = player.name.trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase();
      text(initials,283,y+60,24,48,theme.highlight);
    }
    text(player.role,348,y+24,14,128,theme.highlight);
    text(player.name,348,y+49,18,128);
    text(player.stats,348,y+78,22,128);
  });

  panel(8,506,944,26);
  panel(8,506,113,26,theme.score);
  text(graphics.live ? 'LIVE MATCH' : 'MATCH UPDATE',16,525,15,97,theme.highlight);
  text(graphics.status,132,525,16,808);
}

function paintBroadcast(session) {
  const ctx = liveCanvas.getContext('2d');
  const portrait = liveCanvas.height > liveCanvas.width;
  const width = portrait ? 540 : 960;
  const height = portrait ? 960 : 540;
  ctx.setTransform(liveCanvas.width / width,0,0,liveCanvas.height / height,0,0);
  const graphics = session.graphics;
  const players = graphics?.players ?? [];
  const theme = broadcastThemes[broadcastTheme.value] || broadcastThemes.blue;
  const videoWidth = width;
  const videoHeight = graphics && portrait ? 579 : height;
  ctx.fillStyle='#090b10';
  ctx.fillRect(0,0,width,height);
  const text = (value,x,y,size,max,fill=theme.text) => {
    ctx.font='600 '+size+'px system-ui,sans-serif';
    ctx.fillStyle=fill;
    ctx.fillText(value || '',x,y,max);
  };
  if (!portrait && graphics) {
    paintMatchDesk(ctx, session, theme, text);
    return;
  }
  paintCamera(ctx,0,0,videoWidth,videoHeight,portrait,text);
  if (!graphics) return;
  paintDelivery(ctx, session, theme, videoWidth, text);
  ctx.fillStyle=theme.panel;
  ctx.fillRect(0,videoHeight,videoWidth,772 - videoHeight);
  ctx.fillRect(0,772,540,188);
  text('CRIC FLOCKS',20,videoHeight+25,17,videoWidth-40,theme.highlight);
  graphics.scores.slice(0,2).forEach(([name,score],i)=>{
    const x = 14 + i * 260;
    const y = videoHeight + 33;
    const cardWidth = 252;
    ctx.fillStyle = theme.score;
    ctx.fillRect(x, y, cardWidth, 46);
    ctx.fillStyle = theme.highlight;
    ctx.fillRect(x, y, 4, 46);
    text(name + '  ' + score, x + 13, y + 32, 26, cardWidth - 24);
  });
  if (graphics.live) {
    const rate = 'Run rate ' + (graphics.runRate ?? '—');
    const striker = 'On strike · ' + (graphics.striker ?? '—');
    const other = 'Non-striker · ' + (graphics.nonStriker ?? '—');
    text(rate,315,videoHeight+25,16,160,theme.highlight);
    if (!players.length) {
      text(striker,20,687,18,500,theme.highlight);
      text(other,20,713,18,500);
    }
  }
  if (players.length) paintPlayers(ctx,players,theme,videoWidth,videoHeight+85,text);
  text(graphics.status,20,746,15,videoWidth-40);
  const sx=16, sy=800, sw=235;
  text('Commentary',sx,sy,20,sw,theme.highlight);
  for (const [index,line] of (graphics.headlines.length ? graphics.headlines : ['Waiting for delivery updates']).entries()) {
    text(line,sx,sy+30+index*25,15,sw);
  }
  const chartX=278, chartY=800;
  text('Score progression',chartX,chartY,19,228,theme.highlight);
  if (graphics.points.length < 2) {
    text('Waiting for chart data',chartX,chartY+33,15,228);
    return;
  }
  const top=chartY+23,bottom=916,left=chartX+4,right=left+215;
  const max=Math.max(...graphics.points,1),min=Math.min(...graphics.points);
  ctx.strokeStyle=theme.score;
  ctx.lineWidth=1;
  ctx.strokeRect(left,top,right-left,bottom-top);
  ctx.beginPath();
  ctx.lineWidth=4;
  ctx.strokeStyle=theme.line;
  graphics.points.forEach((runs,index)=>{
    const x=left+(right-left)*index/(graphics.points.length-1);
    const y=bottom-(bottom-top)*(runs-min)/Math.max(max-min,1);
    if (index===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();
  text(min+' to '+max+' runs',chartX,bottom+23,15,228);
}

let previewScene = {};
let previewRender;
let previewPoll;

function refreshComposition() {
  if (broadcast) return;
  clearInterval(previewRender);
  clearInterval(previewPoll);
  const match = scheduled.find(item => item.id === matchField.value);
  const scene = {match,graphics:seedGraphics(match)};
  if (previewScene.match?.id !== match?.id) updateHeadshotPlayers([]);
  previewScene = scene;
  configureCanvas();
  paintBroadcast(scene);
  if (preview || match) previewRender = setInterval(() => {
    if (preview || scene.delivery || scene.pendingDeliveries?.length) paintBroadcast(scene);
  },1000/30);
  if (match) {
    const refresh = async () => {
      await updateBroadcastMatch(scene);
      if (previewScene === scene && !broadcast && !preview) paintBroadcast(scene);
    };
    refresh();
    previewPoll = setInterval(refresh,10000);
  }
}

function setBroadcastControls(busy) {
  for (const control of liveInputs) control.disabled=busy;
  liveButton.disabled=busy;
  endButton.disabled=!busy;
}

async function broadcastState(session, token) {
  const response = await youtube(token,'liveBroadcasts',{part:'status',id:session.eventId});
  return response.items?.[0]?.status?.lifeCycleStatus;
}

async function finishOnYouTube(session) {
  const token = channels.get(session.channelId)?.token;
  if (!token) return 'Reconnect the broadcast channel to confirm YouTube ended.';
  try {
    const state = await broadcastState(session,token);
    if (state === 'complete' || state === 'revoked') {
      saveSession(broadcastSessionKey,null);
      return 'Broadcast ended on YouTube.';
    }
    if (state === 'live' || state === 'testing') {
      await youtube(token,'liveBroadcasts/transition',{
        part:'status',id:session.eventId,broadcastStatus:'complete'
      },'POST');
      saveSession(broadcastSessionKey,null);
      return 'Broadcast ended on YouTube.';
    }
    if (state === 'ready' || state === 'created') {
      await youtube(token,'liveBroadcasts',{id:session.eventId},'DELETE');
      saveSession(broadcastSessionKey,null);
      return 'Broadcast was stopped before it went live.';
    }
    if (!state) saveSession(broadcastSessionKey,null);
  } catch {}
  return 'Video stopped. YouTube is configured to end the broadcast automatically.';
}

async function recoverBroadcast() {
  const session = sessionValue(broadcastSessionKey);
  if (!session?.eventId || broadcast) return;
  liveLink.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(session.eventId);
  liveLink.hidden = false;
  const token = channels.get(session.channelId)?.token;
  if (!token) {
    liveStatus.textContent = 'Reconnect the previous YouTube channel to check or end its broadcast.';
    return;
  }
  try {
    const state = await broadcastState(session,token);
    if (!state || state === 'complete' || state === 'revoked') {
      saveSession(broadcastSessionKey,null);
      liveStatus.textContent = 'The previous YouTube broadcast has ended.';
      return;
    }
  } catch {}
  if (broadcast) return;
  endButton.disabled=false;
  liveButton.disabled=true;
  liveStatus.textContent = 'A previous broadcast may still be open on YouTube. Tap End Stream.';
}

async function endBroadcast(reason) {
  const session = broadcast;
  if (!session) {
    const saved = sessionValue(broadcastSessionKey);
    if (!saved) return;
    endButton.disabled=true;
    liveStatus.textContent = await finishOnYouTube(saved);
    liveButton.disabled=Boolean(sessionValue(broadcastSessionKey));
    endButton.disabled=!liveButton.disabled;
    return;
  }
  if (session.stopping) return;
  session.stopping=true;
  endButton.disabled=true;
  clearInterval(session.drawTimer);
  clearInterval(session.matchTimer);
  clearInterval(session.statusTimer);
  if (session.recorder && session.recorder.state !== 'inactive') session.recorder.stop();
  await Promise.race([session.closed ?? Promise.resolve(),new Promise(resolve=>setTimeout(resolve,3500))]);
  if (session.id) await relayCall('/stop',{method:'POST'},session.id).catch(()=>{});
  for (const track of session.canvasStream?.getTracks() ?? []) track.stop();
  const result = session.ingestStarted ? await finishOnYouTube(session) : '';
  if (broadcast === session) {
    broadcast=undefined;
    refreshComposition();
    setBroadcastControls(false);
    startCamera.disabled=!!preview;
    const hasPending = Boolean(sessionValue(broadcastSessionKey));
    liveButton.disabled=hasPending;
    endButton.disabled=!hasPending;
    liveStatus.textContent=[reason,result].filter(Boolean).join(' ') || 'Broadcast stopped.';
  }
}

liveButton.onclick = async () => {
  eligibility.hidden=true;
  const channel = channels.get(picker.value);
  if (!channel?.token || channel.expires <= Date.now()) {liveStatus.textContent='Connect and select a YouTube channel first.';return;}
  if (!preview) {liveStatus.textContent='Start the camera and microphone preview first.';return;}
  if (!liveTitle.value.trim()) {liveTitle.reportValidity();return;}
  if (!audience.value) {audience.reportValidity();return;}
  if (typeof MediaRecorder === 'undefined' || !liveCanvas.captureStream) {
    liveStatus.textContent='This browser cannot send the studio video. Use Chrome on your phone.';return;
  }
  const mime=['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(type=>MediaRecorder.isTypeSupported(type));
  if (!mime) {liveStatus.textContent='This browser cannot encode a supported video format.';return;}
  const match = scheduled.find(item=>item.id===matchField.value);
  if (!match) {liveStatus.textContent='Choose a fixture to add its scoreboard to the broadcast.';return;}
  const session={match,stopping:false,sending:Promise.resolve(),queued:0,ingestStarted:false};
  broadcast=session;
  clearInterval(previewRender);
  clearInterval(previewPoll);
  setBroadcastControls(true);
  startCamera.disabled=true;
  endButton.disabled=true;
  liveLink.hidden=true;
  let eventId,streamId;
  try {
    liveStatus.textContent='Connecting to the encoder on this phone…';
    let health;
    try {health=await relayCall('/health');}
    catch {throw Error('Phone encoder unavailable. Allow Chrome local-network access if prompted, then retry.');}
    if (!health.ready || health.busy) throw Error('The phone encoder is already in use.');
    const identity=await authorizedChannels(channel.token);
    if (identity.length !== 1 || identity[0].id !== channel.id) throw Error('Reconnect and authorize this specific channel in YouTube before going live.');
    liveStatus.textContent='Preparing YouTube broadcast for '+channel.title+'…';
    const token=channel.token;
    const event=await youtube(token,'liveBroadcasts',{part:'snippet,status,contentDetails'},'POST',{
      snippet:{title:liveTitle.value.trim(),description:[...photoCredits].join('\n').slice(0,5000),scheduledStartTime:new Date(Date.now()+120000).toISOString()},
      status:{privacyStatus:livePrivacy.value,selfDeclaredMadeForKids:audience.value==='yes'},
      contentDetails:{enableAutoStart:true,enableAutoStop:true}
    });
    eventId=event.id;
    session.eventId=eventId;
    session.channelId=channel.id;
    const source=await youtube(token,'liveStreams',{part:'snippet,cdn,contentDetails'},'POST',{
      snippet:{title:'Cric Flocks · '+liveTitle.value.trim().slice(0,70)},
      cdn:{ingestionType:'rtmp',resolution:'720p',frameRate:'30fps'},
      contentDetails:{isReusable:false}
    });
    streamId=source.id;
    const ingestion=source.cdn?.ingestionInfo;
    if (!eventId || !streamId || !ingestion?.rtmpsIngestionAddress || !ingestion?.streamName) throw Error('YouTube did not return a secure encoder destination.');
    await youtube(token,'liveBroadcasts/bind',{part:'id,contentDetails',id:eventId,streamId},'POST');
    const local=await relayCall('/start',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({endpoint:ingestion.rtmpsIngestionAddress,key:ingestion.streamName})});
    session.id=local.session;
    session.graphics=previewScene.match?.id === match.id && previewScene.graphics ? previewScene.graphics : seedGraphics(match);
    if (previewScene.match?.id === match.id) session.lastDelivery = previewScene.lastDelivery;
    configureCanvas();
    paintBroadcast(session);
    session.drawTimer=setInterval(()=>paintBroadcast(session),1000/30);
    updateBroadcastMatch(session);
    session.matchTimer=setInterval(()=>updateBroadcastMatch(session),10000);
    session.canvasStream=liveCanvas.captureStream(30);
    const input=new MediaStream([...session.canvasStream.getVideoTracks(),...preview.getAudioTracks()]);
    const recorder=new MediaRecorder(input,{mimeType:mime,videoBitsPerSecond:1400000,audioBitsPerSecond:96000});
    session.recorder=recorder;
    session.closed=new Promise(resolve=>recorder.addEventListener('stop',()=>{session.sending.finally(resolve);},{once:true}));
    recorder.ondataavailable=event=>{
      if (!event.data.size) return;
      session.queued += event.data.size;
      if (session.queued > 6*1024*1024) {endBroadcast('The encoder could not keep up. Broadcast stopped.');return;}
      session.sending=session.sending.then(async()=>{
        const state=await relayCall('/media',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:event.data},session.id);
        if (state.encoding && !session.stopping && !session.live) liveStatus.textContent='Video is being sent to YouTube as '+channel.title+'. Waiting for YouTube to confirm the broadcast is live…';
      }).catch(()=>{endBroadcast('Encoder connection dropped. Broadcast stopped.');}).finally(()=>{session.queued-=event.data.size;});
    };
    recorder.onerror=()=>endBroadcast('The browser encoder stopped.');
    recorder.start(750);
    session.ingestStarted=true;
    saveSession(broadcastSessionKey,{eventId,channelId:channel.id});
    session.statusTimer=setInterval(async()=>{
      try {
        if (await broadcastState(session,token) === 'live' && broadcast === session && !session.stopping) {
          session.live=true;
          liveStatus.textContent='Live on YouTube · '+channel.title;
        }
      } catch {}
    },10000);
    endButton.disabled=false;
    liveLink.href='https://www.youtube.com/watch?v='+encodeURIComponent(eventId);
    liveLink.hidden=false;
    liveStatus.textContent='Sending camera, microphone, and scoreboard to YouTube…';
  } catch(error) {
    if (!session.ingestStarted) {
      const cleanup=[];
      if (eventId) cleanup.push(youtube(channel.token,'liveBroadcasts',{id:eventId},'DELETE'));
      if (streamId) cleanup.push(youtube(channel.token,'liveStreams',{id:streamId},'DELETE'));
      await Promise.allSettled(cleanup);
    }
    const unavailable = ['liveStreamingNotEnabled','livePermissionBlocked'].includes(error.reason)
      || /not enabled for live streaming/i.test(error.message);
    if (unavailable) eligibility.hidden=false;
    if (error.status === 401) {channels.delete(channel.id); refreshPicker();}
    await endBroadcast(unavailable ? 'YouTube has not enabled live streaming for '+channel.title+'. Verify the channel and enable live in YouTube Studio.' :
      error.status === 401 ? 'This YouTube session expired. Sign in again.' : error.message);
  }
};
endButton.onclick = () => endBroadcast();
window.addEventListener('pagehide',()=>{
  const session=broadcast;
  if (session?.id) fetch(relay+'/stop',{method:'POST',headers:{'X-Cric-Session':session.id},keepalive:true}).catch(()=>{});
});
orientation.onchange = matchField.onchange = refreshComposition;
broadcastTheme.onchange = () => paintBroadcast(broadcast || previewScene);
headshotPlayer.onchange = () => {
  resetPhotoLookup();
  headshotRemove.disabled = !playerPhotos.has(headshotPlayer.value);
  headshotStatus.textContent = '';
  const player = headshotPlayers.find(item => item.id === headshotPlayer.value);
  if (player) void restorePlayerPhoto(player);
};
headshotFind.onclick = async () => {
  const player = headshotPlayers.find(item => item.id === headshotPlayer.value);
  if (!player) return;
  resetPhotoLookup();
  const request = lookupRequest;
  headshotFind.disabled = true;
  headshotStatus.textContent = 'Looking up ' + player.name + '…';
  try {
    const result = await findPlayerPhoto(player);
    if (request !== lookupRequest) return;
    if (!result) {
      headshotStatus.textContent = 'No verified photo found for ' + player.name + '. You can still add a file.';
      return;
    }
    const candidate = await preparePlayerPhoto(player,result);
    if (request !== lookupRequest) return;
    photoCandidate = candidate;
    const link = document.createElement('a');
    link.href = result.source;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'View source photo';
    headshotCredit.replaceChildren(document.createTextNode(photoCandidate.credit + ' '),link);
    headshotPreview.src = candidate.photo.toDataURL();
    headshotPreview.alt = 'Suggested photo for ' + player.name;
    headshotStatus.textContent = 'Confirm this photo shows ' + player.name + ' before using it.';
    headshotCandidate.hidden = false;
  } catch (error) {
    if (request === lookupRequest) headshotStatus.textContent = error.message || 'Photo lookup is temporarily unavailable.';
  } finally {
    if (request === lookupRequest) headshotFind.disabled = false;
  }
};
headshotUse.onclick = () => {
  if (!photoCandidate || photoCandidate.id !== headshotPlayer.value) return;
  photoRequest++;
  applyPlayerPhoto(photoCandidate);
  headshotStatus.textContent = 'Photo added. Copy the credit into your YouTube description.';
  resetPhotoLookup();
  paintBroadcast(broadcast || previewScene);
};
headshotFile.onchange = async () => {
  const id = headshotPlayer.value;
  const file = headshotFile.files[0];
  headshotFile.value = '';
  if (!id || !file) return;
  const request = ++photoRequest;
  if (file.size > 10 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) {
    headshotStatus.textContent = 'Choose a JPG, PNG, or WebP image up to 10 MB.';
    return;
  }
  try {
    const image = await createImageBitmap(file);
    const size = Math.min(image.width,image.height);
    const photo = document.createElement('canvas');
    photo.width = photo.height = 128;
    photo.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,128,128);
    image.close();
    if (request !== photoRequest) return;
    playerPhotos.set(id,photo);
    headshotRemove.disabled = !playerPhotos.has(headshotPlayer.value);
    try {
      localStorage.setItem(savedPhotoPrefix + id,photo.toDataURL('image/webp',.85));
      headshotStatus.textContent = 'Photo saved on this device. It will appear when this player comes into play.';
    } catch {
      headshotStatus.textContent = 'Photo added for this session. Device storage could not save it.';
    }
    paintBroadcast(broadcast || previewScene);
  } catch {
    if (request === photoRequest) headshotStatus.textContent = 'Could not open that image.';
  }
};
headshotRemove.onclick = () => {
  photoRequest++;
  const id = headshotPlayer.value;
  autoPhotoAttempts.add(id);
  removedPhotos.add(id);
  playerPhotos.delete(id);
  try { localStorage.removeItem(savedPhotoPrefix + id); } catch {}
  headshotRemove.disabled = true;
  headshotStatus.textContent = 'Photo removed.';
  paintBroadcast(broadcast || previewScene);
};
restoreChannels();
recoverBroadcast();
refreshComposition();
loadBroadcastMatches();
