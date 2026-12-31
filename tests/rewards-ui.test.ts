import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("../src/app/operations.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/app/commerce.css", import.meta.url), "utf8");
const mainPage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");

test("rewards hub is wallet-only: no memory game, games live in Jam-Play", () => {
  // The daily memory challenge was removed from this page by request — the
  // only game entry here is the Jam-Play link in the hero.
  assert.doesNotMatch(component, /rewards-challenge/);
  assert.doesNotMatch(component, /createPracticeGame|revealPracticeCard|MemoryGameState/);
  assert.doesNotMatch(component, /call\("game"/);
  assert.doesNotMatch(component, /چالش روزانه|حافظه‌ات را به چالش بکش/);
  assert.match(component, /href=\{withBase\("\/play"\)\}/);
  assert.match(component, /بازی‌های بیشتر در جم‌پلی/);
  // Wallet behavior is retained.
  assert.match(component, /d\.balance/);
  assert.match(component, /d\.unlocks\.map/);
  assert.match(component, /d\.ledger\.map/);
  assert.match(component, /className="rewards-wallet"/);
  // Conversion shows the user's own balance value, not the bare exchange
  // unit — with a zero balance the old copy read "۱,۰۰۰ سکه ≈ ۱,۰۰۰ تومان",
  // which looked like a balance the user never had.
  assert.match(component, /ارزش احتمالی سکه‌های تو/);
  assert.match(component, /d\.balance \/ rules\.unit/);
  // Zero-balance state: explicit rate + a first-coins hint instead of a
  // bare "۰ سکه ≈ ۰ تومان" shown three times on the page.
  assert.match(component, /نرخ تبدیل سکه/);
  assert.match(component, /d\.balance === 0/);
  assert.match(component, /className="rewards-empty-hint"/);
  // How-to is three numbered steps, not a wall of text.
  assert.match(component, /<ol className="rewards-steps">/);
  assert.doesNotMatch(component, /سفارش کامل و تأییدشدهٔ بدون تخفیف از/);
  // Jam-Play CTA carries a gamepad icon; ledger discloses with a chevron.
  assert.match(component, /<Gamepad2/);
  assert.match(component, /rewards-ledger-chev/);
  // Forward-framed progress toward the next unlock (closest shop).
  assert.match(component, /unlockProgress\(d\.orders, d\.unlocks, rules\.minimum\)/);
  assert.match(component, /className="rewards-next"/);
  assert.match(component, /role="progressbar"/);
  assert.match(component, /تا فرصت خرید بعدی/);
  assert.match(css, /\.rewards-next-bar > span/);
});

test("wallet and hero keep accessible controls and responsive cards", () => {
  assert.match(component, /className="rewards-ledger"/);
  assert.match(component, / موجودی کیف پول/);
  assert.match(css, /\.commerce-view \.rewards-hero\s*\{/);
  assert.match(css, /\.commerce-view \.rewards-wallet\s*\{\s*display:\s*block;/);
  assert.match(css, /\.commerce-view \.rewards-layout\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(css, /\.commerce-view \.rewards-ledger summary:focus-visible/);
  assert.match(css, /\.commerce-view \.rewards-more-games:focus-visible/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /\.rewards-steps li > span/);
  assert.match(css, /\.rewards-ledger\[open\] \.rewards-ledger-chev/);
  assert.doesNotMatch(css, /\.rewards-howto p/);
  // Dead challenge styles must not come back.
  assert.doesNotMatch(css, /\.rewards-board|\.rewards-game-start|\.rewards-challenge/);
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
