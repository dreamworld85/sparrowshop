import type { Metadata } from "next";
import Link from "next/link";
import OrderView from "@/components/shop/OrderView";
import { readOrders } from "@/lib/content";
import { publicOrder } from "@/lib/shop";
import { sessionCustomerId } from "@/lib/customer-auth";
import { razorpayKeys } from "@/lib/razorpay";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your order", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ key?: string; paid?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { key, paid } = await searchParams;
  const order = (await readOrders()).find((o) => o.id === decodeURIComponent(id));
  const me = await sessionCustomerId();
  const allowed = !!order && ((key && key === order.accessKey) || (me && order.customerId === me));

  if (!order || !allowed)
    return (
      <main className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-aura-ink">Order not found</h1>
        <p className="mt-2 text-aura-muted">Use the link from your confirmation, or look the order up with its number and your mobile number.</p>
        <Link href="/track" className="mt-6 inline-block rounded-lg bg-aura-emerald px-6 py-3 text-sm font-bold text-white">
          Track an order
        </Link>
      </main>
    );

  return <OrderView order={publicOrder(order)} accessKey={order.accessKey} justPaid={paid === "1"} canPayOnline={!!(await razorpayKeys())} />;
}
