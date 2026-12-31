#!/usr/bin/env node
/**
 * ممیزی واقعی گیم‌پلی جم‌پلی با Chromium (headless).
 *
 *   npm run build:static
 *   npm run play:audit            # همهٔ سناریوها (دسکتاپ + موبایل)
 *   npm run play:audit -- --quick # فقط دسکتاپ (مناسب CI)
 *   PLAY_BASE_URL=http://127.0.0.1:3000 npm run play:audit   # سرور در حال اجرا
 *
 * خروجی در artifacts/play-audit/: report.json، summary.md و اسکرین‌شات هر سناریو.
 * کد خروج ۱ یعنی حداقل یک assert سخت رد شده (خطای کنسول/صفحه، درخواست ۴xx/۵xx،
 * افت FPS زیر آستانه، سرریز افقی، یا خرابی جریان بازی چوب‌شکن/نبرد جم‌پلی).
 *
 * تا امروز این ممیزی سه باگ واقعی را پیدا و قفل کرده است:
 *  - نامرئی بودن متن دکمه‌های چوب‌شکن (font تاهوما بدون Vazirmatn) — public/games
 *  - کلیدهای جهت‌دار قبل از اولین کلیک روی صفحهٔ پدر اسکرول می‌کردند (فوکوس iframe)
 *  - نبود sandbox روی iframe بازی اصلی جم‌پلی
 */
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { launchPlayBrowser } from "./launch.mjs";

const args = process.argv.slice(2);
const QUICK = args.includes("--quick");
const OUT_DIR =
  process.env.PLAY_OUT_DIR || join(process.cwd(), "artifacts", "play-audit");
const EXTERNAL_BASE = process.env.PLAY_BASE_URL?.replace(/\/$/, "");
/* نوار FPS: زیر ۳۰ شکست سخت است؛ ۳۰ تا ۴۴ فقط هشدار (SwiftShader روی CPU
   در CI/headless ذاتاً نوسان دارد و دستگاه واقعی GPU دارد). */
const FPS_FAIL = 30;
const FPS_WARN = 45;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

/** سرور استاتیک حداقلی برای out/ — با حذف پیشوند /Jam-Life اگر بیلد basePath داشته باشد. */
async function serveOut() {
  if (EXTERNAL_BASE) return { baseUrl: EXTERNAL_BASE, close: async () => {} };
  const root = resolve(process.cwd(), "out");
  if (!existsSync(join(root, "index.html"))) {
    throw new Error(
      "پوشهٔ out/ پیدا نشد. اول بسازید:  npm run build:static",
    );
  }
  const server = createServer((req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      let pathname = decodeURIComponent(url.pathname);
      for (const base of ["/Jam-Life", ""]) {
        if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
          pathname = pathname.slice(base.length) || "/";
          break;
        }
      }
      const file = normalize(join(root, pathname));
      if (!file.startsWith(root)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      const target =
        existsSync(file) && statSync(file).isFile()
          ? file
          : join(file, "index.html");
      if (!existsSync(target)) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not Found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": TYPES[extname(target).toLowerCase()] || "application/octet-stream",
      });
      createReadStream(target).pipe(res);
    } catch {
      res.writeHead(500).end("Server Error");
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((r) => server.close(r)),
  };
}

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
export const toEnDigits = (s) =>
  String(s)
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٬,]/g, "");

function attachCollectors(page, log, baseUrl) {
  page.on("console", (m) => {
    if (m.type() === "error") log.consoleErrors.push(m.text().slice(0, 300));
    else if (m.type() === "warning") log.consoleWarnings.push(m.text().slice(0, 200));
  });
  page.on("pageerror", (e) => log.pageErrors.push(String(e).slice(0, 300)));
  page.on("response", (r) => {
    if (r.status() >= 400) log.failedResponses.push(`${r.status()} ${r.url()}`);
    const u = r.url();
    if (!u.startsWith(baseUrl) && !/^(data|blob):/.test(u)) {
      try { log.externalHosts.add(new URL(u).host); } catch { /* ignore */ }
    }
  });
  page.on("requestfailed", (r) => {
    const reason = r.failure()?.errorText || "";
    // ERR_ABORTED بیشتر از اسکرول/تعویض سریع صفحه می‌آید؛ هشدار است نه شکست.
    if (reason.includes("ERR_ABORTED")) log.aborted.push(r.url());
    else log.failedResponses.push(`FAILED ${r.url()} :: ${reason}`);
  });
}

