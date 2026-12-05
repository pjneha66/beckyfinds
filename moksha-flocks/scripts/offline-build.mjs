import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const files = await readdir("out", { recursive: true, withFileTypes: true });
const paths = files.filter((file) => file.isFile()).map((file) =>
  join(file.parentPath, file.name).slice(3).replace(/\/index\.html$/, "/")
).filter((path) => !path.startsWith("/content/") && !path.startsWith("/404") && !["/sw.js", "/offline-index.json"].includes(path))
  .map((path) => path.split("/").map(encodeURIComponent).join("/")).sort();

const index = JSON.stringify(paths);
const worker = await readFile("public/sw.js", "utf8");
const buildId = createHash("sha256").update(index).update(worker).digest("hex").slice(0, 20);
await writeFile("out/offline-index.json", index);
await writeFile("out/sw.js", worker.replace("BUILD_ID", buildId));
