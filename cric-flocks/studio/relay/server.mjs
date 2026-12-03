import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const origin = 'https://world-cricket-scores.plant-currency-6c1.workers.dev';
const port = 47843;
const encoder = process.env.CRIC_FFMPEG || 'ffmpeg';
if (spawnSync(encoder, ['-version'], {stdio:'ignore'}).status !== 0) {
  process.stderr.write('FFmpeg is required. Install it with pkg install ffmpeg.\n');
  process.exit(1);
}
let active;

function stop(session) {
  if (!session || session.ended) return;
  session.ended = true;
  clearTimeout(session.idle);
  session.child.stdin.end();
  const deadline = setTimeout(() => session.child.kill('SIGKILL'), 8000);
  deadline.unref();
  session.child.once('close', () => clearTimeout(deadline));
}

function touch(session) {
  clearTimeout(session.idle);
  session.idle = setTimeout(() => stop(session), 20000);
  session.idle.unref();
}

const server = createServer(async (req,res) => {
  const json = (status, body) => {
    res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(body));
  };
  if (req.headers.origin !== origin || req.headers.host !== '127.0.0.1:' + port) {
    return json(403,{error:'Open the Cloudflare Broadcast Studio to connect.'});
  }
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type, X-Cric-Session');
  res.setHeader('Access-Control-Allow-Private-Network','true');
  res.setHeader('Vary','Origin');
  if (req.method === 'OPTIONS') {res.writeHead(204);res.end();return;}
  if (req.method === 'GET' && req.url === '/health') return json(200,{ready:true,busy:Boolean(active && !active.closed)});

  async function read(limit) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) return null;
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
  try {
    if (req.method === 'POST' && req.url === '/start') {
      if (active && !active.closed) return json(409,{error:'Another broadcast is still closing or running.'});
      if (!req.headers['content-type']?.startsWith('application/json')) return json(415,{error:'Expected JSON.'});
      const body = await read(2048);
      if (!body) return json(413,{error:'Configuration too large.'});
      const {endpoint,key} = JSON.parse(body);
      const target = new URL(endpoint);
      if (target.protocol !== 'rtmps:' || !['a.rtmps.youtube.com','b.rtmps.youtube.com'].includes(target.hostname) ||
        (target.port && target.port !== '443') || !['/live2','/live2/'].includes(target.pathname) || target.username || target.password ||
        target.search || target.hash || typeof key !== 'string' || !/^[a-z0-9_-]{12,100}$/i.test(key)) {
        return json(400,{error:'YouTube did not provide an eligible RTMPS destination.'});
      }
      if (active && !active.closed) return json(409,{error:'Another broadcast is running.'});
      const child = spawn(encoder,['-hide_banner','-loglevel','error','-nostdin','-i','pipe:0',
        '-map','0:v:0','-map','0:a:0?','-c:v','libx264','-threads','2','-preset','ultrafast','-tune','zerolatency',
        '-pix_fmt','yuv420p','-r','30','-g','60','-b:v','1800k','-maxrate','2200k','-bufsize','3600k',
        '-c:a','aac','-b:a','96k','-ar','48000','-progress','pipe:1','-f','flv',target.href.replace(/\/$/,'')+'/'+key],
        {stdio:['pipe','pipe','ignore']});
      const session = {id:randomUUID(),child,closed:false,ended:false,frames:false,writing:false};
      active = session;
      child.stdout.on('data',chunk => {if (/frame=[1-9]/.test(chunk.toString())) session.frames = true;});
      child.stdin.on('error',() => stop(session));
      child.on('error',() => {session.closed=true;stop(session);});
      child.on('close',() => {session.closed=true;clearTimeout(session.idle);});
      touch(session);
      return json(201,{session:session.id});
    }
    const session = active;
    if (!session || req.headers['x-cric-session'] !== session.id) return json(404,{error:'Broadcast session not found.'});
    if (req.method === 'GET' && req.url === '/status') return json(200,{encoding:session.frames,closed:session.closed});
    if (req.method === 'POST' && req.url === '/stop') {stop(session);return json(200,{stopping:true});}
    if (req.method === 'POST' && req.url === '/media') {
      if (session.writing || session.closed || session.ended) return json(409,{error:'The encoder is unavailable.'});
      if (req.headers['content-type'] !== 'application/octet-stream') return json(415,{error:'Expected media.'});
      session.writing=true;
      try {
        const bytes = await read(2 * 1024 * 1024);
        if (!bytes || !bytes.length) return json(413,{error:'Invalid media chunk.'});
        touch(session);
        await new Promise((resolve,reject) => session.child.stdin.write(bytes,error => error ? reject(error) : resolve()));
        return json(200,{encoding:session.frames});
      } finally {session.writing=false;}
    }
    return json(404,{error:'Unknown route.'});
  } catch {
    if (!res.headersSent) json(400,{error:'The relay could not process this request.'});
  }
});

server.listen(port,'127.0.0.1',()=>process.stdout.write('Cric Flocks encoder ready on this phone.\n'));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>{stop(active);server.close();});
