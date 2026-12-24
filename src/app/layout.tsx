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
import { NowProvider } from "@/lib/clock";
import { ThemeProvider, themeInitScript } from "@/lib/theme";
import { ShellProvider } from "@/components/shell";
import AppChrome from "@/components/app-chrome";

export const metadata: Metadata = {
  title: "جم لایف | بازار محلی و سرگرمی شهر جم",
  description:
    "خرید محلی و کشف کسب‌وکارهای جم، همراه با باشگاه، بازی‌ها، منوی دیجیتال، پنل کسب‌وکار و تجربه‌های اجتماعی جم لایف.",
  manifest: "/Jam-Life/manifest.json",
  icons: { icon: "/Jam-Life/favicon.svg", apple: "/Jam-Life/icon-192.png" },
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" data-theme="light" className="ui6" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/Jam-Life/fonts/Vazirmatn-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/Jam-Life/fonts/Vazirmatn-600.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/Jam-Life/fonts/Vazirmatn-800.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="icon" href="/Jam-Life/favicon.svg" type="image/svg+xml" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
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
        <NowProvider initialNowMs={Date.now()}>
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
