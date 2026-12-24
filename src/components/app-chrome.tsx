"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Header from "@/components/header";
import Footer from "@/components/footer";
import BottomNav from "@/components/bottom-nav";
import FloatingCart from "@/components/floating-cart";
import BodySync from "@/components/body-sync";

/** Keep the ZIP storefront's visual shell on `/`; retain the original Jam-Life
 * navigation and commerce shell on every existing feature route. */
export default function AppChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") return <div className="commerce-view">{children}</div>;
  return (
    <>
      <BodySync />
      <Header />
      <main id="app" tabIndex={-1}>
        {children}
      </main>
      <Footer />
      <BottomNav />
      <FloatingCart />
    </>
  );
}
