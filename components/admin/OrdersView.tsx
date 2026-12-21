"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Download, LoaderCircle, Phone, RefreshCw, Search, Truck } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useAdmin } from "@/components/admin/AdminContext";
import { Button, Field, Modal, inputCls } from "@/components/admin/ui";
import { formatPrice } from "@/data/products";
import { ORDER_STATUS_LABEL, formatAddress, type Order, type OrderStatus, type PaymentStatus } from "@/data/orders";

const TABS: { id: string; label: string; match: (o: Order) => boolean }[] = [
  { id: "todo", label: "To process", match: (o) => o.status === "placed" || o.status === "confirmed" },
  { id: "packed", label: "Packed", match: (o) => o.status === "packed" },
  { id: "shipped", label: "Shipped", match: (o) => o.status === "shipped" },
  { id: "delivered", label: "Delivered", match: (o) => o.status === "delivered" },
  { id: "unpaid", label: "Awaiting payment", match: (o) => o.status === "pending_payment" },
  { id: "cancelled", label: "Cancelled", match: (o) => o.status === "cancelled" },
  { id: "all", label: "All", match: () => true },
];

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  placed: { to: "confirmed", label: "Confirm order" },
  confirmed: { to: "packed", label: "Mark as packed" },
  packed: { to: "shipped", label: "Mark as shipped" },
  shipped: { to: "delivered", label: "Mark as delivered" },
};

export const statusTone = (s: OrderStatus) =>
  s === "cancelled"
    ? "bg-red-50 text-red-700"
    : s === "delivered"
      ? "bg-aura-sage text-aura-emerald"
      : s === "pending_payment"
        ? "bg-amber-50 text-amber-800"
        : "bg-aura-peach text-aura-terracotta-dark";

const when = (t: number) => new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function useOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/orders", { cache: "no-store" });
      if (r.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      setOrders((await r.json()) as Order[]);
      setError("");
    } catch {
      setError("Couldn't load orders.");
    }
  }, []);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, [load]);
  return { orders, setOrders, error, reload: load };
}

export default function OrdersView() {
  const { refreshPending } = useAdmin();
  const { orders, setOrders, error, reload } = useOrders();
  const [tab, setTab] = useState("todo");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    if (!orders) return [];
    const t = TABS.find((x) => x.id === tab)!;
    const term = q.trim().toLowerCase();
    return orders.filter(
      (o) =>
        t.match(o) &&
        (!term || o.id.toLowerCase().includes(term) || o.customer.name.toLowerCase().includes(term) || o.customer.phone.includes(term) || o.customer.email.includes(term))
    );
  }, [orders, tab, q]);

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Order", "Date", "Status", "Payment", "Payment status", "Customer", "Phone", "Email", "Address", "Items", "Coupon", "Shipping", "Total"],
      ...list.map((o) => [
        o.id,
        new Date(o.createdAt).toISOString(),
        ORDER_STATUS_LABEL[o.status],
        o.payment.method.toUpperCase(),
        o.payment.status,
        o.customer.name,
        o.customer.phone,
        o.customer.email,
        formatAddress(o.address),
        o.items.map((i) => `${i.qty} × ${i.title}${i.variantLabel ? ` (${i.variantLabel})` : ""}`).join("; "),
        o.couponCode ?? "",
        o.shipping,
        o.total,
      ]),
    ];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `aura-orders-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const current = orders?.find((o) => o.id === open);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-aura-ink">Orders</h1>
          <p className="text-sm text-aura-muted">{orders ? `${orders.length} orders in total · refreshes every 30 seconds` : "Loading…"}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={reload}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
          <Button variant="outline" onClick={exportCsv} disabled={!list.length}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-lg border border-black/5 bg-white p-1" role="tablist">
        {TABS.map((t) => {
          const n = orders?.filter(t.match).length ?? 0;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-md px-3.5 py-2 text-sm font-semibold transition ${tab === t.id ? "bg-aura-emerald text-white" : "text-aura-ink/70 hover:bg-aura-canvas"}`}
            >
              {t.label} <span className="ml-1 opacity-70">{n}</span>
            </button>
          );
        })}
      </div>

      <label className="relative block max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-aura-muted" />
        <span className="sr-only">Search orders</span>
        <input className={`${inputCls} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number, name, phone or email" />
      </label>

      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      {!orders ? (
        <div className="grid place-items-center py-16">
          <LoaderCircle className="h-7 w-7 animate-spin text-aura-emerald" />
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-dashed border-black/15 bg-white px-6 py-14 text-center text-sm text-aura-muted">
          {orders.length ? "No orders here." : "No orders yet. They'll appear here as soon as someone buys."}
        </div>
      ) : (
        <ul className="divide-y divide-aura-line overflow-hidden rounded-lg border border-black/5 bg-white">
          {list.map((o) => (
            <li key={o.id}>
              <button onClick={() => setOpen(o.id)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-aura-canvas md:grid-cols-[170px_1fr_120px_150px_110px]">
                <span>
                  <span className="block font-mono text-sm font-bold text-aura-ink">{o.id}</span>
                  <span className="text-xs text-aura-muted">{when(o.createdAt)}</span>
                </span>
                <span className="text-right text-sm font-bold text-aura-ink md:hidden">{formatPrice(o.total)}</span>
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-medium text-aura-ink">{o.customer.name}</span>
                  <span className="block truncate text-xs text-aura-muted">
                    {o.items.reduce((a, i) => a + i.qty, 0)} item(s) · {o.address.city}
                  </span>
                </span>
                <span className="hidden text-right text-sm font-bold text-aura-ink md:block">{formatPrice(o.total)}</span>
                <span className="text-xs">
                  <span className={`rounded px-1.5 py-0.5 font-semibold ${o.payment.status === "paid" ? "bg-aura-sage text-aura-emerald" : "bg-aura-canvas text-aura-ink/70"}`}>
                    {o.payment.method === "cod" ? "COD" : "Online"} · {o.payment.status}
                  </span>
                </span>
                <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-bold md:justify-self-end ${statusTone(o.status)}`}>{ORDER_STATUS_LABEL[o.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {current && (
        <OrderDetail
          order={current}
          onClose={() => setOpen(null)}
          onSaved={(o) => {
            setOrders((list) => (list ? list.map((x) => (x.id === o.id ? o : x)) : list));
            refreshPending();
          }}
        />
      )}
    </div>
  );
}

