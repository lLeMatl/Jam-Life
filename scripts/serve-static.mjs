#!/usr/bin/env node
/**
 * سرور استاتیک بدون وابستگی برای پیش‌نمایش خروجی `out/` — همان چیزی که
 * روی GitHub Pages یا هر میزبان فایل‌محور سرو می‌شود.
 *
 *   npm run build:static
 *   npm run serve:static          # http://localhost:4000/Jam-Life/
 *
 * متغیرها: PORT (پیش‌فرض ۴۰۰۰)، HOST (پیش‌فرض 0.0.0.0)
 */
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const OUT = process.env.STATIC_OUT_DIR || "out";
const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || "0.0.0.0";
const RAW_BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const BASE = RAW_BASE === "/" ? "" : RAW_BASE.replace(/\/+$/, "");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".zip": "application/zip",
  ".mp3": "audio/mpeg",
  ".webmanifest": "application/manifest+json",
};

const isFile = async (path) => {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    let pathname = decodeURIComponent(url.pathname);

    if (BASE && !pathname.startsWith(`${BASE}/`) && pathname !== BASE) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`فقط زیر ${BASE}/ سرو می‌شود`);
      return;
    }
    if (BASE) pathname = pathname.slice(BASE.length) || "/";

    const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
    const target = join(OUT, safe);
    const candidates = [target, `${target}.html`, join(target, "index.html")];

    for (const candidate of candidates) {
      if (!(await isFile(candidate))) continue;
      const type = TYPES[extname(candidate)] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": type,
        // فایل‌های هش‌دار Next تغییرناپذیرند؛ بقیه کوتاه‌مدت.
        "Cache-Control": candidate.includes("/_next/static/") ? "public, max-age=31536000, immutable" : "public, max-age=300",
      });
      createReadStream(candidate).pipe(res);
      return;
    }

    const notFound = join(OUT, "404.html");
    if (await isFile(notFound)) {
      res.writeHead(404, { "Content-Type": TYPES[".html"] });
      res.end(await readFile(notFound));
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404");
  } catch (error) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`500 ${String(error)}`);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`خروجی استاتیک روی http://localhost:${PORT}${BASE}/ سرو می‌شود (${OUT}/)`);
});
