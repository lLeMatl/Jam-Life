import { notFound } from "next/navigation";
import Display from "@/components/board";
import { STORES } from "@/lib/data";
import type { Board } from "@/lib/board";
import { withBase } from "@/lib/base-path";

export function generateStaticParams() {
  return [{ id: "sample" }];
}

function buildDemoBoard(): Board {
  const items = STORES.slice(0, 12).flatMap((s) =>
    s.products.slice(0, 3).map((p) => ({
      name: p.name,
      price_toman: p.price,
      description: p.desc || s.name,
      image:
        p.image && p.image.startsWith("/")
          ? p.image
          : p.image
            ? `/media/${p.image}.webp`
            : withBase("/media/bread.webp"),
    })),
  );
  return { title: "منوی نمونهٔ جم‌لایف", theme: 0, items };
}

export default function Page() {
  void notFound; // keep import for type-safety parity with dynamic boards
  return (
    <div className="city-width compare">
      <Display board={buildDemoBoard()} />
    </div>
  );
}
