import fs from "node:fs";
import type { NextConfig } from "next";

/* =========================================================
   دو حالت استقرار
   ---------------------------------------------------------
   ۱) سرور (پیش‌فرض): `next dev` / `next build` + `next start`.
      مسیرهای API، پنل مدیریت، سلامت و هوش مصنوعی منو فعال‌اند.
   ۲) استاتیک (STATIC_EXPORT=1): `output: "export"` برای میزبانی
      بدون سرور (GitHub Pages، Netlify، Cloudflare Pages …).
      در این حالت فقط کاتالوگ نمایشی سرو می‌شود.
   در هر دو حالت basePath از NEXT_PUBLIC_BASE_PATH خوانده می‌شود تا
   استقرار روی ریشه یا زیرمسیر (‎/Jam-Life‎) بدون تغییر کد کار کند.
   ========================================================= */

const staticExport =
  process.env.STATIC_EXPORT === "1" || process.env.STATIC_EXPORT === "true";

/** اسلش انتهایی حذف می‌شود؛ ریشه یعنی رشتهٔ خالی. */
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
const apiInternalUrl = process.env.API_INTERNAL_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  agentRules: false,

  // استاتیک: HTML/فایل‌ها بدون سرور؛ روی Pages پوشه‌ها به index.html نگاشت می‌شوند.
  ...(staticExport ? { output: "export" as const, trailingSlash: true } : {}),

  /* Route handlers only exist in the server build. They are named
     `route.server.ts` so the static export (which cannot contain POST
     handlers) never sees them, while `next dev`/`next start` do. */
  pageExtensions: staticExport ? ["tsx", "ts"] : ["server.ts", "tsx", "ts"],

  ...(basePath && basePath !== "/" ? { basePath } : {}),

  env: {
    // هر دو مقدار در کد کلاینت با NEXT_PUBLIC_ خوانده می‌شوند.
    NEXT_PUBLIC_BASE_PATH: basePath === "/" ? "" : basePath,
    NEXT_PUBLIC_STATIC_EXPORT: staticExport ? "true" : "false",
    NEXT_PUBLIC_SHOW_DOWNLOAD: fs.existsSync("public/Jam-Life-Pro.zip") ? "true" : "false",
    // بدون بک‌اند واقعی، برنامه با کاتالوگ نمایشی کار می‌کند.
    NEXT_PUBLIC_DEMO_MODE: staticExport
      ? "true"
      : (process.env.NEXT_PUBLIC_DEMO_MODE ??
        (apiInternalUrl || process.env.NEXT_PUBLIC_API_BASE ? "false" : "true")),
  },

  // Keep Next's tracing root on this app despite the separate repository-level lockfile.
  outputFileTracingRoot: process.cwd(),

  // Django's URLconf requires a trailing slash. Let rewrite destinations add
  // it instead of letting Next 308-redirect the browser before the proxy runs.
  skipTrailingSlashRedirect: true,

  images: {
    unoptimized: staticExport,
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "localhost" },
    ],
  },

  /* هدرهای امنیتی فقط در حالت سرور معنا دارند؛ `output: export` از
     headers() پشتیبانی نمی‌کند و میزبان استاتیک باید خودش این‌ها را بدهد. */
  async headers() {
    if (staticExport) return [];
    const csp = [
      "default-src 'self'",
      // بازی محلی و انیمیشن‌ها تصویر/data URI و فونت محلی لازم دارند.
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob:",
      // Next اسکریپت راه‌انداز تم را درون‌خطی می‌نویسد؛ استایل‌ها هم درون‌خطی‌اند.
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      // کاشی‌های نقشه و API عمومی منو از خارج می‌آیند.
      "connect-src 'self' https:",
      "frame-src 'self'",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        // فایل‌های هش‌دار Next هرگز تغییر نمی‌کنند.
        source: "/_next/static/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },

  // Same-origin /api proxy to an optional Django backend. Only active when the
  // operator provides API_INTERNAL_URL; the bundled Next route handlers serve
  // /api/* otherwise.
  async rewrites() {
    if (!apiInternalUrl) return [];
    return [
      // Public media stays a same-origin concern; never expose S3/backend URLs.
      { source: "/api/media-proxy/:path*", destination: `${apiInternalUrl}/media/:path*` },
      { source: "/api/:path*", destination: `${apiInternalUrl}/api/:path*/` },
    ];
  },
};

export default nextConfig;