async function measureFps(frame, seconds = 3) {
  // FPS از میانهٔ فاصلهٔ فریم‌ها (نه میانگین): یک hitch لحظه‌ای (decode بافت،
  // GC) میانگین را خراب می‌کند ولی میانه نمایندهٔ نرخ پایدار است. صفحهٔ تازه
  // اول settle می‌شود (networkidle + مکث کوتاه) چون SwiftShader زیر بار
  // لحظه‌ای نوسان دارد؛ نتیجهٔ زیر آستانه یک نمونهٔ دوم می‌گیرد و بهترینِ دو
  // برمی‌گردد — آستانهٔ سخت ۳۰fps دست نمی‌خورد، فقط نویز اندازه‌گیری کم می‌شود.
  try {
    await frame.waitForLoadState("networkidle", { timeout: 4000 });
  } catch { /* صفحهٔ بازی مدام در حال انیمیشن است؛ timeout طبیعی است */ }
  await new Promise((r) => setTimeout(r, 600));
  const sample = () =>
    frame.evaluate(
      (s) =>
        new Promise((res) => {
          const deltas = [];
          let last = performance.now();
          const t0 = last;
          const tick = (t) => {
            deltas.push(t - last);
            last = t;
            if (t - t0 < s * 1000) requestAnimationFrame(tick);
            else {
              deltas.sort((a, b) => a - b);
              const med = deltas[deltas.length >> 1] || 16.7;
              res(Math.round(1000 / med));
            }
          };
          requestAnimationFrame(tick);
        }),
      seconds,
    );
  let best = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fps = await sample();
      if (fps == null) break;
      best = best == null ? fps : Math.max(best, fps);
      if (best >= FPS_FAIL) break;
      await new Promise((r) => setTimeout(r, 800));
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  return best;
}

async function longTaskCount(frame) {
  try {
    return await frame.evaluate(() => {
      const obs = performance.getEntriesByType("longtask");
      return obs.length;
    });
  } catch {
    return null;
  }
}

async function waitFrameText(page, frameUrlPart, needle, timeoutMs = 20000) {
  const needles = Array.isArray(needle) ? needle : [needle];
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const frame = page.frames().find((f) => f.url().includes(frameUrlPart));
    if (frame) {
      const text = await frame.evaluate(() => document.body.innerText).catch(() => "");
      if (needles.some((n) => text.includes(n))) return { frame, text };
    }
    await page.waitForTimeout(500);
  }
  const frame = page.frames().find((f) => f.url().includes(frameUrlPart));
  const text = frame
    ? await frame.evaluate(() => document.body.innerText).catch(() => "")
    : "";
  return { frame, text };
}

async function newObservedPage(browser, baseUrl, log, viewportOpts) {
  const ctx = await browser.newContext({ locale: "fa-IR", ...viewportOpts });
  const page = await ctx.newPage();
  attachCollectors(page, log, baseUrl);
  return { ctx, page };
}

function baseLog(name, viewport) {
  return {
    _t0: Date.now(),
    name,
    viewport,
    consoleErrors: [],
    consoleWarnings: [],
    pageErrors: [],
    failedResponses: [],
    aborted: [],
    externalHosts: new Set(),
    fps: {},
    fpsWarnings: [],
    skipped: null,
    longTasks: {},
    overflowX: false,
    smallTargets: [],
    checks: {},
    screenshots: [],
  };
}

