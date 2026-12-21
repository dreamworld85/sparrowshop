import { tx } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";
import { deductStock, restock } from "@/lib/shop";
import { notifyOrder } from "@/lib/order-notify";
import { ensureInvoice } from "@/lib/invoice";
import type { OrderStatus, PackageInfo, PaymentStatus } from "@/data/orders";

const STATUSES: OrderStatus[] = ["pending_payment", "placed", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned"];
const PAY: PaymentStatus[] = ["pending", "paid", "failed", "refunded"];

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as {
    status?: OrderStatus;
    note?: string;
    paymentStatus?: PaymentStatus;
    tracking?: { courier?: string; number?: string; url?: string };
    package?: PackageInfo;
  };
  let changedTo: OrderStatus | null = null;
  const res = await tx((db) => {
    const o = db.orders.find((x) => x.id === id);
    if (!o) return { error: "Order not found", status: 404 };
    const at = Date.now();
    if (b.tracking) {
      const s = (v?: string) => String(v ?? "").trim().slice(0, 200);
      o.tracking = { courier: s(b.tracking.courier), number: s(b.tracking.number), url: s(b.tracking.url) };
    }
    if (b.package) {
      const dim = (v: unknown) => {
        const n = Number(v);
        return v === "" || v === null || v === undefined || !Number.isFinite(n) || n <= 0 ? undefined : Math.round(Math.min(n, 100000) * 100) / 100;
      };
      o.package = { weight: dim(b.package.weight), length: dim(b.package.length), width: dim(b.package.width), height: dim(b.package.height) };
    }
    if (b.paymentStatus && PAY.includes(b.paymentStatus) && b.paymentStatus !== o.payment.status) {
      o.payment.status = b.paymentStatus;
      o.history.push({ status: o.status, at, note: `Payment marked ${b.paymentStatus}` });
    }
    if (b.status && STATUSES.includes(b.status) && b.status !== o.status) {
      // cancelled and returned orders give their stock back
      const out = (x: OrderStatus) => x === "cancelled" || x === "returned";
      if (out(b.status) && !out(o.status)) restock(o, db.inventory);
      else if (out(o.status) && !out(b.status)) {
        const short = deductStock(o, db.inventory);
        if (short) return { error: `Not enough stock of “${short}” to reopen this order.`, status: 409 };
      }
      if (b.status === "delivered" && o.payment.method === "cod" && o.payment.status === "pending") o.payment.status = "paid";
      o.status = b.status;
      changedTo = b.status;
      o.history.push({ status: b.status, at, note: b.note?.trim().slice(0, 300) || undefined });
    } else if (b.note?.trim()) {
      o.history.push({ status: o.status, at, note: b.note.trim().slice(0, 300) });
    }
    return { order: o };
  }, ["orders", "inventory"]);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  // confirmed or paid orders get their GST invoice number
  const saved = (await ensureInvoice(id)) ?? res.order;
  // email the customer about the new status (in the background)
  if (changedTo) void notifyOrder(id, changedTo);
  return Response.json(saved);
}
