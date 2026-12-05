import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import worker from "../worker.mjs";

const directory = resolve("out");
const types = {
  ".html": "text/html; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".js": "application/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml",
};
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host}`);
    if (url.pathname === "/api/ask-gita") {
      const incoming = new Request(url, {
        method: request.method,
        headers: request.headers,
        ...(request.method === "POST" ? { body: Readable.toWeb(request), duplex: "half" } : {}),
      });
      const result = await worker.fetch(incoming, {
        ASSETS: {
          async fetch(asset) {
            const file = resolve(directory, `.${new URL(asset.url).pathname}`);
            if (!file.startsWith(directory + sep)) return new Response(null, { status: 404 });
            return new Response(await readFile(file), { headers: { "Content-Type": "application/json" } });
          },
        },
      });
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(await result.text());
      return;
    }
    let file = resolve(directory, `.${decodeURIComponent(url.pathname)}`);
    if (file !== directory && !file.startsWith(directory + sep)) {
      response.writeHead(404).end();
      return;
    }
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith("/")) {
        response.writeHead(308, { location: `${url.pathname}/${url.search}` }).end();
        return;
      }
      file = resolve(file, "index.html");
    }
    response.setHeader("content-type", types[extname(file)] ?? "application/octet-stream");
    response.end(await readFile(file));
  } catch {
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" }).end(await readFile("out/404.html").catch(() => "Page unavailable"));
  }
}).listen(Number(process.env.PORT ?? 3000), "127.0.0.1", () => console.log("Moksha Flocks preview ready"));
