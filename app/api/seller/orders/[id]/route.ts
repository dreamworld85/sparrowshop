import { tx } from "@/lib/content";
import { requireSeller } from "@/lib/seller-auth";
import { notifyOrder } from "@/lib/order-notify";
import { FULFIL_STEPS, canFulfil, orderStepFromItems, sellerOrderView, type FulfilStatus } from "@/data/sellers";
import type { OrderStatus } from "@/data/orders";

/**
 * The seller marks their items of an order Packed / Shipped / Delivered (with tracking).
 * When every item of the order reaches a step, the order itself moves there and the
 * customer gets the usual email.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await requireSeller({ approved: true });
  if ("denied" in r) return r.denied;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { lines?: number[]; status?: FulfilStatus; courier?: string; number?: string; url?: string };
  if (!b.status || !FULFIL_STEPS.includes(b.status)) return Response.json({ error: "Choose Packed, Shipped or Delivered." }, { status: 400 });
  const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
  const courier = clip(b.courier, 60);
  const number = clip(b.number, 60);
  const url = clip(b.url, 300);
  if (url && !/^https?:\/\//i.test(url)) return Response.json({ error: "The tracking link should start with https://" }, { status: 400 });
  if (b.status === "shipped" && (!courier || !number)) return Response.json({ error: "Add the courier name and tracking number." }, { status: 400 });

  let moved: OrderStatus | null = null;
  const res = await tx((db) => {
    const o = db.orders.find((x) => x.id === id);
    const mineIdx = o ? o.items.map((it, i) => (it.sellerId === r.seller.id ? i : -1)).filter((i) => i >= 0) : [];
    if (!o || !mineIdx.length) return { error: "Order not found.", status: 404 };
    if (!canFulfil(o)) return { error: "This order can't be updated any more.", status: 409 };
    const pick = Array.isArray(b.lines) && b.lines.length ? b.lines.filter((i) => mineIdx.includes(i)) : mineIdx;
    if (!pick.length) return { error: "Choose your items in this order.", status: 400 };
    const at = Date.now();
    for (const i of pick) {
      const prev = o.items[i].fulfil;
      o.items[i].fulfil = {
        status: b.status!,
        at,
        courier: courier || prev?.courier,
        number: number || prev?.number,
        url: url || prev?.url,
      };
    }
    const step = orderStepFromItems(o);
    if (step) {
      o.status = step;
      moved = step;
      o.history.push({ status: step, at, note: `Updated by seller ${r.seller.storeName}` });
      if (step === "shipped" && !o.tracking?.number && number) o.tracking = { courier, number, url };
      if (step === "delivered" && o.payment.method === "cod" && o.payment.status === "pending") o.payment.status = "paid";
    }
    return { order: sellerOrderView(o, r.seller.id) };
  }, ["orders"]);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  if (moved) void notifyOrder(id, moved);
  return Response.json(res);
}
