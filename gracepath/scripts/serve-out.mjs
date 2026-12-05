import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("out");
const PORT = Number(process.env.PORT || 4406);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let filePath = path.join(OUT_DIR, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const htmlCandidate = path.join(OUT_DIR, `${urlPath.replace(/\/$/, "")}.html`);
    const indexCandidate = path.join(filePath, "index.html");
    if (fs.existsSync(htmlCandidate)) filePath = htmlCandidate;
    else if (fs.existsSync(indexCandidate)) filePath = indexCandidate;
    else {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Serving out/ on http://127.0.0.1:${PORT}`);
});
