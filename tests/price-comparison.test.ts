import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/commerce.css", import.meta.url), "utf8");

test("price comparison clearly identifies the cheapest matching offer and seller actions", () => {
  assert.match(page, /const lowest = list\[0\]\?\.price/);
  assert.match(page, /const spread = \(highest \?\? 0\) - \(lowest \?\? 0\)/);
  assert.match(page, /price-compare-summary/);
  assert.match(page, /price-compare-image/);
  assert.match(page, /x\.price === lowest/);
  assert.match(page, /ارزان‌ترین قیمت/);
  assert.match(page, /تومان بیشتر/);
  assert.match(page, /price-compare-address/);
  assert.match(page, /control\(x, true\)/);
  assert.match(page, /aria-labelledby=\{`price-compare-title-/);
  assert.match(page, /مرتب‌سازی کالاهای قابل مقایسه/);
  assert.match(page, /اختلاف قیمت بیشتر/);
  assert.match(page, /پاک کردن جستجو و فیلترها/);
});

test("price comparison has responsive, keyboard-visible purchase UI", () => {
  assert.match(css, /\.commerce-view \.price-compare-row\s*\{/);
  assert.match(css, /\.commerce-view \.price-compare-row\.is-lowest/);
  assert.match(css, /\.commerce-view \.price-compare-stat-best/);
  assert.match(css, /\.commerce-view \.price-compare-list-head/);
  assert.match(css, /\.commerce-view \.compare-page-overview/);
  assert.match(css, /\.commerce-view \.compare-page-empty/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.commerce-view \.compare-page-overview/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.commerce-view \.price-compare-summary/);
  assert.match(css, /@media \(max-width: 760px\)[\s\S]*?\.commerce-view \.price-compare-row/);
  assert.match(css, /@media \(max-width: 480px\)[\s\S]*?\.commerce-view \.price-compare-row/);
  assert.match(css, /\.commerce-view button, \.commerce-view a, \.commerce-view summary, \.commerce-view select/);
});
