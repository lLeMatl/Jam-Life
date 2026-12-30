import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/commerce.css", import.meta.url), "utf8");

test("ecosystem section links all retained Jam-Life feature destinations", () => {
  // Links go through withBase so a sub-path deployment (GitHub Pages) still resolves them.
  for (const href of ["/play", "/club", "/studio", "/subscriptions", "/business"])
    assert.match(page, new RegExp(`className="ecosystem-card" href=\\{withBase\\("${href}"\\)\\}`));
  assert.match(page, /بیشتر در دنیای جم‌لایف/);
});

test("ecosystem cards adapt from a desktop row to tablet and phone layouts", () => {
  assert.match(css, /\.commerce-view \.ecosystem-grid\s*\{[^}]*repeat\(5, minmax\(0, 1fr\)\)/s);
  assert.match(css, /@media \(max-width: 1100px\)[\s\S]*?\.commerce-view \.ecosystem-grid[\s\S]*?repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.commerce-view \.ecosystem-grid[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 480px\)[\s\S]*?\.commerce-view \.ecosystem-grid[\s\S]*?grid-template-columns: 1fr/);
  assert.match(css, /\.commerce-view \.ecosystem-card:focus-visible/);
});
