import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import "./responsive.css";
import "./discovery.css";
import "./commerce.css";
import { AuthProvider } from "@/lib/auth";
import { JamProvider } from "@/lib/state";
import { CommerceProvider } from "@/lib/commerce";
import NetworkStatus from "@/components/network-status";
import ServiceWorkerRegistration from "./service-worker-registration";
import { BOOT_NOW_MS, NowProvider } from "@/lib/clock";
import { ThemeProvider, themeInitScript } from "@/lib/theme";
import { ShellProvider } from "@/components/shell";
import AppChrome from "@/components/app-chrome";
import { withBase } from "@/lib/base-path";
import { SITE_URL } from "./sitemap";

const TITLE = "جم لایف | بازار محلی و سرگرمی شهر جم";
const DESCRIPTION =
  "خرید محلی و کشف کسب‌وکارهای جم، همراه با باشگاه، بازی‌ها، منوی دیجیتال، پنل کسب‌وکار و تجربه‌های اجتماعی جم لایف.";

export const metadata: Metadata = {
  // نشانی عمومی سایت برای canonical و Open Graph؛ با NEXT_PUBLIC_SITE_URL تنظیم می‌شود.
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s | جم لایف" },
  description: DESCRIPTION,
  applicationName: "جم لایف",
  keywords: ["جم لایف", "بازار محلی جم", "خرید آنلاین جم", "منوی دیجیتال", "کسب‌وکار محلی", "جم‌پلی"],
  alternates: { canonical: withBase("/") },
  manifest: withBase("/manifest.json"),
  icons: { icon: withBase("/favicon.svg"), apple: withBase("/icon-192.png") },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "جم لایف",
    title: TITLE,
    description: DESCRIPTION,
    url: withBase("/"),
    images: [{ url: withBase("/media/jam-life-hero.webp"), alt: "جم لایف — بازار محلی شهر جم" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
  robots: { index: true, follow: true },
  formatDetection: { telephone: true, address: true, email: true },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1512" },
  ],
};

/** معرفی سایت به موتورهای جست‌وجو؛ کاملاً ثابت و بدون ورودی کاربر. */
const structuredData = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "جم لایف",
  alternateName: "Jam Life",
  inLanguage: "fa-IR",
  description: DESCRIPTION,
  url: `${SITE_URL}${withBase("/")}`,
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" data-theme="light" className="ui6" suppressHydrationWarning>
      <head>
        <link rel="preload" href={withBase("/fonts/Vazirmatn-400.woff2")} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href={withBase("/fonts/Vazirmatn-600.woff2")} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href={withBase("/fonts/Vazirmatn-800.woff2")} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="icon" href={withBase("/favicon.svg")} type="image/svg+xml" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          // داده‌های ساخت‌یافتهٔ ثابت (نه ورودی کاربر)؛ برای موتور جست‌وجو و اشتراک‌گذاری.
          dangerouslySetInnerHTML={{ __html: structuredData }}
        />
      </head>
      <body>
        <NetworkStatus />
        <ServiceWorkerRegistration />
        <a className="skip-link" href="#app">رفتن به محتوای اصلی</a>
        <noscript>
          <p style={{ padding: 24, textAlign: "center", fontFamily: "var(--font)" }}>
            برای استفاده از جم لایف، جاوا اسکریپت مرورگر را فعال کنید.
          </p>
        </noscript>
        <NowProvider initialNowMs={BOOT_NOW_MS}>
          <ThemeProvider>
            <AuthProvider>
              <JamProvider>
                <CommerceProvider>
                  <ShellProvider>
                    <Suspense fallback={null}><AppChrome>{children}</AppChrome></Suspense>
                  </ShellProvider>
                </CommerceProvider>
              </JamProvider>
            </AuthProvider>
          </ThemeProvider>
        </NowProvider>
      </body>
    </html>
  );
}
