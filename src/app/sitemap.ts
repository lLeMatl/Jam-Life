import type { MetadataRoute } from "next";
import { STORES, storeHref } from "@/lib/data";
import { withBase } from "@/lib/base-path";

/* روبات‌ها و نقشهٔ سایت هم به‌صورت استاتیک ساخته می‌شوند؛ بدون این خط،
   `output: export` روی این دو مسیر با خطا متوقف می‌شود. */
export const dynamic = "force-static";

/** نشانی پایهٔ سایت برای sitemap و متادیتا؛ روی سرور قابل تنظیم است. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

/* صفحات عمومی؛ مسیرهای خصوصی (پنل، سبد، سفارش، مدیریت) عمداً نیستند. */
const STATIC_PATHS = [
  "/",
  "/search",
  "/map",
  "/compare",
  "/discounts",
  "/play",
  "/play/chub-shekan",
  "/club",
  "/studio",
  "/subscriptions",
  "/business",
  "/courier",
  "/offline",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entry = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
    // با basePath، آدرس‌ها باید به همان زیرمسیر اشاره کنند (‎/Jam-Life‎).
    url: `${SITE_URL}${withBase(path)}`,
    lastModified: now,
    changeFrequency: path === "/" ? "daily" : "weekly",
    priority,
  });

  return [
    ...STATIC_PATHS.map((path) => entry(path, path === "/" ? 1 : 0.7)),
    ...STORES.map((store) => entry(storeHref(store), 0.8)),
  ];
}
