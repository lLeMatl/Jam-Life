#!/usr/bin/env node
/**
 * لانچر مشترک Chromium برای ممیزی گیم‌پلی جم‌پلی (scripts/play/audit.mjs).
 *
 * ترتیب انتخاب باینری (بدون دانلود اضافی در CI):
 *   ۱) JAM_CHROMIUM_PATH / CHROMIUM_PATH — باینری موجود روی سیستم (Chrome دستی…)
 *   ۲) Chromium نصب‌شده با playwright-core (`npx playwright install chromium`)
 *   ۳) @sparticuz/chromium — باینری Chromium داخل tarball npm (بدون هیچ دانلود
 *      شبکه‌ای؛ روی GitHub Actions و محیط‌های سرورلس هم کار می‌کند).
 *
 * نکتهٔ مهم @sparticuz/chromium نسخهٔ ۱۵۸: کتابخانه‌های لینوکسی (libnss3،
 * libnspr4 و…) همراه بسته‌اند ولی فقط وقتی استخراج می‌شوند که محیط اجرا
 * Amazon Linux 2023 تشخیص داده شود (AWS_LAMBDA_JS_RUNTIME شامل 22.x و…).
 * پس متغیر محیطی باید *قبل* از import بسته ست شود. اگر /tmp/chromium از
 * اجرای قبلیِ بدون کتابخانه مانده باشد، تابع executablePath زود برمی‌گردد و
 * کتابخانه‌ها هیچ‌وقت استخراج نمی‌شوند؛ این لانچر آن حالت کهنه را هم ترمیم
 * می‌کند (استخراج دستی al2023.tar.br با `inflate` خود بسته).
 */
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const PERSISTENT_FLAGS = [
  "--no-sandbox",
  "--disable-dev-shm-usage",
  "--disable-background-networking",
  "--mute-audio",
];

/** پرچم‌های ناامن sparticuz حذف می‌شوند تا ممیزی رفتار مرورگر واقعی را ببیند. */
const INSECURE_SPARTICUZ_FLAGS = new Set([
  "--disable-web-security",
  "--allow-running-insecure-content",
  "--disable-site-isolation-trials",
]);

function sparticuzBinFile(name) {
  return fileURLToPath(
    new URL(`../../node_modules/@sparticuz/chromium/bin/${name}`, import.meta.url),
  );
}

async function launchViaSparticuz(chromium) {
  process.env.AWS_LAMBDA_JS_RUNTIME ??= "nodejs22.x";
  const mod = await import("@sparticuz/chromium");
  const sparticuz = mod.default ?? mod;
  if (typeof mod.setupLambdaEnvironment === "function") {
    mod.setupLambdaEnvironment(join(tmpdir(), "al2023", "lib"));
  }
  const executablePath = await sparticuz.executablePath();
  // ترمیم اجرای کهنه: باینری هست ولی کتابخانه‌های AL2023 استخراج نشده‌اند.
  const libNss = join(tmpdir(), "al2023", "lib", "libnss3.so");
  if (!existsSync(libNss) && typeof mod.inflate === "function") {
    const tar = sparticuzBinFile("al2023.tar.br");
    if (existsSync(tar)) await mod.inflate(tar);
  }
  const args = (sparticuz.args ?? []).filter(
    (a) => !INSECURE_SPARTICUZ_FLAGS.has(a),
  );
  const browser = await chromium.launch({ executablePath, args, headless: true });
  return { browser, source: "@sparticuz/chromium", executablePath };
}

async function launchViaPlaywrightBundled(chromium) {
  const executablePath = chromium.executablePath();
  if (!executablePath || !existsSync(executablePath)) return null;
  const browser = await chromium.launch({
    executablePath,
    args: PERSISTENT_FLAGS,
    headless: true,
  });
  return { browser, source: "playwright-core (bundled download)", executablePath };
}

async function launchViaEnvPath(chromium) {
  const executablePath =
    process.env.JAM_CHROMIUM_PATH || process.env.CHROMIUM_PATH || "";
  if (!executablePath) return null;
  if (!existsSync(executablePath)) {
    throw new Error(
      `JAM_CHROMIUM_PATH/CHROMIUM_PATH به فایل موجود اشاره نمی‌کند: ${executablePath}`,
    );
  }
  const browser = await chromium.launch({
    executablePath,
    args: PERSISTENT_FLAGS,
    headless: true,
  });
  return { browser, source: "env JAM_CHROMIUM_PATH", executablePath };
}

/**
 * Chromium را با playwright-core بالا می‌آورد و منبع باینری را برمی‌گرداند.
 * خروجی: { browser, source, executablePath, version }
 */
export async function launchPlayBrowser() {
  const { chromium } = await import("playwright-core");
  const launched =
    (await launchViaEnvPath(chromium)) ??
    (await launchViaPlaywrightBundled(chromium)) ??
    (await launchViaSparticuz(chromium));
  return { ...launched, version: await launched.browser.version() };
}
