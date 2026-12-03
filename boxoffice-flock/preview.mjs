import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import worker, { Snapshot } from './worker.mjs'

const snapshots = new Map()
const env = {
  SNAPSHOTS: {
    getByName(name) {
      if (!snapshots.has(name)) snapshots.set(name, new Snapshot({ storage: new MapStorage() }, env))
      return snapshots.get(name)
    }
  },
  ASSETS: {
    async fetch(request) {
      const path = new URL(request.url).pathname
      const assets = { '/styles.css': ['styles.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/post.js': ['post.js', 'text/javascript'] }
      const [file, type] = assets[path] || ['index.html', 'text/html']
      return new Response(await readFile(new URL('./public/' + file, import.meta.url)), { headers: { 'Content-Type': type } })
    }
  }
}

class MapStorage extends Map {
  put(key, value) { this.set(key, value) }
  getAlarm() { return this.get('alarmAt') ?? null }
  setAlarm(time) { this.set('alarmAt', time) }
}
const port = Number(process.env.PORT || 4173)
createServer(async (request, response) => {
  try {
    const result = await worker.fetch(new Request('http://127.0.0.1:' + port + request.url, { method: request.method }), env)
    response.writeHead(result.status, Object.fromEntries(result.headers))
    response.end(Buffer.from(await result.arrayBuffer()))
  } catch (error) {
    console.error(error)
    response.writeHead(500).end()
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