function OrderDetail({ order: o, onClose, onSaved }: { order: Order; onClose: () => void; onSaved: (o: Order) => void }) {
  const { notify, ask, content } = useAdmin();
  // packing details come from the product as it is now in the admin
  const packOf = (id: string) => content.products.find((p) => p.id === id);
  const packLines = o.items.map((it) => {
    const p = packOf(it.productId);
    const size = p?.packLength || p?.packWidth || p?.packHeight ? `${p?.packLength ?? "–"} × ${p?.packWidth ?? "–"} × ${p?.packHeight ?? "–"} cm` : "";
    const sku = (it.variantId && p?.variants?.find((v) => v.id === it.variantId)?.sku) || p?.sku;
    return { weight: p?.packWeight, size, sku };
  });
  const weighed = o.items.filter((_, i) => packLines[i].weight);
  const totalWeight = Math.round(o.items.reduce((t, it, i) => t + (packLines[i].weight ?? 0) * it.qty, 0) * 100) / 100;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [shipping, setShipping] = useState(false);
  const [tracking, setTracking] = useState({ courier: o.tracking?.courier ?? "", number: o.tracking?.number ?? "", url: o.tracking?.url ?? "" });

  const patch = async (body: { status?: OrderStatus; note?: string; paymentStatus?: PaymentStatus; tracking?: typeof tracking }) => {
    setBusy(true);
    const r = await fetch(`/api/admin/orders/${encodeURIComponent(o.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as Order & { error?: string };
    setBusy(false);
    if (!r.ok) return notify(d.error || "Couldn't update the order", { tone: "error" });
    onSaved(d);
    setNote("");
    notify(body.status ? `Order ${ORDER_STATUS_LABEL[body.status].toLowerCase()}` : "Order updated");
  };

  const next = NEXT[o.status];
  const advance = () => {
    if (next?.to === "shipped") return setShipping(true);
    patch({ status: next!.to, note: note || undefined });
  };
  const cancel = async () => {
    const ok = await ask({
      title: `Cancel order ${o.id}?`,
      body: `The items go back into stock.${o.payment.status === "paid" ? " This order was paid online: refund it from your Razorpay dashboard, then mark the payment as refunded here." : ""}`,
      confirm: "Cancel order",
      danger: true,
    });
    if (ok) patch({ status: "cancelled", note: note || "Cancelled by store" });
  };
  const copy = (t: string, label: string) => navigator.clipboard?.writeText(t).then(() => notify(`${label} copied`));

  return (
    <Modal title={`Order ${o.id}`} onClose={onClose} wide>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-sm font-bold ${statusTone(o.status)}`}>{ORDER_STATUS_LABEL[o.status]}</span>
            <span className="text-sm text-aura-muted">Placed {when(o.createdAt)}</span>
          </div>

          {/* actions */}
          {o.status !== "cancelled" && o.status !== "delivered" && (
            <div className="rounded-lg border border-aura-line bg-aura-canvas p-4">
              {shipping ? (
                <div className="space-y-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-aura-ink">
                    <Truck className="h-4 w-4 text-aura-emerald" /> Shipping details (shown to the customer)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Courier">
                      <input className={inputCls} value={tracking.courier} onChange={(e) => setTracking({ ...tracking, courier: e.target.value })} placeholder="e.g. Delhivery" />
                    </Field>
                    <Field label="Tracking number">
                      <input className={inputCls} value={tracking.number} onChange={(e) => setTracking({ ...tracking, number: e.target.value })} />
                    </Field>
                    <Field label="Tracking link (optional)" className="sm:col-span-2">
                      <input className={inputCls} value={tracking.url} onChange={(e) => setTracking({ ...tracking, url: e.target.value })} placeholder="https://" />
                    </Field>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setShipping(false)}>
                      Back
                    </Button>
                    <Button
                      disabled={busy}
                      onClick={async () => {
                        await patch({ status: "shipped", tracking, note: note || undefined });
                        setShipping(false);
                      }}
                    >
                      Mark as shipped
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note to the order history (optional, the customer sees it)" maxLength={300} />
                  <div className="flex flex-wrap gap-2">
                    {next && (
                      <Button disabled={busy} onClick={advance}>
                        {busy && <LoaderCircle className="h-4 w-4 animate-spin" />} {next.label}
                      </Button>
                    )}
                    {!next && note.trim() && (
                      <Button disabled={busy} onClick={() => patch({ note })}>
                        Add note
                      </Button>
                    )}
                    {next && note.trim() && (
                      <Button variant="outline" disabled={busy} onClick={() => patch({ note })}>
                        Only add note
                      </Button>
                    )}
                    {["pending_payment", "placed", "confirmed", "packed"].includes(o.status) && (
                      <Button variant="danger" disabled={busy} onClick={cancel}>
                        Cancel order
                      </Button>
                    )}
                  </div>
                  {o.status === "pending_payment" && (
                    <p className="text-xs text-aura-muted">Waiting for the customer to pay online. Stock is held for 30 minutes, then released automatically.</p>
                  )}
                </div>
              )}
            </div>
          )}

          <ul className="divide-y divide-aura-line rounded-lg border border-aura-line">
            {o.items.map((it, i) => (
              <li key={i} className="flex gap-3 p-3">
                <SmartImage src={it.image} alt="" category={it.category} className="h-16 w-16 shrink-0 rounded-md" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold text-aura-ink">{it.title}</p>
                  {it.variantLabel && <p className="text-xs text-aura-muted">{it.variantLabel}</p>}
                  <p className="text-xs text-aura-muted">
                    {it.qty} × {formatPrice(it.price)}
                  </p>
                  <p className="mt-1 inline-flex flex-wrap gap-x-3 rounded bg-aura-sage px-2 py-0.5 text-xs text-aura-ink">
                    {packLines[i].sku && <span>SKU {packLines[i].sku}</span>}
                    <span>Weight: {packLines[i].weight ? `${packLines[i].weight} kg` : "not set"}</span>
                    <span>Size: {packLines[i].size || "not set"}</span>
                  </p>
                </div>
                <p className="text-sm font-bold">{formatPrice(it.price * it.qty)}</p>
              </li>
            ))}
          </ul>

          {weighed.length > 0 && (
            <p className="-mt-2 text-sm text-aura-ink">
              <b>Parcel weight:</b> {totalWeight} kg
              {weighed.length < o.items.length && <span className="text-aura-muted"> (some items have no weight set)</span>}
            </p>
          )}

          <div>
            <h3 className="mb-2 text-sm font-bold text-aura-ink">History</h3>
            <ol className="space-y-2">
              {[...o.history].reverse().map((h, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="w-28 shrink-0 text-xs text-aura-muted">{when(h.at)}</span>
                  <span>
                    <b className="font-semibold text-aura-ink">{ORDER_STATUS_LABEL[h.status]}</b>
                    {h.note && <span className="text-aura-ink/75"> · {h.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <aside className="space-y-4 text-sm">
          <section className="rounded-lg border border-aura-line p-4">
            <h3 className="mb-2 font-bold text-aura-ink">Customer</h3>
            <p className="font-semibold">{o.customer.name}</p>
            <a href={`tel:+91${o.customer.phone}`} className="mt-1 flex items-center gap-1.5 text-aura-emerald">
              <Phone className="h-3.5 w-3.5" /> +91 {o.customer.phone}
            </a>
            {o.customer.email && <p className="mt-1 break-all text-aura-ink/80">{o.customer.email}</p>}
            <p className="mt-1 text-xs text-aura-muted">{o.customerId ? "Has an account" : "Guest checkout"}</p>
          </section>
          <section className="rounded-lg border border-aura-line p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-bold text-aura-ink">Ship to</h3>
              <button onClick={() => copy(`${o.address.name}\n${formatAddress(o.address)}\nPhone: ${o.address.phone}`, "Address")} className="inline-flex items-center gap-1 text-xs font-semibold text-aura-emerald">
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
            <p className="font-semibold">{o.address.name}</p>
            <p className="text-aura-ink/80">{formatAddress(o.address)}</p>
            <p className="text-aura-muted">+91 {o.address.phone}</p>
          </section>
          <section className="rounded-lg border border-aura-line p-4">
            <h3 className="mb-2 font-bold text-aura-ink">Payment</h3>
            <dl className="space-y-1.5">
              <Line l="Subtotal" v={formatPrice(o.subtotal)} />
              {o.couponDiscount > 0 && <Line l={`Coupon ${o.couponCode}`} v={`− ${formatPrice(o.couponDiscount)}`} />}
              <Line l="Delivery" v={o.shipping ? formatPrice(o.shipping) : "Free"} />
              {o.codFee > 0 && <Line l="COD fee" v={formatPrice(o.codFee)} />}
              <div className="flex justify-between border-t border-aura-line pt-1.5 font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(o.total)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-aura-muted">{o.payment.method === "cod" ? "Cash on Delivery" : "Online (Razorpay)"}</p>
            {o.payment.razorpayPaymentId && <p className="break-all font-mono text-[11px] text-aura-muted">{o.payment.razorpayPaymentId}</p>}
            <label className="mt-2 block">
              <span className="mb-1 block text-xs font-semibold text-aura-muted">Payment status</span>
              <select
                className={`${inputCls} h-10`}
                value={o.payment.status}
                onChange={(e) => patch({ paymentStatus: e.target.value as PaymentStatus })}
                disabled={busy}
              >
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
            </label>
          </section>
          {o.tracking?.number && (
            <section className="rounded-lg border border-aura-line p-4">
              <h3 className="mb-1 font-bold text-aura-ink">Tracking</h3>
              <p>
                {o.tracking.courier} · <span className="font-mono">{o.tracking.number}</span>
              </p>
              {o.tracking.url && (
                <a href={o.tracking.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-aura-emerald">
                  Open tracking link
                </a>
              )}
            </section>
          )}
          <section className="rounded-lg border border-aura-line p-4">
            <h3 className="mb-1 font-bold text-aura-ink">Emails to customer</h3>
            {!o.customer.email ? (
              <p className="text-xs text-aura-muted">No email address on this order.</p>
            ) : !o.emails?.length ? (
              <p className="text-xs text-aura-muted">None yet. Updates go to {o.customer.email}.</p>
            ) : (
              <ul className="space-y-1">
                {o.emails.map((m, i) => (
                  <li key={i} className="flex justify-between gap-2 text-xs">
                    <span className={m.ok ? "text-aura-ink" : "text-red-600"} title={m.error}>
                      {ORDER_STATUS_LABEL[m.status]} · {m.ok ? (m.via === "smtp" ? "sent" : "saved to outbox") : "failed"}
                    </span>
                    <span className="text-aura-muted">{when(m.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </Modal>
  );
}

const Line = ({ l, v }: { l: string; v: string }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-aura-ink/75">{l}</dt>
    <dd>{v}</dd>
  </div>
);