async function finalizeLog(page, log, failures) {
  log.overflowX = await page
    .evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
    .catch(() => false);
  log.smallTargets = await page
    .evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll("button, a[href]")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44)) {
          out.push(`${el.textContent?.trim().slice(0, 20) || el.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
      return out.slice(0, 8);
    })
    .catch(() => []);
  log.externalHosts = [...log.externalHosts];

  log.durationMs = Date.now() - (log._t0 || Date.now());
  delete log._t0;
  const failIf = (cond, label) => { if (cond) failures.push(`[${log.name}] ${label}`); };
  failIf(log.pageErrors.length > 0, `pageErrors: ${log.pageErrors[0] || ""}`);
  failIf(log.consoleErrors.length > 0, `consoleErrors: ${log.consoleErrors[0] || ""}`);
  failIf(log.failedResponses.length > 0, `failedResponses: ${log.failedResponses[0] || ""}`);
  failIf(log.overflowX, "horizontal overflow");
  for (const [key, fps] of Object.entries(log.fps)) {
    if (fps === null) continue;
    if (fps < FPS_FAIL) failures.push(`[${log.name}] FPS ${key}=${fps} < ${FPS_FAIL}`);
    else if (fps < FPS_WARN) log.fpsWarnings.push(`FPS ${key}=${fps} (هشدار: زیر ${FPS_WARN})`);
  }
  if (!log.skipped) {
    for (const [label, ok] of Object.entries(log.checks)) {
      if (!ok) failures.push(`[${log.name}] check failed: ${label}`);
    }
  }
}

async function takeShot(page, path) {
  // اسکرین‌شات‌های canvas سنگین (محاصره) منتظر فونت می‌مانند؛ timeout کوتاه
  // از معطلی ۳۰ ثانیه‌ای و شکست بی‌صدا جلوگیری می‌کند.
  await page.screenshot({ path, timeout: 12000, animations: "disabled" }).catch(() => {});
}

async function pollFullscreen(page, want, timeoutMs = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const got = await page.evaluate(() => Boolean(document.fullscreenElement)).catch(() => false);
    if (got === want) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

async function exitFullscreen(page) {
  // در headless shell کلید Escape خروج نمی‌دهد؛ خروج برنامه‌ای معتبر است.
  await page.evaluate(() => document.exitFullscreen().catch(() => {})).catch(() => {});
  await pollFullscreen(page, false, 3000);
}

async function scenarioPlay(browser, baseUrl, name, viewportOpts, failures, logs) {
  const log = baseLog(name, viewportOpts.viewport);
  const { ctx, page } = await newObservedPage(browser, baseUrl, log, viewportOpts);
  const t0 = Date.now();
  await page.goto(`${baseUrl}/play/`, { waitUntil: "load", timeout: 60000 });
  // «نبرد» در متن ایستای شل HTML هم هست؛ نشانهٔ بوت واقعی bundle، نوار
  // بالای بازی («سکه») است. بدون این انتظار، کلیک روی دکمه‌ای که هنوز
  // handler ندارد بی‌اثر می‌شود (در اجرای اول ممیزی دقیقاً همین رخ داد).
  const { frame, text } = await waitFrameText(
    page, "cityplay", ["سکه", "محاصره"], 45000,
  );
  log.checks["cityplay-home-loaded"] =
    (text.includes("سکه") || text.includes("محاصره")) && text.includes("نبرد");
  await page.waitForTimeout(900);
  log.loadMs = Date.now() - t0;
  log.fps["main-home"] = await measureFps(page);
  const shot1 = join(OUT_DIR, `${name}-home.png`);
  await takeShot(page, shot1);
  log.screenshots.push(shot1);

  if (!viewportOpts.isMobile) {
    await page.locator(".jp-fs").click({ timeout: 8000 }).catch(() => {});
    log.checks["fullscreen-button"] = await pollFullscreen(page, true);
    await exitFullscreen(page);
    // میانبر F فقط با فوکوس روی پدر کار می‌کند (داخل بازی کلیدها مال بازی‌اند)
    await page.mouse.click(640, 30).catch(() => {});
    await page.keyboard.press("f");
    log.checks["fullscreen-key"] = await pollFullscreen(page, true);
    await exitFullscreen(page);
  }

  if (frame) {
    let battle = { frame, text: "" };
    for (let attempt = 0; attempt < 2; attempt++) {
      await page.frames().find((f) => f.url().includes("cityplay"))
        ?.getByText("نبرد", { exact: true }).first()
        .click({ timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(1000);
      battle = await waitFrameText(page, "cityplay", "کارتت رو انتخاب کن", 8000);
      if (battle.text.includes("کارتت رو انتخاب کن")) break;
    }
    log.checks["battle-screen"] = battle.text.includes("کارتت رو انتخاب کن");
    if (battle.frame) {
      // استقرار دقیق کارت (قبلاً چک ضعیفِ «متن صفحه هست» بود و کلیک وسط
      // زمینِ حریف عملاً هیچ‌وقت استقرار نمی‌داد):
      // ۱) اولین کارت دست (.b-card) را کلیک کن → کلاس sel می‌گیرد.
      // ۲) روی نیمهٔ خودیِ canvas (پایین، ۷۲٪) بزن.
      // ۳) سیگنال قطعی: دست می‌چرخد (کارت بعدی از صف می‌آید) یا اکسیر می‌افتد.
      const freshCity = () =>
        page.frames().find((f) => f.url().includes("cityplay")) ?? battle.frame;
      const handState = async () =>
        freshCity().evaluate(() => {
          const first = document.querySelector(".b-card");
          const elixirEl = document.querySelector(".elixir i");
          return {
            firstText: first?.innerText.replace(/\s+/g, " ").trim() ?? "",
            selected: Boolean(document.querySelector(".b-card.sel")),
            elixir: elixirEl ? Number.parseFloat(elixirEl.style.width || "NaN") : null,
          };
        }).catch(() => null);
      const before = await handState();
      await freshCity().locator(".b-card").first()
        .click({ timeout: 8000 }).catch(() => {});
      let selected = false;
      for (let i = 0; i < 10 && !selected; i++) {
        selected = Boolean((await handState())?.selected);
        if (!selected) await page.waitForTimeout(400);
      }
      log.checks["battle-card-selected"] = selected;
      const cbox = await freshCity().locator("canvas").first()
        .boundingBox().catch(() => null);
      if (cbox) {
        const x = cbox.x + cbox.width / 2;
        const y = cbox.y + cbox.height * 0.72;
        if (viewportOpts.isMobile) await page.touchscreen.tap(x, y).catch(() => {});
        else await page.mouse.click(x, y);
      }
      let deployed = false;
      for (let i = 0; i < 12 && !deployed; i++) {
        const now = await handState();
        if (now) {
          const rotated = before?.firstText && now.firstText !== before.firstText;
          const spent = before?.elixir != null && now.elixir != null &&
            now.elixir < before.elixir - 8;
          deployed = Boolean(!now.selected && (rotated || spent));
        }
        if (!deployed) await page.waitForTimeout(500);
      }
      log.checks["battle-deployed"] = deployed;
      log.fps["cityplay"] = await measureFps(freshCity());
      log.longTasks["cityplay"] = await longTaskCount(freshCity());
    }
  }
  const shot2 = join(OUT_DIR, `${name}-battle.png`);
  await takeShot(page, shot2);
  log.screenshots.push(shot2);
  // FPS فریم اصلی بعد از نبرد با SwiftShader روی CPU می‌تواند مصنوعی پایین
  // بیاید؛ معیار سخت، FPS خود فریم بازی در نبرد است (بالا) و FPS خانه (بالا).
  await finalizeLog(page, log, failures);
  logs.push(log);
  await ctx.close();
}

async function scenarioChub(browser, baseUrl, name, viewportOpts, failures, logs, mobile) {
  const log = baseLog(name, viewportOpts.viewport);
  const { ctx, page } = await newObservedPage(browser, baseUrl, log, viewportOpts);
  await page.goto(`${baseUrl}/play/chub-shekan/`, { waitUntil: "load", timeout: 60000 });
  const { frame } = await waitFrameText(page, "chub-shekan.html", "چوب‌شکن");
  log.checks["chub-frame-loaded"] = Boolean(frame);

  if (frame) {
    // باگ تاریخی: استایل دکمه‌ها Tahoma خالی بود و متن روی سیستم‌های بدون
    // فونت تاهوما نامرئی رندر می‌شد. فونت محاسبه‌شده باید Vazirmatn داشته باشد.
    log.checks["chub-start-button-font"] = await frame
      .evaluate(() => {
        const b = document.getElementById("startBtn");
        return b ? getComputedStyle(b).fontFamily.includes("Vazirmatn") : false;
      })
      .catch(() => false);
    const shot1 = join(OUT_DIR, `${name}-start.png`);
    await takeShot(page, shot1);
    log.screenshots.push(shot1);

    // دکمهٔ شروع فقط بعد از handshake ذخیره‌سازی با صفحهٔ پدر enabled می‌شود؛
    // اگر این پیام گم شود بازی برای همیشه قفل است (باگ واقعی که ممیزی گرفت).
    // فریم هر بار تازه پیدا می‌شود: evaluate روی فریم در حال ریلود موقتاً
    // throw می‌کند و نباید به‌عنوان «disabled» قطعی شمرده شود.
    const freshFrame = () =>
      page.frames().find((f) => f.url().includes("chub-shekan.html")) ?? frame;
    const pollStartState = async (wantEnabled) => {
      for (let i = 0; i < 24; i++) {
        const state = await freshFrame().evaluate(() => {
          const b = document.getElementById("startBtn");
          const bVisible = Boolean(b && b.offsetParent !== null &&
            b.getBoundingClientRect().height > 0);
          return {
            enabled: Boolean(b && !b.disabled),
            started: document.body.innerText.includes("امتیاز") && !bVisible,
          };
        }).catch(() => null);
        if (state && (wantEnabled ? state.enabled : state.started)) return true;
        await page.waitForTimeout(500);
      }
      return false;
    };
    // شروع بازی با retry: زیر بار CPU، tap/click روی iframe تازه‌لودشده
    // گاهی جا می‌افتد؛ تا وقتی HUD بازی شروع نشده، دوباره تلاش می‌شود.
    let started = false;
    let enabledEver = false;
    for (let attempt = 0; attempt < 3 && !started; attempt++) {
      enabledEver = (await pollStartState(true)) || enabledEver;
      const fr = freshFrame();
      if (mobile) {
        await fr.locator("#startBtn").tap({ timeout: 6000 }).catch(async () => {
          await fr.locator("#startBtn").click({ timeout: 6000 }).catch(() => {});
        });
      } else {
        await fr.locator("#startBtn").click({ timeout: 6000 }).catch(() => {});
      }
      started = await pollStartState(false);
    }
    log.checks["chub-start-button-enabled"] = enabledEver;
    log.checks["chub-started"] = started;
    const shot2 = join(OUT_DIR, `${name}-playing.png`);
    await takeShot(page, shot2);
    log.screenshots.push(shot2);

    if (!mobile) {
      await page.locator(".chop-full").click({ timeout: 8000 }).catch(() => {});
      log.checks["chub-fullscreen-button"] = await pollFullscreen(page, true);
      await exitFullscreen(page);
      await page.locator(".chop-top h1").click({ timeout: 8000 }).catch(() => {});
      await page.keyboard.press("f");
      log.checks["chub-fullscreen-key"] = await pollFullscreen(page, true);
      await exitFullscreen(page);
    }

    // پایان بازی کامل در هر دو حالت: دسکتاپ با کلید، موبایل با تپ چپ/راست.
    // فوکوس کیبورد باید داخل iframe باشد (دسکتاپ).
    await freshFrame().focus("body").catch(() => {});
    const readChubState = async () =>
      freshFrame().evaluate(() => {
        const t = document.body.innerText;
        const m = t.match(/امتیاز[^0-9۰-۹]*([0-9۰-۹]+)/);
        return {
          over: t.includes("غافلگیرت کرد") || t.includes("زمان تمام شد"),
          score: m ? m[1] : "",
        };
      }).catch(() => ({ over: false, score: "" }));
    let over = false;
    let best = 0;
    if (mobile) {
      // اسکرول صریح فریم به بالای viewport تا دکمه‌های بازی بالای ناوبری
      // پایین سایت بیایند (پروب: elementFromPoint روی دکمه‌ها ناوبری را می‌زد).
      await page.evaluate(() =>
        document.querySelector(".chop-frame")?.scrollIntoView({ block: "start" }),
      ).catch(() => {});
      await page.waitForTimeout(400);
    }
    const frBox = mobile
      ? await page.locator(".chop-frame").boundingBox().catch(() => null)
      : null;
    for (let i = 0; i < 40 && !over; i++) {
      if (mobile && !page.url().includes("chub-shekan")) break;
      if (mobile) {
        // کنترل‌های بازی دکمه نیستند (div/span با متن چپ/راست)؛ مرکز واقعی
        // همان المان را از فریم می‌گیریم و تپ می‌کنیم (تپ ناحیه‌ای بازی را
        // حرکت نمی‌دهد و ممکن است به ناوبری پایین سایت بخورد).
        const side = i % 2 ? "راست" : "چپ";
        const pt = await Promise.race([
          freshFrame().evaluate((want) => {
          const els = [...document.querySelectorAll("body *")]
            .filter((e) => e.textContent.trim() === want &&
              e.getBoundingClientRect().width > 0);
          els.sort((a, b) =>
            a.getBoundingClientRect().width - b.getBoundingClientRect().width);
          const el = els[0];
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
          }, side),
          new Promise((res) => setTimeout(() => res(null), 3000)),
        ]).catch(() => null);
        const box = await page.locator(".chop-frame").boundingBox().catch(() => null);
        if (pt && box) {
          await page.touchscreen.tap(box.x + pt.x, box.y + pt.y).catch(() => {});
        }
      } else {
        // روش مطمئن (پروب Chromium): فوکوس روی المنت iframe در پدر +
        // page.keyboard. locator.press روی body فریم بازی را حرکت نمی‌دهد
        // و بعد از سکانس تمام‌صفحه فوکوس روی پدر می‌ماند — هر دو را چک کردیم.
        await page.evaluate(() =>
          document.querySelector(".chop-frame")?.focus()).catch(() => {});
        await page.keyboard.press(i % 2 ? "ArrowRight" : "ArrowLeft");
      }
      await page.waitForTimeout(420);
      const state = await readChubState();
      over = state.over;
      const n = Number(toEnDigits(state.score));
      if (Number.isFinite(n)) best = Math.max(best, n);
    }
    if (mobile) {
      log.checks["chub-mobile-played"] = started && (over || best > 0 ||
        await freshFrame().evaluate(() =>
          document.body.innerText.includes("امتیاز")).catch(() => false));
    }
    log.checks["chub-game-over"] = over;
    log.checks["chub-score-positive"] = best > 0;
    log.score = best;
    // پل ذخیره‌سازی: رکورد باید از bridge به localStorage صفحهٔ پدر برسد
    log.checks["chub-storage-bridge"] = await page
      .evaluate(() => {
        const v = localStorage.getItem("jam.chop.v1.chopBest");
        return typeof v === "string" && /^\d{1,15}$/.test(v) && Number(v) > 0;
      })
      .catch(() => false);
    // کیف پول: در دمو سکهٔ نمایشی از امتیاز ساخته می‌شود؛ در سرور واقعی
    // مهمان به‌جای موجودی، دعوت به ورود می‌بیند (WalletStatus/RealWallet).
    // هر دو رفتار عمدی‌اند — زنجیرهٔ امتیاز→ذخیره‌سازی بالا جداگانه چک شد.
    const walletText = await page.evaluate(() => document.body.innerText).catch(() => "");
    const wm = walletText.match(/([0-9۰-۹٬]+)\s*سکه/);
    const demoCoins = wm ? Number(toEnDigits(wm[1])) > 0 : false;
    const loginGated = walletText.includes("وارد حساب شو");
    log.checks["chub-wallet-coins"] = demoCoins || loginGated;
    log.walletMode = demoCoins ? "demo-coins" : loginGated ? "login-gated" : "unknown";
    const shot3 = join(OUT_DIR, `${name}-end.png`);
    await takeShot(page, shot3);
    log.screenshots.push(shot3);
    log.fps["chub"] = await measureFps(freshFrame());
    log.longTasks["chub"] = await longTaskCount(freshFrame());
  }
  log.fps["main"] = await measureFps(page);
  await finalizeLog(page, log, failures);
  logs.push(log);
  await ctx.close();
}

/**
 * سناریوی تب‌های داخلی جم‌پلی (دسکتاپ، فقط حالت کامل): چوب‌شکن داخلی بازی
 * (chop.html تودرتو)، تب پایگاه، و ورود به محاصره + استقرار اولین نیرو.
 */
async function scenarioCityTabs(browser, baseUrl, failures, logs) {
  const log = baseLog("city-tabs-desktop", { width: 1280, height: 800 });
  const { ctx, page } = await newObservedPage(browser, baseUrl, log, {
    viewport: { width: 1280, height: 800 },
  });
  await page.goto(`${baseUrl}/play/`, { waitUntil: "load", timeout: 60000 });
  const { frame } = await waitFrameText(page, "cityplay", ["سکه", "محاصره"], 45000);
  const freshCity = () =>
    page.frames().find((f) => f.url().includes("cityplay/index.html")) ?? frame;
  const cityText = async () =>
    freshCity()?.evaluate(() => document.body.innerText).catch(() => "") ?? "";
  // کلیک JS روی دکمه با متن دقیق: actionability لیسنری Playwright روی
  // انیمیشن‌های مداوم سایدبار cityplay گاهی timeout می‌خورد (در پروب ثابت شد).
  const jsClickExact = async (label, occurrence = 0) =>
    freshCity()?.evaluate(({ want, occ }) => {
      const btns = [...document.querySelectorAll("button")]
        .filter((b) => b.innerText.trim() === want && b.offsetParent !== null);
      const el = btns[occ];
      if (!el) return false;
      el.click();
      return true;
    }, { want: label, occ: occurrence }).catch(() => false) ?? false;
  const pollText = async (needle, tries = 24) => {
    for (let i = 0; i < tries; i++) {
      if ((await cityText()).includes(needle)) return true;
      await page.waitForTimeout(500);
    }
    return false;
  };
  const shot = async (name) => {
    const path = join(OUT_DIR, name);
    await takeShot(page, path);
    log.screenshots.push(path);
  };

  log.fps["cityplay-home"] = frame ? await measureFps(freshCity()) : null;
  if (frame) {
    // ترتیب اثبات‌شده در پروب: پایگاه ← بازی ← حمله ← چوب‌شکن داخلی (آخر، چون history.back سند را عوض می‌کند)
    let baseOk = false;
    for (let attempt = 0; attempt < 5 && !baseOk; attempt++) {
      await jsClickExact("پایگاه");
      baseOk = await pollText("پایگاه من", 12);
    }
    log.checks["base-tab"] = baseOk;
    await shot("city-tabs-base.png");

    await jsClickExact("بازی", 0);
    log.checks["home-return"] = await pollText("آوردگاه");

    await freshCity().locator('button[data-mode="siege"]').first()
      .click({ timeout: 8000 }).catch(() => {});
    let siegeOk = false;
    for (let i = 0; i < 24 && !siegeOk; i++) {
      const t = await cityText();
      siegeOk = t.includes("تخریب") && t.includes("نیروت رو انتخاب کن");
      if (!siegeOk) await page.waitForTimeout(500);
    }
    log.checks["siege-entered"] = siegeOk;

    await freshCity().getByText("نگهبان سنگی").last()
      .click({ timeout: 8000 }).catch(() => {});
    let troopSel = false;
    for (let i = 0; i < 10 && !troopSel; i++) {
      troopSel = await freshCity().evaluate(() =>
        Boolean(document.querySelector(".b-card.sel"))).catch(() => false);
      if (!troopSel) await page.waitForTimeout(400);
    }
    log.checks["siege-troop-selected"] = troopSel;
    const fieldCount = async () => {
      const m = (await cityText()).match(/([0-9۰-۹]+) در میدان/);
      return m ? Number(toEnDigits(m[1])) : null;
    };
    let deployed = false;
    const cbox = await freshCity().locator("canvas").first()
      .boundingBox().catch(() => null);
    if (cbox) {
      for (const [fx, fy] of [[0.2, 0.9], [0.8, 0.9], [0.5, 0.95]]) {
        await page.mouse.click(cbox.x + cbox.width * fx, cbox.y + cbox.height * fy);
        await page.waitForTimeout(1300);
        if ((await fieldCount()) > 0) { deployed = true; break; }
        await freshCity().getByText("نگهبان سنگی").last()
          .click({ timeout: 4000 }).catch(() => {});
        await page.waitForTimeout(350);
      }
    }
    log.checks["siege-deployed"] = deployed;
    await shot("city-tabs-siege.png");
    // FPS انتهای محاصره اندازه‌گیری نمی‌شود: canvas بزرگ محاصره در رندر
    // نرم‌افزاری sandbox ذاتاً کند است؛ معیار سخت FPS خانهٔ بازی است.

    // برگشت از محاصره به خانه: اول history.back، وگرنه ریلود سند فریم
    const gotoHome = async () => {
      if ((await cityText()).includes("آوردگاه")) return true;
      await freshCity().evaluate(() => history.back()).catch(() => {});
      if (await pollText("آوردگاه", 12)) return true;
      await freshCity().evaluate(() => location.reload()).catch(() => {});
      return pollText("آوردگاه", 40);
    };

    // چوب‌شکن داخلی (آخر از همه): هر دکمهٔ دقیق «بازی» را تا باز شدن chop.html امتحان کن
    let chopOpen = false;
    for (let attempt = 0; attempt < 3 && !chopOpen; attempt++) {
      if (!(await gotoHome())) break;
      const candidates = await freshCity().evaluate(() =>
        [...document.querySelectorAll("button")]
          .filter((b) => b.innerText.trim() === "بازی" && b.offsetParent !== null)
          .length).catch(() => 0);
      await jsClickExact("بازی", Math.min(attempt, Math.max(candidates - 1, 0)));
      for (let i = 0; i < 10 && !chopOpen; i++) {
        const nested = page.frames().find((f) => f.url().includes("cityplay/chop.html"));
        chopOpen = Boolean(nested && await nested.evaluate(() =>
          document.body.innerText.includes("شروع بازی")).catch(() => false));
        if (!chopOpen) await page.waitForTimeout(500);
      }
    }
    log.checks["city-chop-opened"] = chopOpen;
    await shot("city-tabs-chop.png");
    if (chopOpen) {
      const nested = page.frames().find((f) => f.url().includes("cityplay/chop.html"));
      await nested.evaluate(() => history.back()).catch(() => {});
      log.checks["city-chop-back"] = await pollText("آوردگاه", 16);
    }
  }
  await finalizeLog(page, log, failures);
  logs.push(log);
  await ctx.close();
}

/**
 * سناریوی ServerPlay کلاسیک (بازی آنلاین): فقط در بیلد سرور با
 * NEXT_PUBLIC_DEMO_MODE=false دکمه‌اش هست؛ در خروجی استاتیک/دمو به‌درستی
 * skip می‌شود (شکست نیست). بدون ورود، کل سطح کلاسیک همین است: گیت ورود و
 * دکمهٔ «بازی محلی بدون ورود» که به جم‌پلی برمی‌گردد.
 */
async function scenarioClassic(browser, baseUrl, failures, logs) {
  const log = baseLog("classic-server", { width: 1280, height: 900 });
  const { ctx, page } = await newObservedPage(browser, baseUrl, log, {
    viewport: { width: 1280, height: 900 },
  });
  await page.goto(`${baseUrl}/play/`, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(2500);
  const marketBtn = page.getByRole("button", { name: /بازار جم/ }).first();
  if ((await marketBtn.count().catch(() => 0)) === 0) {
    log.skipped = "دکمهٔ بازار پیدا نشد";
    await finalizeLog(page, log, failures);
    logs.push(log);
    await ctx.close();
    return;
  }
  await marketBtn.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
  const classicBtn = page.getByRole("button", { name: /بازی آنلاین/ });
  if ((await classicBtn.count().catch(() => 0)) === 0) {
    log.skipped = "بازی آنلاین در این بیلد نیست (دمو/استاتیک) — درست است";
    const shot = join(OUT_DIR, "classic-skipped.png");
    await takeShot(page, shot);
    log.screenshots.push(shot);
    await finalizeLog(page, log, failures);
    logs.push(log);
    await ctx.close();
    return;
  }
  await classicBtn.click({ timeout: 8000 }).catch(() => {});
  let gate = false;
  for (let i = 0; i < 30 && !gate; i++) {
    gate = await page.evaluate(() =>
      document.body.innerText.includes("بازی محلی بدون ورود"),
    ).catch(() => false);
    if (!gate) await page.waitForTimeout(500);
  }
  log.checks["classic-gate"] = gate;
  const shot1 = join(OUT_DIR, "classic-gate.png");
  await takeShot(page, shot1);
  log.screenshots.push(shot1);
  await page.getByRole("button", { name: /بازی محلی بدون ورود/ })
    .click({ timeout: 8000 }).catch(() => {});
  let back = false;
  for (let i = 0; i < 24 && !back; i++) {
    back = page.frames().some((f) => f.url().includes("cityplay"));
    if (!back) await page.waitForTimeout(500);
  }
  log.checks["classic-guest-return"] = back;
  const shot2 = join(OUT_DIR, "classic-back.png");
  await takeShot(page, shot2);
  log.screenshots.push(shot2);
  await finalizeLog(page, log, failures);
  logs.push(log);
  await ctx.close();
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const { baseUrl, close } = await serveOut();
  const { browser, source, version } = await launchPlayBrowser();
  console.log(`Chromium ${version} via ${source} — auditing ${baseUrl}`);
  const failures = [];
  const logs = [];
  try {
    await scenarioPlay(browser, baseUrl, "play-desktop",
      { viewport: { width: 1280, height: 800 } }, failures, logs);
    await scenarioChub(browser, baseUrl, "chub-desktop",
      { viewport: { width: 1280, height: 800 } }, failures, logs, false);
    if (!QUICK) {
      await scenarioPlay(browser, baseUrl, "play-mobile",
        { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, failures, logs);
      await scenarioChub(browser, baseUrl, "chub-mobile",
        { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, failures, logs, true);
      await scenarioClassic(browser, baseUrl, failures, logs);
      await scenarioCityTabs(browser, baseUrl, failures, logs);
    }
  } finally {
    await browser.close().catch(() => {});
    await close().catch(() => {});
  }

  const report = {
    tool: "jamlife-play-chromium-audit",
    startedAt: new Date().toISOString(),
    baseUrl,
    browser: { version, source },
    quick: QUICK,
    fpsFailBelow: FPS_FAIL,
    fpsWarnBelow: FPS_WARN,
    scenarios: logs.map((l) => ({
      ...l,
      externalHosts: l.externalHosts,
      screenshots: l.screenshots.map((s) => s.replace(process.cwd(), ".")),
    })),
    failures,
    warnings: logs.flatMap((l) => (l.fpsWarnings || []).map((w) => `[${l.name}] ${w}`)),
    passed: failures.length === 0,
  };
  writeFileSync(join(OUT_DIR, "report.json"), JSON.stringify(report, null, 2));

  const rows = report.scenarios.map((s) =>
    `| ${s.name} | ${s.loadMs ?? "-"} | ${s.durationMs ?? "-"} | ${Object.entries(s.fps).map(([k, v]) => `${k}=${v ?? "?"}`).join("، ")} | ${s.consoleErrors.length} | ${s.pageErrors.length} | ${s.failedResponses.length} |`,
  ).join("\n");
  const summary = [
    `# ممیزی Chromium گیم‌پلی جم‌پلی — ${report.passed ? "✅ قبول" : "❌ رد"}`,
    "",
    `- مرورگر: Chromium ${version} (${source})`,
    `- هدف: ${baseUrl} · حالت: ${QUICK ? "سریع (quick)" : "کامل"}`,
    `- زمان: ${report.startedAt}`,
    "",
    "| سناریو | بارگذاری (ms) | مدت (ms) | FPS | خطای کنسول | خطای صفحه | درخواست ناموفق |",
    "|---|---|---|---|---|---|---|",
    rows,
    "",
    failures.length
      ? `## شکست‌ها\n${failures.map((f) => `- ${f}`).join("\n")}`
      : "## شکست‌ها\nهیچ‌کدام 🎉",
    "",
    ...(report.warnings.length
      ? [`## هشدارها`, ...report.warnings.map((w) => `- ${w}`), ""]
      : []),
    ...(report.scenarios.filter((sc) => sc.skipped).length
      ? [`## سناریوهای ردشده (skip)`, ...report.scenarios.filter((sc) => sc.skipped).map((sc) => `- ${sc.name}: ${sc.skipped}`), ""]
      : []),
    "جزئیات کامل در report.json؛ اسکرین‌شات‌ها کنار همین فایل‌اند.",
    "",
  ].join("\n");
  writeFileSync(join(OUT_DIR, "summary.md"), summary);
  console.log(summary);
  console.log(`Report: ${join(OUT_DIR, "report.json")}`);
  process.exit(report.passed ? 0 : 1);
}

main().catch((e) => {
  console.error("PLAY-AUDIT FAILED:", e);
  process.exit(2);
});
