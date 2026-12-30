#!/usr/bin/env node
/**
 * پس‌پردازش خروجی استاتیک برای استقرار روی زیرمسیر (مثلاً GitHub Pages).
 *
 * Next خودش مسیر همهٔ chunkها، `next/link` و `next/image` را با basePath
 * منتشر می‌کند، اما `url()`های مطلق داخل CSS و styleهای درون‌خطی را
 * بازنویسی نمی‌کند. این اسکریپت همان یک کار را انجام می‌دهد و بعد بررسی
 * می‌کند که هیچ ارجاع ریشه‌ای در خروجی جا نمانده باشد.
 *
 * استفاده:  NEXT_PUBLIC_BASE_PATH=/Jam-Life node scripts/postbuild-static.mjs
 * بدون basePath این اسکریپت هیچ‌کاری نمی‌کند (استقرار روی ریشه).
 */
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";

const OUT = process.env.STATIC_OUT_DIR || "out";
const RAW_BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const BASE = RAW_BASE === "/" ? "" : RAW_BASE.replace(/\/+$/, "");

if (!BASE) {
  console.log("[postbuild] بدون basePath — خروجی برای استقرار روی ریشه آماده است.");
  process.exit(0);
}

/** @returns {Promise<string[]>} */
async function walk(dir) {
  const entries = await readdir(dir);
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

/** پیشوند basePath را به هر url(/…) که از قبل پیشوند ندارد می‌چسباند.
 * idempotent است: اجرای دوباره چیزی را دو بار پیشوند نمی‌کند. */
const prefixUrl = (text) =>
  text.replace(/url\(\s*(["']?)(\/[^)"']*)/g, (match, quote, path) => {
    if (path.startsWith("//") || path === BASE || path.startsWith(`${BASE}/`)) return match;
    return `url(${quote}${BASE}${path}`;
  });

const prefixAttributes = (text) =>
  text.replace(/(src|href)="(\/(?!\/)[^"]*)"/g, (match, attr, path) =>
    path === BASE || path.startsWith(`${BASE}/`) ? match : `${attr}="${BASE}${path}"`,
  );

const files = await walk(OUT);
let rewritten = 0;
const touched = [];

for (const file of files) {
  const ext = extname(file);
  if (![".css", ".html", ".js", ".json", ".txt"].includes(ext)) continue;
  const before = await readFile(file, "utf8");
  let after = before;

  if (ext === ".css") {
    // url(/x) و url("/x) و url('/x) — فقط مسیرهای ریشه‌ای، نه data: و نه http(s)://
    after = prefixUrl(after);
  }

  if (ext === ".html") {
    // styleهای درون‌خطی و هر ارجاع مطلقی که Next جا گذاشته است.
    after = prefixUrl(after);
    after = prefixAttributes(after);
  }

  if (after !== before) {
    await writeFile(file, after);
    rewritten += 1;
    touched.push(file.replace(`${OUT}/`, ""));
  }
}

/* بررسی نهایی: هیچ url(/...) بدون پیشوند نباید باقی مانده باشد. */
const leftovers = [];
for (const file of touched) {
  const text = await readFile(join(OUT, file), "utf8");
  const unprefixed = [...text.matchAll(/url\(\s*["']?(\/[^)"']*)/g)]
    .map((m) => m[1])
    .filter((path) => !path.startsWith("//") && path !== BASE && !path.startsWith(`${BASE}/`));
  if (unprefixed.length) leftovers.push(`${file}: ${unprefixed.slice(0, 3).join(", ")}`);
}

console.log(`[postbuild] basePath = ${BASE} — ${rewritten} فایل بازنویسی شد.`);
if (leftovers.length) {
  console.error("[postbuild] ارجاع ریشه‌ای باقی‌مانده:\n  " + leftovers.join("\n  "));
  process.exit(1);
}
