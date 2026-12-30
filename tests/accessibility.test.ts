/**
 * Regression tests for the accessibility and resilience fixes made during the
 * UI/UX audit. They read the real sources, so a future refactor that silently
 * drops an accessible name or the offline map fallback fails here instead of
 * shipping to users.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every card image button exposes an accessible name", () => {
  const home = read("src/app/page.tsx");
  // کارت کالا و کارت فروشگاه: دکمهٔ عکس باید aria-label داشته باشد
  assert.match(home, /className="photo"\s+aria-label=\{`تصویر \$\{p\.name\}`\}/);
  assert.match(home, /aria-label=\{`تصویر \$\{s\.name\}`\}/);
  // تصویرِ کارت فروشگاه نباید alt خالی داشته باشد
  assert.doesNotMatch(home, /<img alt="" src=\{p\?\.img/);
});

test("empty states of full pages start with a real h1", () => {
  const offline = read("src/app/offline/page.tsx");
  assert.match(offline, /<h1 className="e-title">/);
  const tracking = read("src/components/features/order-tracking-page.tsx");
  assert.match(tracking, /<h1 className="e-title">/);
  // سبک h1 خالی‌ها با سبک b هم‌تراز است تا ظاهر صفحه عوض نشود
  const css = read("src/app/globals.css");
  assert.match(css, /\.empty b,\.empty \.e-title\{[^}]*font-size:16px/);
});

test("the map degrades to a readable grid when tiles cannot load", () => {
  const map = read("src/app/map/leaflet-map.tsx");
  assert.match(map, /tiles\.on\("tileerror"/);
  assert.match(map, /tiles\.on\("tileload"/);
  assert.match(map, /jam-leaflet--offline/);
  assert.match(map, /jam-map-note/);
  // تایمر حالت آفلاین باید در پاک‌سازی اثر کنار گذاشته شود
  assert.match(map, /clearTimeout\(degradeTimer\)/);
  const css = read("src/app/discovery.css");
  assert.match(css, /\.jam-leaflet--offline\s*\{[^}]*background-image/s);
  // پیام باید بیرون از بوم نقشه بماند تا روی برچسب نشانگرها نیفتد
  assert.match(css, /\.jam-map-note\s*\{[^}]*margin:/s);
});
