import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/commerce.css", import.meta.url), "utf8");

test("category discovery keeps every catalog category and gives all-products a separate action", () => {
  assert.match(page, /{cats\.map\(\(category, index\)/);
  assert.match(page, /className="category-card"/);
  assert.match(page, /index === 9 \? \([\s\S]*?<LayoutGrid size=\{24\}/);
  // The base-path helper keeps category art resolvable on both root and sub-path deployments.
  assert.match(page, /src=\{withBase\(`\/cat\$\{index\}\.webp`\)\}/);
  assert.match(page, /className="category-all-link"/);
  assert.match(page, /همهٔ کالاها/);
  assert.match(page, /F\(\{ \.\.\.defaults, cat: index \}\)/);
  assert.match(page, /در حال گسترش/);
});

test("category cards have clear responsive layouts and keyboard focus", () => {
  assert.match(page, /aria-labelledby="category-section-title"/);
  assert.match(css, /\.commerce-view \.category-section\s*\{/);
  assert.match(css, /\.commerce-view \.categories \.category-card:focus-visible/);
  assert.match(css, /@media \(max-width: 820px\)[\s\S]*?\.commerce-view \.categories/);
  assert.match(css, /@media \(max-width: 560px\)[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
