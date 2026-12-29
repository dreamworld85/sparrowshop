import { readOrders, tx } from "@/lib/content";
import { createRazorpayOrder, razorpayKeys } from "@/lib/razorpay";
import { paymentBrand } from "@/lib/payment-brand";

/** "Pay now" again for an order that is still waiting for payment. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { orderId?: string; key?: string };
  const o = (await readOrders()).find((x) => x.id === b.orderId && x.accessKey === b.key);
  const keys = await razorpayKeys();
  if (!o || !keys) return Response.json({ error: "Order not found." }, { status: 404 });
  if (o.status !== "pending_payment") return Response.json({ error: "This order doesn't need payment." }, { status: 409 });
  let rzp = o.payment.razorpayOrderId;
  if (!rzp) {
    rzp = await createRazorpayOrder(o.total, o.id, { aura_order: o.id });
    await tx((db) => {
      const x = db.orders.find((y) => y.id === o.id);
      if (x) x.payment.razorpayOrderId = rzp;
    }, ["orders"]);
  }
  return Response.json({
    razorpay: {
      key: keys.id,
      orderId: rzp,
      amount: Math.round(o.total * 100),
      ...(await paymentBrand()),
      description: `Order ${o.id}`,
      prefill: { name: o.customer.name, email: o.customer.email, contact: o.customer.phone },
    },
  });
}
