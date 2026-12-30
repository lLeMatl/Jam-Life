import type { MetadataRoute } from "next";
import { SITE_URL } from "./sitemap";
import { withBase } from "@/lib/base-path";

/* robots.txt در خروجی استاتیک هم باید از پیش ساخته شود. */
export const dynamic = "force-static";

/** مسیرهای خصوصی و تراکنشی هرگز نباید ایندکس شوند. */
const PRIVATE = [
  "/panel",
  "/admin",
  "/cart",
  "/checkout",
  "/orders",
  "/order",
  "/profile",
  "/login",
  "/revenue",
  "/visit",
  "/subscriptions/checkout",
  "/api",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: withBase("/"),
        disallow: PRIVATE.map((path) => withBase(path)),
      },
    ],
    sitemap: `${SITE_URL}${withBase("/sitemap.xml")}`,
    host: SITE_URL,
  };
}
