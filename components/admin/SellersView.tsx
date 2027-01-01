"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Copy, LoaderCircle, Search, Trash2 } from "lucide-react";
import { Button, Field, ImageDrop, Modal, Toggle, inputCls } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/AdminContext";
import { DEFAULT_SELL_BANNER, DEFAULT_SELL_GUIDE, DEFAULT_SELLER_BANNER, DEFAULT_SELLER_NOTICE, formatPrice } from "@/data/products";
import { SELLER_STATUS_LABEL, type SellerSelf, type SellerStatus } from "@/data/sellers";

type Row = SellerSelf & {
  rate: number;
  products: { total: number; live: number; pending: number };
  orders: number;
  earnings: { sales: number; delivered: number; commission: number; earned: number; paid: number; balance: number; items: number };
};

const CHIP: Record<SellerStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-black/5 text-aura-muted",
  suspended: "bg-red-50 text-red-700",
};

/** Admin → Sellers: approve applications, set commission, record payouts */
export default function SellersView() {
  const { content, update, notify, go } = useAdmin();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<SellerStatus | "all">("all");
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin/sellers", { cache: "no-store" }).catch(() => null);
    setRows(r?.ok ? await r.json() : []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? [])
      .filter((s) => filter === "all" || s.status === filter)
      .filter((s) => !t || s.storeName.toLowerCase().includes(t) || s.name.toLowerCase().includes(t) || s.email.includes(t) || s.phone.includes(t))
      .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending") || b.createdAt - a.createdAt);
  }, [rows, q, filter]);
  const waiting = (rows ?? []).filter((s) => s.status === "pending").length;
  const current = rows?.find((s) => s.id === open) ?? null;
  const ownRate = (rows ?? []).filter((s) => s.commission !== undefined && s.commission !== null);
  const [resetting, setResetting] = useState(false);
  const resetRates = async () => {
    if (!window.confirm(`Use the default ${content.settings.sellerCommission}% for all ${ownRate.length} seller(s) that have their own rate? Orders already placed keep their rate.`)) return;
    setResetting(true);
    let failed = 0;
    for (const s of ownRate) {
      const r = await fetch(`/api/admin/sellers/${s.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ commission: null }) }).catch(() => null);
      if (!r?.ok) failed++;
    }
    setResetting(false);
    notify(failed ? `${failed} seller(s) couldn't be changed. Please try again.` : "All sellers now use the default commission.");
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-aura-ink">Sellers</h1>
          <p className="text-sm text-aura-muted">Businesses that sell on your shop. Check each application before approving it.</p>
        </div>
        <Button variant="outline" onClick={() => go("sellerProducts")}>
          Review seller products
        </Button>
      </div>

      <section className="grid gap-4 rounded-xl border border-black/5 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
        <div>
          <p className="text-sm font-semibold text-aura-ink">Marketplace settings</p>
          <p className="text-xs text-aura-muted">The commission is added on top of each seller&rsquo;s price in the shop, and the seller gets their full price. The default applies to sellers without their own rate. It is fixed on each order when it&rsquo;s placed.</p>
          {ownRate.length > 0 && (
            <p className="mt-1 text-xs text-aura-ink">
              {ownRate.length} seller{ownRate.length > 1 ? "s have their own rate" : " has an own rate"}.{" "}
              <button type="button" disabled={resetting} onClick={resetRates} className="font-semibold text-aura-emerald hover:underline disabled:opacity-50">
                {resetting ? "Changing…" : `Use ${content.settings.sellerCommission}% for all sellers`}
              </button>
            </p>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-aura-ink">
          Default commission
          <span className="w-20 shrink-0"><input
            type="number"
            min={0}
            max={90}
            step={0.5}
            className={`${inputCls} h-9 text-right`}
            value={content.settings.sellerCommission}
            onChange={(e) => update((d) => void (d.settings.sellerCommission = Math.max(0, Math.min(90, Number(e.target.value) || 0))))}
            aria-label="Default commission %"
          /></span>
          %
        </label>
        <label className="flex items-center gap-2 text-sm text-aura-ink">
          New sign-ups
          <Toggle label="Accept new sellers" checked={content.settings.sellerSignups} onChange={(v) => update((d) => void (d.settings.sellerSignups = v))} onLabel="Open" offLabel="Closed" />
        </label>
      </section>

      <NoticeEditor />

      <BannerEditor />

      <SellTopBannerEditor />

      <SellGuideEditor />

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-aura-muted" />
          <input className={`${inputCls} h-10 pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Store, name, email or phone" aria-label="Search sellers" />
        </label>
        {(["all", "pending", "approved", "suspended", "rejected"] as const).map((id) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === id ? "bg-aura-emerald text-white" : "bg-white text-aura-ink hover:bg-black/5"}`}>
            {id === "all" ? "All" : SELLER_STATUS_LABEL[id]}
            {id === "pending" && waiting > 0 && <span className="ml-1.5 rounded-full bg-aura-terracotta px-1.5 text-xs text-white">{waiting}</span>}
          </button>
        ))}
      </div>

      {!rows ? (
        <div className="grid place-items-center py-16">
          <LoaderCircle className="h-7 w-7 animate-spin text-aura-emerald" />
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-lg bg-white px-5 py-10 text-center text-sm text-aura-muted">
          {rows.length ? "No sellers match." : "No seller applications yet. Sellers apply from the “Sell on EVERSELL” page (/sell)."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/5 bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-aura-line text-left text-xs text-aura-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Seller</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Products</th>
                <th className="px-4 py-2.5 text-right font-semibold">Sales</th>
                <th className="px-4 py-2.5 text-right font-semibold">To pay</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-aura-line">
              {list.map((s) => (
                <tr key={s.id} className="hover:bg-aura-canvas/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-aura-ink">{s.storeName}</p>
                    <p className="text-xs text-aura-muted">
                      {s.name} · {s.email} · {s.phone}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${CHIP[s.status]}`}>{SELLER_STATUS_LABEL[s.status]}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.products.live} live
                    {s.products.pending > 0 && <span className="block text-xs font-semibold text-sky-700">{s.products.pending} to review</span>}
                  </td>
                  <td className="px-4 py-3 text-right">{formatPrice(s.earnings.sales)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatPrice(s.earnings.balance)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" className="h-9" onClick={() => setOpen(s.id)}>
                      {s.status === "pending" ? "Review" : "Open"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {current && (
        <SellerModal
          s={current}
          defaultRate={content.settings.sellerCommission}
          onClose={() => setOpen(null)}
          onChanged={(msg) => {
            notify(msg);
            load();
          }}
        />
      )}
    </div>
  );
}

function SellerModal({ s, defaultRate, onClose, onChanged }: { s: Row; defaultRate: number; onClose: () => void; onChanged: (m: string) => void }) {
  const [note, setNote] = useState(s.statusNote ?? "");
  const [rate, setRate] = useState(s.commission === undefined ? "" : String(s.commission));
  const [payout, setPayout] = useState({ amount: "", reference: "", note: "" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [temp, setTemp] = useState("");

  const patch = async (body: object, msg: string, key: string) => {
    setBusy(key);
    setError("");
    const r = await fetch(`/api/admin/sellers/${s.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy("");
    if (!r?.ok) {
      setError(r ? (await r.json().catch(() => ({}))).error || "Couldn't save." : "Couldn't reach the server.");
      return null;
    }
    const d = await r.json();
    onChanged(msg);
    return d as { tempPassword?: string };
  };

  const a = s.address;
  return (
    <Modal title={s.storeName} onClose={onClose} wide>
      <div className="space-y-5">
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <Info label="Contact">
            {s.name}
            <br />
            {s.email} · {s.phone}
          </Info>
          <Info label="Applied">{new Date(s.createdAt).toLocaleString("en-IN")}</Info>
          <Info label="What they sell" span>
            {s.about || "—"}
          </Info>
          <Info label="Pickup address">
            {[a.line1, a.line2, a.city, a.state].filter(Boolean).join(", ")} – {a.pincode}
          </Info>
          <Info label="GSTIN / PAN">
            {s.gstin || "No GSTIN"} · {s.pan || "No PAN"}
          </Info>
          <Info label="Bank for payouts" span>
            {s.bank.holder} · A/c {s.bank.account} · IFSC {s.bank.ifsc}
            {s.bank.upi ? ` · UPI ${s.bank.upi}` : ""}
          </Info>
        </div>

        <section className="space-y-3 rounded-lg bg-aura-canvas p-4">
          <p className="text-sm font-semibold text-aura-ink">
            Status: <span className={`ml-1 rounded-full px-2.5 py-1 text-xs ${CHIP[s.status]}`}>{SELLER_STATUS_LABEL[s.status]}</span>
          </p>
          <Field label="Note to the seller (shown in their dashboard)">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Please add your GSTIN" />
          </Field>
          <div className="flex flex-wrap gap-2">
            {s.status !== "approved" && (
              <Button onClick={() => patch({ status: "approved", note }, `${s.storeName} approved.`, "approve")} disabled={!!busy}>
                {busy === "approve" && <LoaderCircle className="h-4 w-4 animate-spin" />} Approve seller
              </Button>
            )}
            {s.status === "pending" && (
              <Button variant="outline" onClick={() => patch({ status: "rejected", note }, "Application declined.", "reject")} disabled={!!busy}>
                Decline
              </Button>
            )}
            {s.status === "approved" && (
              <Button variant="danger" onClick={() => patch({ status: "suspended", note }, "Seller suspended: their products are off the shop.", "suspend")} disabled={!!busy}>
                Suspend (hide their products)
              </Button>
            )}
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-aura-line p-4">
            <p className="text-sm font-semibold text-aura-ink">Commission</p>
            <p className="text-xs text-aura-muted">Empty = the default ({defaultRate}%). Applies to new orders.</p>
            <div className="mt-2 flex items-center gap-2">
              <span className="w-24 shrink-0"><input className={`${inputCls} h-9`} type="number" min={0} max={90} step={0.5} value={rate} onChange={(e) => setRate(e.target.value)} placeholder={String(defaultRate)} aria-label="Commission %" /></span>
              <span className="text-sm">%</span>
              <Button variant="outline" className="h-9" disabled={!!busy} onClick={() => patch({ commission: rate === "" ? null : Number(rate) }, "Commission saved.", "rate")}>
                Save
              </Button>
            </div>
          </div>
          <div className="rounded-lg border border-aura-line p-4">
            <p className="text-sm font-semibold text-aura-ink">Sign-in</p>
            <p className="text-xs text-aura-muted">Forgot their password? Make a new one and send it to them.</p>
            {temp ? (
              <p className="mt-2 flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 font-mono text-sm">
                {temp}
                <button onClick={() => navigator.clipboard?.writeText(temp)} aria-label="Copy password" className="text-aura-emerald">
                  <Copy className="h-4 w-4" />
                </button>
              </p>
            ) : (
              <Button
                variant="outline"
                className="mt-2 h-9"
                disabled={!!busy}
                onClick={async () => {
                  const d = await patch({ resetPassword: true }, "New password made. Share it with the seller.", "pw");
                  if (d?.tempPassword) setTemp(d.tempPassword);
                }}
              >
                Make a new password
              </Button>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-aura-line p-4">
          <div className="grid gap-3 text-sm sm:grid-cols-4">
            <Money label="Sales" v={s.earnings.sales} />
            <Money label="Delivered" v={s.earnings.delivered} />
            <Money label={`Commission`} v={s.earnings.commission} />
            <Money label="To pay now" v={s.earnings.balance} strong />
          </div>
          <p className="mt-3 text-sm font-semibold text-aura-ink">Record a payout</p>
          <p className="text-xs text-aura-muted">Pay by bank transfer / UPI first, then record it here so the seller sees it.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <input className={`${inputCls} h-9`} type="number" min={0} placeholder="₹ amount" value={payout.amount} onChange={(e) => setPayout({ ...payout, amount: e.target.value })} aria-label="Amount" />
            <input className={`${inputCls} h-9`} placeholder="Bank / UPI reference" value={payout.reference} onChange={(e) => setPayout({ ...payout, reference: e.target.value })} maxLength={80} aria-label="Reference" />
            <input className={`${inputCls} h-9`} placeholder="Note (optional)" value={payout.note} onChange={(e) => setPayout({ ...payout, note: e.target.value })} maxLength={200} aria-label="Note" />
            <Button
              className="h-9"
              disabled={!!busy || !(Number(payout.amount) > 0)}
              onClick={async () => {
                if (await patch({ payout: { ...payout, amount: Number(payout.amount) } }, "Payout recorded.", "payout")) setPayout({ amount: "", reference: "", note: "" });
              }}
            >
              Record
            </Button>
          </div>
          {s.payouts.length > 0 && (
            <ul className="mt-3 divide-y divide-aura-line text-sm">
              {s.payouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {new Date(p.at).toLocaleDateString("en-IN")} · {p.reference || "no reference"}
                    {p.note ? ` · ${p.note}` : ""}
                  </span>
                  <span className="flex items-center gap-2">
                    <b>{formatPrice(p.amount)}</b>
                    <button onClick={() => patch({ removePayout: p.id }, "Payout removed.", "rm")} aria-label="Remove payout" className="text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

function Info({ label, span, children }: { label: string; span?: boolean; children: ReactNode }) {
  return (
    <div className={span ? "sm:col-span-2" : ""}>
      <p className="text-xs font-semibold uppercase tracking-wide text-aura-muted">{label}</p>
      <p className="mt-0.5 text-aura-ink">{children}</p>
    </div>
  );
}

function Money({ label, v, strong }: { label: string; v: number; strong?: boolean }) {
  return (
    <div>
      <p className="text-xs text-aura-muted">{label}</p>
      <p className={strong ? "text-lg font-bold text-aura-ink" : "font-semibold text-aura-ink"}>{formatPrice(v)}</p>
    </div>
  );
}

/** The banner at the top of every seller's dashboard */
function BannerEditor() {
  const { content, update, library } = useAdmin();
  const b = content.sellerBanner;
  const set = (patch: Partial<typeof b>) => update((d) => void Object.assign(d.sellerBanner, patch));
  return (
    <section className="rounded-xl border border-black/5 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-aura-ink">Seller dashboard banner</p>
          <p className="text-xs text-aura-muted">Shown at the top of every seller&rsquo;s dashboard. Wide pictures or illustrations work best (about 1440 × 880).</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="text-xs font-semibold text-aura-emerald hover:underline" onClick={() => set({ ...DEFAULT_SELLER_BANNER })}>
            Use the default
          </button>
          <Toggle label="Show seller banner" checked={b.active} onChange={(v) => set({ active: v })} onLabel="Shown" offLabel="Hidden" />
        </div>
      </div>
      <div className={`mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] ${b.active ? "" : "opacity-60"}`}>
        <div className="space-y-3">
          <Field label="Heading">
            <input className={inputCls} value={b.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} />
          </Field>
          <Field label="Text">
            <textarea className={`${inputCls} h-20 py-2`} value={b.text} onChange={(e) => set({ text: e.target.value })} maxLength={240} />
          </Field>
          <Field label="Button" hint="Opens the seller's products. Leave empty for no button.">
            <input className={inputCls} value={b.cta} onChange={(e) => set({ cta: e.target.value })} maxLength={30} />
          </Field>
          <div className="max-w-[240px]">
            <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Picture</span>
            <ImageDrop value={b.image} onChange={(v) => set({ image: v })} category="" library={library} className="aspect-[16/10]" label="Banner picture" />
          </div>
        </div>
        {/* preview, as sellers see it */}
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-aura-muted">Preview</p>
          <div className="grid overflow-hidden rounded-2xl bg-gradient-to-br from-[#efe7ff] via-[#f7f2ff] to-[#fff4d6] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="flex flex-col justify-center gap-2 p-5">
              <p className="text-lg font-bold leading-tight text-aura-ink">{b.title}</p>
              <p className="text-xs leading-5 text-aura-ink/75">{b.text}</p>
              {b.cta && <span className="mt-1 inline-flex h-8 w-fit items-center rounded-lg bg-aura-emerald px-3 text-xs font-semibold text-white">{b.cta}</span>}
            </div>
            {b.image && (
              <div className="relative h-36 sm:h-auto sm:min-h-[170px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.image} alt="" className="absolute inset-0 h-full w-full object-contain object-bottom p-2 sm:object-right" />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The "how it works" picture on the public Sell on EVERSELL page */
function SellGuideEditor() {
  const { content, update, library } = useAdmin();
  const g = content.sellGuide;
  const set = (patch: Partial<typeof g>) => update((d) => void Object.assign(d.sellGuide, patch));
  return (
    <section className="rounded-xl border border-black/5 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-aura-ink">&ldquo;Sell on EVERSELL&rdquo; page picture</p>
          <p className="text-xs text-aura-muted">
            Shown under the heading on the{" "}
            <a href="/sell" target="_blank" rel="noreferrer" className="font-semibold text-aura-emerald hover:underline">
              sell page
            </a>
            , in place of the four step boxes. Turn it off to show the step boxes again.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="text-xs font-semibold text-aura-emerald hover:underline" onClick={() => set({ ...DEFAULT_SELL_GUIDE })}>
            Use the default
          </button>
          <Toggle label="Show sell page picture" checked={g.active} onChange={(v) => set({ active: v })} onLabel="Shown" offLabel="Hidden" />
        </div>
      </div>
      <div className={`mt-4 grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] ${g.active ? "" : "opacity-60"}`}>
        <div>
          <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Computer picture</span>
          <ImageDrop value={g.image} onChange={(v) => set({ image: v })} category="" library={library} className="aspect-[16/5]" label="Sell page picture" />
          <p className="mt-1 text-xs text-aura-muted">Wide, about 1600 × 500.</p>
        </div>
        <div className="max-w-[200px]">
          <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Phone picture</span>
          <ImageDrop value={g.mobileImage} onChange={(v) => set({ mobileImage: v })} category="" library={library} className="aspect-[3/5]" label="Sell page phone picture" />
          <p className="mt-1 text-xs text-aura-muted">Tall, about 720 × 1200. Leave empty to use the computer picture.</p>
        </div>
      </div>
      <div className="mt-4">
        <Field label="What the picture says" hint="Read out to shoppers who use a screen reader.">
          <input className={inputCls} value={g.alt} onChange={(e) => set({ alt: e.target.value })} maxLength={300} />
        </Field>
      </div>
    </section>
  );
}

/** The banner at the very top of the public Sell on EVERSELL page */
function SellTopBannerEditor() {
  const { content, update, library } = useAdmin();
  const b = content.sellBanner;
  const set = (patch: Partial<typeof b>) => update((d) => void Object.assign(d.sellBanner, patch));
  return (
    <section className="rounded-xl border border-black/5 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-aura-ink">&ldquo;Sell on EVERSELL&rdquo; page top banner</p>
          <p className="text-xs text-aura-muted">
            Shown at the very top of the{" "}
            <a href="/sell" target="_blank" rel="noreferrer" className="font-semibold text-aura-emerald hover:underline">
              sell page
            </a>
            , above &ldquo;For sellers&rdquo;. Use it for offers or news for sellers.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="text-xs font-semibold text-aura-emerald hover:underline" onClick={() => set({ ...DEFAULT_SELL_BANNER })}>
            Use the default
          </button>
          <Toggle label="Show sell page top banner" checked={b.active} onChange={(v) => set({ active: v })} onLabel="Shown" offLabel="Hidden" />
        </div>
      </div>
      <div className={`mt-4 grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] ${b.active ? "" : "opacity-60"}`}>
        <div>
          <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Computer picture</span>
          <ImageDrop value={b.image} onChange={(v) => set({ image: v })} category="" library={library} className="aspect-[4/1]" label="Sell page top banner" />
          <p className="mt-1 text-xs text-aura-muted">Wide, about 1600 × 420.</p>
        </div>
        <div className="max-w-[220px]">
          <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Phone picture</span>
          <ImageDrop value={b.mobileImage} onChange={(v) => set({ mobileImage: v })} category="" library={library} className="aspect-[9/8]" label="Sell page top banner for phones" />
          <p className="mt-1 text-xs text-aura-muted">About 720 × 640. Leave empty to use the computer picture.</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label="Link when clicked" hint={<>&ldquo;#apply&rdquo; scrolls to the seller form. A page like /products, or a full https:// link, also works. Leave empty for no link.</>}>
          <input className={inputCls} value={b.link} onChange={(e) => set({ link: e.target.value })} maxLength={300} placeholder="#apply" />
        </Field>
        <Field label="What the banner says" hint="Read out to shoppers who use a screen reader.">
          <input className={inputCls} value={b.alt} onChange={(e) => set({ alt: e.target.value })} maxLength={300} />
        </Field>
      </div>
    </section>
  );
}

/** The notice bar at the top of every seller's dashboard */
function NoticeEditor() {
  const { content, update } = useAdmin();
  const n = content.sellerNotice;
  const set = (patch: Partial<typeof n>) => update((d) => void Object.assign(d.sellerNotice, patch));
  return (
    <section className="rounded-xl border border-black/5 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-aura-ink">Notice to sellers</p>
          <p className="text-xs text-aura-muted">A yellow bar at the top of every seller&rsquo;s dashboard, on every page of it. &#123;commission&#125; shows the seller&rsquo;s commission, e.g. 2%.</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="text-xs font-semibold text-aura-emerald hover:underline" onClick={() => set({ ...DEFAULT_SELLER_NOTICE })}>
            Use the default
          </button>
          <Toggle label="Show notice to sellers" checked={n.active} onChange={(v) => set({ active: v })} onLabel="Shown" offLabel="Hidden" />
        </div>
      </div>
      <textarea className={`${inputCls} mt-3 h-20 py-2 ${n.active ? "" : "opacity-60"}`} value={n.text} onChange={(e) => set({ text: e.target.value })} maxLength={400} aria-label="Notice text" />
    </section>
  );
}
