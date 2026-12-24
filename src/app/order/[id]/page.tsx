import "../../customer.css";
import { OrderTrackingPage } from "@/components/features/order-tracking-page";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ id: string }>;
};

// نسخهٔ ایستا: پیگیری سفارش فقط در حالت نمایشی (بدون سرور) کار می‌کند.
export function generateStaticParams() {
  return [
    { id: "D-1001" },
    { id: "D-1002" },
    { id: "D-1003" },
    { id: "demo" },
  ];
}

export default async function OrderTrackingPageRoute({ params }: PageProps) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) notFound();
  return <OrderTrackingPage orderId={id} />;
}
