/* =========================================================
   مسیر پایهٔ استقرار (base path)
   ---------------------------------------------------------
   برنامه هم روی دامنهٔ ریشه (base path خالی) و هم زیر یک
   زیرمسیر مانند GitHub Pages (‎/Jam-Life‎) اجرا می‌شود.
   همهٔ ارجاع‌های مطلق به فایل‌های public و لینک‌های <a> باید از
   withBase عبور کنند تا در هر دو حالت درست بمانند.
   `next/link` خودش basePath را اضافه می‌کند و نباید دوباره پیچیده شود.

   منطق به‌صورت تابع خالص جدا شده است تا هر دو حالت بدون تغییر
   متغیر محیطی در زمان اجرا قابل آزمون باشد.
   ========================================================= */

/** اسلش‌های انتهایی را حذف می‌کند؛ «/» یعنی ریشه و رشتهٔ خالی. */
export function createBasePath(raw: string | undefined): string {
  const value = (raw ?? "").trim();
  if (!value || value === "/") return "";
  return `/${value.replace(/^\/+|\/+$/g, "")}`;
}

/**
 * یک مسیر ریشه‌ای (‎/foo‎) را به مسیر پایهٔ استقرار می‌چسباند.
 * مسیرهای خارجی (http، //، data:، mailto:، #) و مسیرهایی که از قبل
 * پیشوند را دارند دست‌نخورده برمی‌گردند تا اجرا idempotent باشد.
 */
export function makeWithBase(base: string) {
  return function withBase(path: string): string {
    if (!path.startsWith("/") || path.startsWith("//")) return path;
    if (!base) return path;
    if (path === base || path.startsWith(`${base}/`)) return path;
    return `${base}${path}`;
  };
}

/** مسیر پایهٔ همین بیلد؛ در زمان ساخت از NEXT_PUBLIC_BASE_PATH خوانده می‌شود. */
export const BASE_PATH = createBasePath(process.env.NEXT_PUBLIC_BASE_PATH);

export const withBase = makeWithBase(BASE_PATH);

/** آدرس کامل یک فایل عمومی؛ معادل withBase با نام گویاتر برای تصاویر. */
export const asset = withBase;
