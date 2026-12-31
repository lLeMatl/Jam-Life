import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";

const read = (rel: string) =>
  readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

const chubHtml = read("public/games/chub-shekan.html");
const gameFrame = read("src/app/play/chub-shekan/game-frame.tsx");
const playPage = read("src/app/play/page.tsx");
const bridgeCss = read("src/app/play/bridge.css");
const launch = read("scripts/play/launch.mjs");
const audit = read("scripts/play/audit.mjs");
const pkg = JSON.parse(read("package.json")) as {
  scripts: Record<string, string>;
};

test("chub-shekan buttons never fall back to a Tahoma-only font stack", () => {
  // Regression: `.primary,.secondary{font:700 16px Tahoma,Arial}` rendered the
  // start/retry labels invisible on systems without Tahoma/Arabic glyphs.
  // The Chromium audit (scripts/play/audit.mjs) locks this at runtime too.
  assert.doesNotMatch(chubHtml, /font:\s*700\s+\d+px\s+Tahoma/);
  assert.doesNotMatch(chubHtml, /font-family:\s*Tahoma\s*[,;}]/);
  const vazirStacks = chubHtml.match(/Vazirmatn,Tahoma,Arial,sans-serif/g) ?? [];
  assert.ok(vazirStacks.length >= 6, `expected >=6 fixed stacks, got ${vazirStacks.length}`);
  assert.match(chubHtml, /id="startBtn"[^>]*>شروع بازی/);
});

test("chub-shekan artwork is WebP and actually shipped", () => {
  assert.match(chubHtml, /src="chub-shekan-art-2\.webp"/);
  assert.match(chubHtml, /src="chub-shekan-man\.webp"/);
  assert.doesNotMatch(chubHtml, /chub-shekan-(art-2|man)\.png/);
  for (const name of ["chub-shekan-art-2.webp", "chub-shekan-man.webp"]) {
    const url = new URL(`../public/games/${name}`, import.meta.url);
    assert.ok(existsSync(url), `${name} missing`);
    assert.ok(statSync(url).size > 10_000, `${name} suspiciously small`);
  }
  assert.ok(!existsSync(new URL("../public/games/chub-shekan-man.png", import.meta.url)));
});

test("chop game accepts storage init from the embedder origin when sandboxed", () => {
  // In a real browser the sandboxed game has an opaque origin ("null"), so a
  // strict `event.origin === location.origin` check rejects the parent's
  // init forever and returning players lose their saved best/scores.
  assert.match(chubHtml, /embedderOrigin/);
  assert.match(chubHtml, /new URL\(document\.referrer\)\.origin/);
  assert.doesNotMatch(
    chubHtml,
    /event\.origin !== location\.origin \|\| event\.data\?\.type !== 'jam-chop-storage-init'/,
  );
});

test("chop storage handshake is re-sent so a lost ready message cannot lock the game", () => {
  assert.match(gameFrame, /jam-chop-storage-ready/);
  assert.match(gameFrame, /jam-chop-storage-init/);
  assert.match(gameFrame, /sendInitRef/);
  // retries after mount cover the iframe posting ready before hydration
  assert.match(gameFrame, /\[400,\s*1200,\s*2500\]/);
  assert.match(gameFrame, /sandbox="allow-scripts"/);
});

test("chop frame hands keyboard focus to the game and offers fullscreen", () => {
  assert.match(gameFrame, /frame\.current\?\.focus\(\)/);
  assert.match(gameFrame, /pointerdown/);
  assert.match(gameFrame, /requestFullscreen/);
  assert.match(gameFrame, /تمام‌صفحه/);
});

test("play loader can never trap the page and assets preload from the manifest", () => {
  assert.match(bridgeCss, /\.local-play \.jp-loader\{[^}]*pointer-events:none/);
  assert.match(playPage, /preloadAssets/);
  assert.match(playPage, /cityPlayManifest\.shell/);
  // onLoad lost-race: already-complete frame is detected at mount
  assert.match(playPage, /readyState === "complete"/);
  assert.match(playPage, /event\.key === "f"/);
});

test("chop frame supports F fullscreen and contains overscroll", () => {
  assert.match(gameFrame, /event\.key !== "f"/);
  assert.match(gameFrame, /requestFullscreen/);
  const chopCss = read("src/app/play/chub-shekan/style.css");
  assert.match(chopCss, /overscroll-behavior-y:contain/);
  // mobile frame must end above the fixed bottom nav or the چپ/راست
  // controls sit underneath it (found by touch probe hitting the nav)
  assert.match(chopCss, /calc\(100dvh - 390px\)/);
});

test("cityplay iframe is sandboxed without top-navigation or popups", () => {
  const sandboxAttr = playPage.match(/sandbox="([^"]+)"/)?.[1] ?? "";
  assert.equal(sandboxAttr, "allow-scripts allow-same-origin allow-forms");
  assert.doesNotMatch(sandboxAttr, /allow-top-navigation|allow-popups|allow-downloads/);
  assert.match(playPage, /referrerPolicy="strict-origin-when-cross-origin"/);
  assert.match(playPage, /jp-loader/);
  assert.match(bridgeCss, /\.local-play \.jp-fs\{[^}]*width:48px;height:48px/);
});

test("chromium launcher resolves browsers without extra downloads", () => {
  assert.match(launch, /export async function launchPlayBrowser/);
  assert.match(launch, /@sparticuz\/chromium/);
  // must be set before importing the package (AL2023 detection at import time)
  assert.match(launch, /AWS_LAMBDA_JS_RUNTIME/);
  assert.match(launch, /launchViaSparticuz/);
  assert.match(launch, /JAM_CHROMIUM_PATH/);
});

test("chromium audit gates gameplay, FPS and the storage bridge", () => {
  assert.match(audit, /scenarioPlay/);
  assert.match(audit, /scenarioChub/);
  assert.match(audit, /chub-start-button-enabled/);
  assert.match(audit, /chub-storage-bridge/);
  assert.match(audit, /chub-wallet-coins/);
  assert.match(audit, /battle-screen/);
  assert.match(audit, /battle-card-selected/);
  assert.match(audit, /\.b-card\.sel/);
  assert.match(audit, /scenarioClassic/);
  assert.match(audit, /classic-gate/);
  assert.match(audit, /classic-guest-return/);
  assert.match(audit, /FPS_FAIL/);
  assert.match(audit, /fpsWarnings/);
  assert.match(audit, /scenarioCityTabs/);
  assert.match(audit, /city-chop-opened/);
  assert.match(audit, /siege-deployed/);
  assert.match(audit, /fullscreen-button/);
  assert.match(audit, /chub-mobile-played/);
  assert.match(audit, /durationMs/);
  assert.match(pkg.scripts["play:audit"], /scripts\/play\/audit\.mjs/);
  assert.match(pkg.scripts["test:play"], /--quick/);
});
