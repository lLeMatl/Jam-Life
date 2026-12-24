import { notFound } from "next/navigation";
import { DigitalMenuPage } from "@/components/features/digital-menu-page";
import { STORES, store } from "@/lib/data";
import { isDemoMode } from "@/lib/demo";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return STORES.map((s) => ({ slug: s.slug }));
}

// Legacy printed QR codes used /menu/. We render the canonical digital menu
// directly here (no server redirect) so the route stays statically exportable.
export default async function MenuAlias({ params }: PageProps) {
  const { slug } = await params;
  const s = isDemoMode() ? store(slug) : undefined;
  if (!s) notFound();
  return <DigitalMenuPage storeId={s.id} initialStore={s} />;
}
