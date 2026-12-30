/**
 * رگرسیون بخش «دسته‌بندی» صفحهٔ خانه.
 *
 * قبلاً برچسب‌ها با `white-space: nowrap` از ستون بیرون می‌زدند و روی
 * برچسب همسایه می‌افتادند («کالای دیجیتال» + «زیبایی و سلامت» کنار هم
 * یک رشتهٔ بلند دیده می‌شد) و کاشی‌ها هم مربع نبودند (۴۸×۶۰).
 * این تست همان قراردادها را قفل می‌کند.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import sharp from "sharp";

const page = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/commerce.css", import.meta.url), "utf8");

/* ---------- نشانه‌گذاری ---------- */

test("category tiles use the pre-cropped square thumbnails", () => {
  assert.match(page, /\/cats\/c\$\{i\}\.webp/);
  // اندازهٔ صریح جلوگیری از پرش چیدمان (CLS) می‌کند
  assert.match(page, /width=\{176\} height=\{176\}/);
  // تصویرِ دسته تزئینی است و متن برچسب کنارش هست
  assert.match(page, /alt=""/);
});

test("tile markup separates artwork from label and marks the all-categories action", () => {
  assert.match(page, /className="ql-tile"/);
  assert.match(page, /className="ql-name"/);
  assert.match(page, /className=\{i === 9 \? "ql-all" : undefined\}/);
  // آیکون lucide باید از درخت دسترس‌پذیری بیرون بماند
  assert.match(page, /<LayoutGrid aria-hidden="true" \/>/);
});

/* ---------- چیدمان ---------- */

/** همهٔ بلوک‌های یک انتخابگر را برمی‌گرداند (چند بلوک بازنویسی وجود دارد). */
const blocks = (selector: string) =>
  [...css.matchAll(new RegExp(`\\${selector} \\{[^}]*\\}`, "gs"))].map((m) => m[0]);

test("labels wrap inside their column instead of overflowing", () => {
  const button = blocks(".commerce-view .quickLinks button").find((b) => b.includes("flex-direction: column")) ?? "";
  assert.match(button, /white-space:\s*normal/);
  assert.match(button, /min-width:\s*0/);
  assert.match(button, /min-height:\s*44px/);
  const name = blocks(".commerce-view .quickLinks .ql-name")[0] ?? "";
  assert.match(name, /-webkit-line-clamp:\s*2/);
  assert.match(name, /overflow:\s*hidden/);
  assert.match(name, /overflow-wrap:\s*break-word/);
});

test("tiles stay square and never shrink below the touch guidance", () => {
  const tile = blocks(".commerce-view .quickLinks .ql-tile")[0] ?? "";
  assert.match(tile, /aspect-ratio:\s*1 \/ 1/);
  assert.match(tile, /width:\s*clamp\(/);
  // فاصلهٔ افقی حداقل ۸px طبق راهنمای هدف لمسی
  assert.match(css, /\.commerce-view \.quickLinks \{[^}]*column-gap|\.commerce-view \.quickLinks \{[^}]*gap:\s*[^;]*\b(8|9|10|12|14|16)px/s);
  assert.match(css, /@media \(max-width: 1023px\)[\s\S]*?grid-template-columns:\s*repeat\(5/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*?quickLinks button \{\s*font-size: 13\.5px/);
});

test("interaction states cover keyboard, touch and reduced motion", () => {
  assert.match(css, /\.commerce-view \.quickLinks button:focus-visible \{[^}]*outline:\s*3px solid/s);
  assert.match(css, /\.commerce-view \.quickLinks button:active \.ql-tile \{[^}]*scale\(\.96\)/s);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?quickLinks/);
});

/* ---------- تم ---------- */

test("the always-light storefront pins its palette so dark mode cannot invert text", () => {
  const scope = /\.commerce-view \{\s*--green:[\s\S]*?color-scheme: light;/.exec(css)?.[0] ?? "";
  assert.ok(scope.length > 0, "commerce-view token lock missing");
  assert.match(scope, /--color-text:\s*var\(--dark\)/);
  assert.match(scope, /--color-surface:\s*#ffffff/);
  assert.match(scope, /color-scheme:\s*light/);
});

/* ---------- فایل‌های تصویری ---------- */

test("square category thumbnails exist, are square and much lighter than the originals", async () => {
  for (let i = 0; i < 9; i += 1) {
    const file = new URL(`../public/cats/c${i}.webp`, import.meta.url);
    const meta = await sharp(file.pathname).metadata();
    assert.equal(meta.width, meta.height, `c${i} must be square`);
    assert.ok(meta.width >= 132, `c${i} is too small for 2× displays`);
    assert.ok(
      statSync(file.pathname).size < 25 * 1024,
      `c${i} should stay under 25KB`,
    );
  }
});
