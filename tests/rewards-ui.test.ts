import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("../src/app/operations.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/commerce.css", import.meta.url), "utf8");
const mainPage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");

test("rewards hub retains memory-game, coin reward and wallet behavior", () => {
  assert.match(component, /call\("game", \{ index \}\)/);
  assert.match(component, /next\.found\.length === 12/);
  assert.match(component, /rules\.game/);
  assert.match(component, /d\.balance/);
  assert.match(component, /d\.unlocks\.map/);
  assert.match(component, /d\.ledger\.map/);
  assert.match(component, /شروع تمرین/);
  assert.match(component, /ورود برای دریافت پاداش/);
  assert.match(component, /createPracticeGame\(\)/);
  assert.match(component, /revealPracticeCard\(current, index\)/);
  // Conversion shows the user's own balance value, not the bare exchange
  // unit — with a zero balance the old copy read "۱,۰۰۰ سکه ≈ ۱,۰۰۰ تومان",
  // which looked like a balance the user never had.
  assert.match(component, /ارزش احتمالی سکه‌های تو/);
  assert.match(component, /d\.balance \/ rules\.unit/);
});

test("memory game and wallet provide progress, accessible controls and responsive cards", () => {
  assert.match(component, /role="progressbar"/);
  assert.match(component, /aria-pressed=\{faceUp \|\| solved\}/);
  assert.match(component, /className=\{`rewards-complete\$\{game\.practice \? " is-practice" : ""\}`\} role="status"/);
  assert.match(component, /className="rewards-ledger"/);
  assert.match(component, /href=\{withBase\("\/play"\)\}/);
  assert.match(css, /\.commerce-view \.rewards-hero\s*\{/);
  assert.match(css, /\.commerce-view \.rewards-wallet\s*\{\s*display:\s*block;/);
  assert.match(css, /\.commerce-view \.rewards-board button:focus-visible/);
  assert.match(css, /@media \(max-width: 600px\)[\s\S]*?\.commerce-view \.rewards-board/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

test("mobile bottom-nav styles are scoped to their class, never bare aside elements", () => {
  // Regression: `.commerce-view aside { position: fixed; … }` (written for the
  // bottom nav) also matched <aside class="rewards-wallet">, pinning the coin
  // wallet fixed over the whole rewards page on mobile — it covered the hero
  // balance card, the memory game and the ecosystem cards, with no way to
  // dismiss it. The nav now carries .commerce-bottom-nav and every rule that
  // targeted it is scoped to that class.
  assert.match(mainPage, /<aside className="commerce-bottom-nav">/);
  assert.match(css, /\.commerce-view \.commerce-bottom-nav\s*\{\s*display:\s*none;/);
  assert.match(css, /\.commerce-view \.commerce-bottom-nav\s*\{[^}]*position:\s*fixed;/);
  assert.match(css, /\.commerce-view \.commerce-bottom-nav button\s*\{/);
  assert.doesNotMatch(css, /\.commerce-view aside\s*\{/);
  assert.doesNotMatch(css, /\.commerce-view aside button\s*\{/);
});
