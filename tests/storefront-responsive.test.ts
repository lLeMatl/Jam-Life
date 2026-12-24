import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/commerce.css", import.meta.url), "utf8");

test("storefront navigation never compresses its labels into each other", () => {
  assert.match(css, /\.commerce-view header nav\s*\{[^}]*flex-wrap:\s*nowrap/s);
  assert.match(css, /\.commerce-view header nav\s*\{[^}]*overflow-x:\s*auto/s);
  assert.match(css, /\.commerce-view header nav > button\s*\{[^}]*flex:\s*0 0 auto/s);
  assert.match(css, /\.commerce-view header nav > button\s*\{[^}]*min-width:\s*max-content/s);
});

test("tablet and phone layouts keep the menu rail scrollable and finger-friendly", () => {
  assert.match(css, /@media\s*\(max-width:\s*900px\)[\s\S]*?\.commerce-view header nav\s*\{/);
  assert.match(css, /@media\s*\(max-width:\s*700px\)[\s\S]*?\.commerce-view header nav\s*\{/);
  assert.match(css, /overscroll-behavior-x:\s*contain/);
  assert.match(css, /scrollbar-color:/);
});
