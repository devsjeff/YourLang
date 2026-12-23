// Serve dist/ the way Vercel will: with the redirects and headers from vercel.json.
//
//   npm run build && node tools/preview_dist.mjs [port]      -> http://127.0.0.1:8766
//
// Only simple rules are supported (exact-path redirects, one header block for every path),
// which is all vercel.json uses. Files outside dist/ are never served.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const root = resolve("dist");
const config = JSON.parse(await readFile("vercel.json", "utf8"));
const port = Number(process.argv[2]) || 8766;
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".woff2": "font/woff2", ".wasm": "application/wasm", ".png": "image/png", ".webmanifest": "application/manifest+json", ".zip": "application/zip", ".txt": "text/plain; charset=utf-8",
};
const headers = Object.fromEntries((config.headers || []).flatMap((rule) => rule.headers.map((h) => [h.key, h.value])));

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const redirect = (config.redirects || []).find((r) => r.source === url.pathname);
  if (redirect) { res.writeHead(redirect.statusCode || 307, { Location: redirect.destination, ...headers }); res.end(); return; }
  let file = normalize(join(root, decodeURIComponent(url.pathname)));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); res.end("Forbidden"); return; }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Cache-Control": "no-store", ...headers });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain", ...headers });
    res.end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`dist/ with Vercel's headers at http://127.0.0.1:${port}`));
