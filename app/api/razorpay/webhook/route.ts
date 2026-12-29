import { markPaid } from "@/lib/payments";
import { verifyWebhookSignature } from "@/lib/razorpay";

/**
 * Optional but recommended: in the Razorpay dashboard add a webhook to
 * https://your-domain/api/razorpay/webhook for "payment.captured" and "order.paid",
 * and put its secret in RAZORPAY_WEBHOOK_SECRET. It confirms orders even if the
 * shopper closes the browser right after paying.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!(await verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature") ?? ""))) return new Response("bad signature", { status: 400 });
  const evt = JSON.parse(raw) as { event?: string; payload?: { payment?: { entity?: { id: string; order_id: string } } } };
  const p = evt.payload?.payment?.entity;
  if ((evt.event === "payment.captured" || evt.event === "order.paid") && p?.order_id) await markPaid({ razorpayOrderId: p.order_id }, p.id);
  return Response.json({ ok: true });
}
