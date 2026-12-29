"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, FileText, Clock, Copy, CreditCard, LoaderCircle, MapPin, Package, Truck, CircleX } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import ReviewBox from "@/components/shop/ReviewBox";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/data/products";
import { ORDER_STATUS_LABEL, ORDER_STEPS, formatAddress, type Order } from "@/data/orders";

type PublicOrder = Omit<Order, "accessKey" | "customerId" | "stockDeducted" | "invoice" | "package"> & { invoiceNo?: string };

const when = (t: number) => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function OrderView({ order: o, accessKey, justPaid, canPayOnline }: { order: PublicOrder; accessKey: string; justPaid: boolean; canPayOnline: boolean }) {
  const router = useRouter();
  const { notify } = useStore();
  const [busy, setBusy] = useState<"" | "pay" | "cancel">("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reason, setReason] = useState("");

  /* waiting for an online payment: check every few seconds (the webhook may confirm it) */
  useEffect(() => {
    if (o.status !== "pending_payment") return;
    const t = window.setInterval(async () => {
      const r = await fetch(`/api/checkout?id=${encodeURIComponent(o.id)}`).then((x) => x.json()).catch(() => null);
      if (r && r.status !== "pending_payment") router.refresh();
    }, 5000);
    return () => window.clearInterval(t);
  }, [o.status, o.id, router]);

  const pay = async () => {
    setBusy("pay");
    const r = await fetch("/api/checkout/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: o.id, key: accessKey }) });
    const d = (await r.json().catch(() => ({}))) as { razorpay?: Record<string, unknown>; error?: string };
    if (!r.ok || !d.razorpay) {
      setBusy("");
      return notify(d.error || "Couldn't start the payment", undefined, "error");
    }
    if (!window.Razorpay) {
      await new Promise<void>((res) => {
        const s = document.createElement("script");
        s.src = "https://checkout.razorpay.com/v1/checkout.js";
        s.onload = () => res();
        s.onerror = () => res();
        document.body.appendChild(s);
      });
    }
    if (!window.Razorpay) {
      setBusy("");
      return notify("Couldn't load the payment window", "Check your connection", "error");
    }
    new window.Razorpay({
      ...d.razorpay,
      order_id: d.razorpay.orderId,
      currency: "INR",
      theme: { color: getComputedStyle(document.documentElement).getPropertyValue("--color-aura-deep").trim() || "#5b2bd0" },
      handler: async (resp: Record<string, string>) => {
        await fetch("/api/checkout/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: o.id, key: accessKey, ...resp }) });
        router.refresh();
      },
      modal: { ondismiss: () => setBusy("") },
    }).open();
  };

  const cancel = async () => {
    setBusy("cancel");
    const r = await fetch("/api/orders/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: o.id, key: accessKey, reason }) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; refund?: boolean };
    setBusy("");
    setConfirmCancel(false);
    if (!r.ok) return notify(d.error || "Couldn't cancel", undefined, "error");
    notify("Order cancelled", d.refund ? "Your refund will reach the original payment method in 5–7 working days." : undefined);
    router.refresh();
  };

  const cancelled = o.status === "cancelled";
  const pending = o.status === "pending_payment";
  const stepIndex = ORDER_STEPS.indexOf(o.status);
  const canCancel = ["pending_payment", "placed", "confirmed"].includes(o.status);
  const fresh = Date.now() - o.createdAt < 15 * 60 * 1000;

  return (
    <main className="mx-auto max-w-[980px] px-3 pb-12 pt-5 sm:px-4">
      {/* headline */}
      {!cancelled && !pending && (fresh || justPaid) && (
        <div className="mb-5 flex items-start gap-3 rounded-xl bg-aura-emerald p-5 text-white">
          <CircleCheck className="mt-0.5 h-7 w-7 shrink-0 text-emerald-200" />
          <div>
            <h1 className="text-xl font-bold">Thank you! Your order is placed.</h1>
            <p className="mt-1 text-sm text-white/80">
              {o.payment.status === "paid" ? "Payment received. " : o.payment.method === "cod" ? `Please keep ${formatPrice(o.total)} ready at delivery. ` : ""}
              Save this page to track your order.
            </p>
          </div>
        </div>
      )}
      {pending && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-5">
          <Clock className="h-6 w-6 shrink-0 text-amber-700" />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-amber-900">Payment pending</h1>
            <p className="text-sm text-amber-900/80">We&rsquo;re holding your items for 30 minutes. Complete the payment to confirm the order.</p>
          </div>
          {canPayOnline && (
            <button onClick={pay} disabled={!!busy} className="flex h-11 items-center gap-2 rounded-lg bg-aura-terracotta px-5 text-sm font-bold text-white disabled:opacity-60">
              {busy === "pay" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />} Pay {formatPrice(o.total)}
            </button>
          )}
        </div>
      )}
      {cancelled && (
        <div className="mb-5 flex items-start gap-3 rounded-xl bg-red-50 p-5 text-red-900">
          <CircleX className="mt-0.5 h-6 w-6 shrink-0" />
          <div>
            <h1 className="text-lg font-bold">This order was cancelled</h1>
            <p className="text-sm">
              {o.history[o.history.length - 1]?.note}
              {o.payment.status === "paid" && " Your refund will reach the original payment method in 5–7 working days."}
              {o.payment.status === "refunded" && " Refund processed."}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <section className="rounded-lg border border-aura-line bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-aura-muted">Order number</p>
                <button
                  onClick={() => navigator.clipboard?.writeText(o.id).then(() => notify("Order number copied"))}
                  className="flex items-center gap-1.5 font-mono text-lg font-bold text-aura-ink"
                >
                  {o.id} <Copy className="h-4 w-4 text-aura-muted" />
                </button>
              </div>
              <div className="text-right text-xs text-aura-muted">Placed {when(o.createdAt)}</div>
            </div>

            {!cancelled && !pending && (
              <ol className="mt-6 grid grid-cols-5 gap-1" aria-label="Order progress">
                {ORDER_STEPS.map((s, i) => {
                  const done = i <= stepIndex;
                  return (
                    <li key={s} className="flex flex-col items-center text-center">
                      <div className="flex w-full items-center">
                        <span className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : done ? "bg-aura-emerald" : "bg-aura-line"}`} />
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${done ? "bg-aura-emerald text-white" : "bg-aura-canvas text-aura-muted ring-1 ring-aura-line"}`}>
                          {done ? <Check className="h-4 w-4" /> : <span className="text-xs">{i + 1}</span>}
                        </span>
                        <span className={`h-0.5 flex-1 ${i === ORDER_STEPS.length - 1 ? "opacity-0" : i < stepIndex ? "bg-aura-emerald" : "bg-aura-line"}`} />
                      </div>
                      <span className={`mt-1.5 text-[11px] leading-tight sm:text-xs ${i === stepIndex ? "font-bold text-aura-emerald" : "text-aura-muted"}`}>{ORDER_STATUS_LABEL[s]}</span>
                    </li>
                  );
                })}
              </ol>
            )}

            {o.tracking?.number && (
              <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg bg-aura-sage/50 p-3 text-sm">
                <Truck className="h-5 w-5 text-aura-emerald" />
                <span className="min-w-0 flex-1">
                  {o.tracking.courier || "Courier"} · <span className="font-mono font-semibold">{o.tracking.number}</span>
                </span>
                {o.tracking.url && (
                  <a href={o.tracking.url} target="_blank" rel="noreferrer" className="font-bold text-aura-emerald hover:underline">
                    Track shipment
                  </a>
                )}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-aura-line bg-white">
            <h2 className="flex items-center gap-2 border-b border-aura-line px-4 py-3 text-sm font-bold text-aura-ink">
              <Package className="h-4 w-4 text-aura-emerald" /> Items
            </h2>
            <ul className="divide-y divide-aura-line">
              {o.items.map((it, i) => (
                <li key={i} className="p-4">
                  <div className="flex gap-3">
                  <SmartImage src={it.image} alt="" category={it.category} className="h-20 w-20 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${encodeURIComponent(it.productId)}`} className="line-clamp-2 text-sm font-semibold text-aura-ink hover:text-aura-emerald">
                      {it.title}
                    </Link>
                    {it.variantLabel && <p className="text-xs text-aura-muted">{it.variantLabel}</p>}
                    <p className="mt-1 text-xs text-aura-muted">Qty {it.qty}</p>
                  </div>
                  <p className="text-sm font-bold text-aura-ink">{formatPrice(it.price * it.qty)}</p>
                  </div>
                  {o.status === "delivered" && (
                    <div className="sm:pl-[5.75rem]">
                      <ReviewBox orderId={o.id} accessKey={accessKey} item={i} buyerName={o.customer.name} initial={it.review} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-lg border border-aura-line bg-white p-4">
            <h2 className="mb-3 text-sm font-bold text-aura-ink">Order updates</h2>
            <ol className="space-y-3">
              {[...o.history].reverse().map((h, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${i === 0 ? "bg-aura-terracotta" : "bg-aura-line"}`} />
                  <div>
                    <p className="font-medium text-aura-ink">{ORDER_STATUS_LABEL[h.status]}</p>
                    {h.note && <p className="text-aura-ink/75">{h.note}</p>}
                    <p className="text-xs text-aura-muted">{when(h.at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border border-aura-line bg-white p-4 text-sm">
            <h2 className="mb-2 flex items-center gap-2 font-bold text-aura-ink">
              <MapPin className="h-4 w-4 text-aura-emerald" /> Delivering to
            </h2>
            <p className="font-semibold text-aura-ink">{o.address.name}</p>
            <p className="text-aura-ink/80">{formatAddress(o.address)}</p>
            <p className="mt-1 text-aura-muted">+91 {o.address.phone}</p>
          </section>

          <section className="rounded-lg border border-aura-line bg-white p-4 text-sm">
            <h2 className="mb-3 font-bold text-aura-ink">Payment</h2>
            <dl className="space-y-2">
              <R l="Items (MRP)" v={formatPrice(o.mrpTotal)} />
              {o.mrpTotal > o.subtotal && <R l="Discount" v={`− ${formatPrice(o.mrpTotal - o.subtotal)}`} green />}
              {o.couponDiscount > 0 && <R l={`Coupon ${o.couponCode}`} v={`− ${formatPrice(o.couponDiscount)}`} green />}
              <R l="Delivery" v={o.shipping ? formatPrice(o.shipping) : "FREE"} green={!o.shipping} />
              {o.codFee > 0 && <R l="COD fee" v={formatPrice(o.codFee)} />}
              <div className="flex justify-between border-t border-dashed border-aura-line pt-2 text-base font-extrabold text-aura-ink">
                <dt>Total</dt>
                <dd>{formatPrice(o.total)}</dd>
              </div>
            </dl>
            <p className="mt-3 rounded-md bg-aura-canvas px-3 py-2 text-xs text-aura-ink/80">
              {o.payment.method === "cod" ? "Cash on Delivery" : "Paid online (Razorpay)"} ·{" "}
              <b className={o.payment.status === "paid" ? "text-aura-emerald" : ""}>
                {{ pending: o.payment.method === "cod" ? "pay at delivery" : "pending", paid: "paid", failed: "not completed", refunded: "refunded" }[o.payment.status]}
              </b>
            </p>
            {o.invoiceNo && (
              <a
                href={`/print/invoice?ids=${encodeURIComponent(o.id)}&key=${encodeURIComponent(accessKey)}&print=1`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-aura-emerald px-3 py-2.5 text-sm font-bold text-aura-emerald transition hover:bg-aura-sage"
              >
                <FileText className="h-4 w-4" /> Download GST invoice
              </a>
            )}
          </section>

          {canCancel &&
            (confirmCancel ? (
              <section className="rounded-lg border border-red-200 bg-white p-4 text-sm">
                <p className="font-semibold text-aura-ink">Cancel this order?</p>
                <select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-black/15 bg-white px-2 text-[15px]">
                  <option value="">Reason (optional)</option>
                  <option>Ordered by mistake</option>
                  <option>Found a better price</option>
                  <option>Delivery is too slow</option>
                  <option>Want to change size / colour</option>
                  <option>Other</option>
                </select>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button onClick={() => setConfirmCancel(false)} className="h-11 rounded-lg border border-black/10 font-semibold">
                    Keep order
                  </button>
                  <button onClick={cancel} disabled={!!busy} className="flex h-11 items-center justify-center gap-2 rounded-lg bg-red-600 font-bold text-white disabled:opacity-60">
                    {busy === "cancel" && <LoaderCircle className="h-4 w-4 animate-spin" />} Cancel order
                  </button>
                </div>
              </section>
            ) : (
              <button onClick={() => setConfirmCancel(true)} className="h-11 w-full rounded-lg border border-black/10 bg-white text-sm font-semibold text-aura-ink/80 hover:border-red-300 hover:text-red-600">
                Cancel order
              </button>
            ))}
          <Link href="/products" className="flex h-11 w-full items-center justify-center rounded-lg bg-aura-emerald text-sm font-bold text-white">
            Continue shopping
          </Link>
        </aside>
      </div>
    </main>
  );
}

const R = ({ l, v, green }: { l: string; v: string; green?: boolean }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-aura-ink/80">{l}</dt>
    <dd className={green ? "font-semibold text-aura-emerald" : "text-aura-ink"}>{v}</dd>
  </div>
);
