import { readOrders } from "@/lib/content";
import { markPaid } from "@/lib/payments";
import { verifyPaymentSignature } from "@/lib/razorpay";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  const order = (await readOrders()).find((o) => o.id === b.orderId && o.accessKey === b.key);
  if (!order || order.payment.razorpayOrderId !== b.razorpay_order_id) return Response.json({ error: "Order not found." }, { status: 404 });
  if (!(await verifyPaymentSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)))
    return Response.json({ error: "We couldn't verify this payment. If money was taken, it will be confirmed or refunded automatically." }, { status: 400 });
  await markPaid({ orderId: order.id }, b.razorpay_payment_id);
  return Response.json({ ok: true, url: `/orders/${order.id}?key=${order.accessKey}` });
}
