import { notFound } from "next/navigation";
import { MarketplaceStorePage } from "@/components/marketplace/store-page";
import { STORES, store } from "@/lib/data";
import { isDemoMode } from "@/lib/demo";

type PageProps = {
  params: Promise<{ id: string }>;
};

// هر فروشگاه با «شناسه» و «نامک» هر دو قابل باز شدن است (legacy QR ها).
export function generateStaticParams() {
  const seen = new Set<string>();
  const out: { id: string }[] = [];
  for (const s of STORES) {
    for (const v of [s.id, s.slug]) {
      if (v && !seen.has(v)) {
        seen.add(v);
        out.push({ id: v });
      }
    }
  }
  return out;
}

export default async function StoreDetailsPage({ params }: PageProps) {
  const { id } = await params;
  if (!isDemoMode()) notFound();
  const s = store(id);
  if (!s) notFound();
  return <MarketplaceStorePage storeId={s.id} />;
}
