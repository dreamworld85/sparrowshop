"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Boxes,
  ClipboardList,
  ExternalLink,
  Eye,
  Hourglass,
  Info,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Package,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Truck,
  User,
  Wallet,
} from "lucide-react";
import Logo, { logoFor } from "@/components/Logo";
import SmartImage from "@/components/SmartImage";
import { Button, Field, Modal, inputCls } from "@/components/admin/ui";
import ListingEditor from "@/components/seller/ListingEditor";
import ProductPreview from "@/components/seller/ProductPreview";
import { INDIAN_STATES, formatPrice, hasVariants, type Product } from "@/data/products";
import type { Appearance } from "@/data/theme";
import { ORDER_STATUS_LABEL } from "@/data/orders";
import { LISTING_STATUS_LABEL, SELLER_STATUS_LABEL, shopPrice, type FulfilStatus, type Listing, type SellerOrder } from "@/data/sellers";
import type { SellerDashboard } from "@/lib/seller-data";

type Tab = "overview" | "products" | "inventory" | "orders" | "earnings" | "profile";
const TABS: { id: Tab; label: string; icon: typeof Package }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: Package },
  { id: "inventory", label: "Inventory", icon: Boxes },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "earnings", label: "Earnings", icon: Wallet },
  { id: "profile", label: "Profile", icon: User },
];

const fmtDate = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** An order still has work for the seller while some of their items aren't delivered */
const toShip = (o: SellerOrder) =>
  ["placed", "confirmed", "packed", "shipped"].includes(o.status) && o.lines.some((l) => l.fulfil?.status !== "delivered" && l.fulfil?.status !== "shipped");

export default function SellerApp({ initial, appearance, brandName }: { initial: SellerDashboard; appearance: Appearance; brandName: string }) {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState<Tab>("overview");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as Tab;
      setTab(TABS.some((t) => t.id === h) ? h : "overview");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (t: Tab) => {
    window.location.hash = t;
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const refresh = useCallback(async () => {
    const r = await fetch("/api/seller/me", { cache: "no-store" }).catch(() => null);
    if (r?.status === 401) window.location.href = "/seller/login";
    if (r?.ok) setData(await r.json());
  }, []);
  const say = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(""), 3500);
  }, []);

  const signOut = async () => {
    await fetch("/api/seller/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/seller/login";
  };

  const s = data.seller;
  const approved = s.status === "approved";
  const openOrders = data.orders.filter(toShip).length;
  const pending = data.listings.filter((l) => l.status === "pending").length;

  return (
    <div className="min-h-screen bg-[#F4F3EF]">
      <header className="sticky top-0 z-40 bg-aura-deep text-white shadow-sm">
        <div className="flex h-16 items-center gap-3 px-4 lg:px-6">
          <Logo showTagline={false} href="/" {...logoFor(appearance, "header")} height={Math.min(appearance.headerLogoHeight, 44)} />
          <span className="rounded-md bg-white/10 px-2 py-1 text-xs font-semibold text-white/85">Seller</span>
          <span className="hidden truncate text-sm font-semibold sm:inline">{s.storeName}</span>
          <div className="ml-auto flex items-center gap-1">
            <a href="/" target="_blank" rel="noreferrer" className="hidden h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white/85 hover:bg-white/10 sm:inline-flex">
              View shop <ExternalLink className="h-4 w-4" />
            </a>
            <button onClick={signOut} className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white/85 hover:bg-white/10">
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
        {approved && (
          <nav className="flex gap-1 overflow-x-auto px-2 lg:hidden">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => go(t.id)} className={`shrink-0 px-3 py-2.5 text-sm font-semibold ${tab === t.id ? "text-white shadow-[inset_0_-3px_0_var(--color-aura-terracotta)]" : "text-white/65"}`}>
                {t.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {!approved ? (
        <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
          <SellerNotice notice={data.notice} rate={data.commission} />
          <SellerBanner banner={data.banner} />
          <StatusCard status={s.status} note={s.statusNote} brandName={brandName} />
          <ProfileView data={data} onSaved={(m) => (say(m), refresh())} />
        </main>
      ) : (
        <div className="mx-auto flex max-w-[1400px] gap-6 px-4 py-6 lg:px-6">
          <aside className="sticky top-20 hidden h-fit w-56 shrink-0 lg:block">
            <nav className="space-y-1">
              {TABS.map((t) => {
                const n = t.id === "orders" ? openOrders : t.id === "products" ? pending : 0;
                return (
                  <button
                    key={t.id}
                    onClick={() => go(t.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${tab === t.id ? "bg-aura-emerald/10 text-aura-emerald" : "text-aura-ink hover:bg-black/5"}`}
                  >
                    <t.icon className="h-4 w-4" /> {t.label}
                    {n > 0 && <span className="ml-auto rounded-full bg-aura-terracotta px-2 text-xs text-white">{n}</span>}
                  </button>
                );
              })}
            </nav>
            <p className="mt-6 rounded-lg bg-white p-3 text-xs leading-5 text-aura-muted">
              EVERSELL commission: <b className="text-aura-ink">{data.commission}%</b>, added on top of your price. You get your full price.
            </p>
          </aside>
          <main className="min-w-0 flex-1">
            <SellerNotice notice={data.notice} rate={data.commission} className="mb-5" />
            {tab === "overview" && <OverviewView data={data} go={go} />}
            {tab === "products" && <ProductsView data={data} refresh={refresh} say={say} />}
            {tab === "inventory" && <InventoryView data={data} refresh={refresh} say={say} />}
            {tab === "orders" && <OrdersView data={data} refresh={refresh} say={say} />}
            {tab === "earnings" && <EarningsView data={data} />}
            {tab === "profile" && <ProfileView data={data} onSaved={(m) => (say(m), refresh())} />}
          </main>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-[95] -translate-x-1/2 rounded-full bg-aura-deep px-5 py-2.5 text-sm font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StatusCard({ status, note, brandName }: { status: SellerDashboard["seller"]["status"]; note?: string; brandName: string }) {
  const tone = status === "pending" ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-800";
  return (
    <div className={`rounded-xl p-6 ${tone}`}>
      <p className="flex items-center gap-2 text-lg font-bold">
        <Hourglass className="h-5 w-5" /> {SELLER_STATUS_LABEL[status]}
      </p>
      <p className="mt-2 text-sm leading-6">
        {status === "pending"
          ? `Thanks for applying. ${brandName} is checking your details. Once you're approved you can add products here. Check that your details below are right.`
          : status === "suspended"
            ? `Your products are off the shop for now. Please contact ${brandName}.`
            : `Your application wasn't approved.`}
      </p>
      {note && <p className="mt-2 text-sm font-semibold">Note from {brandName}: {note}</p>}
    </div>
  );
}

function Stat({ label, value, sub, onClick }: { label: string; value: string | number; sub?: string; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="rounded-xl border border-black/5 bg-white p-4 text-left transition enabled:hover:border-aura-emerald/40">
      <p className="text-xs font-semibold uppercase tracking-wide text-aura-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold text-aura-ink">{value}</p>
      {sub && <p className="text-xs text-aura-muted">{sub}</p>}
    </button>
  );
}

/** The notice bar set in Admin → Sellers, e.g. about GST in prices */
function SellerNotice({ notice, rate, className = "" }: { notice: SellerDashboard["notice"]; rate: number; className?: string }) {
  if (!notice.active || !notice.text) return null;
  return (
    <div role="note" className={`flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950 ${className}`}>
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <p>{notice.text.split("{commission}").join(`${rate}%`)}</p>
    </div>
  );
}

/** The banner set in Admin → Sellers */
function SellerBanner({ banner, onCta }: { banner: SellerDashboard["banner"]; onCta?: () => void }) {
  if (!banner.active) return null;
  return (
    <section className="relative grid overflow-hidden rounded-2xl bg-gradient-to-br from-[#efe7ff] via-[#f7f2ff] to-[#fff4d6] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="relative z-10 flex flex-col justify-center gap-3 p-6 sm:p-8">
        {banner.title && <h2 className="text-2xl font-bold leading-tight text-aura-ink sm:text-3xl">{banner.title}</h2>}
        {banner.text && <p className="max-w-md text-sm leading-6 text-aura-ink/75 sm:text-base">{banner.text}</p>}
        {onCta && banner.cta && (
          <div>
            <Button onClick={onCta} className="mt-1">
              <Plus className="h-4 w-4" /> {banner.cta}
            </Button>
          </div>
        )}
      </div>
      {banner.image && (
        <div className="relative h-44 sm:h-auto sm:min-h-[220px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={banner.image} alt="" className="absolute inset-0 h-full w-full object-contain object-bottom p-3 sm:object-right" />
        </div>
      )}
    </section>
  );
}

function OverviewView({ data, go }: { data: SellerDashboard; go: (t: Tab) => void }) {
  const live = data.listings.filter((l) => l.live && !l.paused).length;
  const pending = data.listings.filter((l) => l.status === "pending").length;
  const fix = data.listings.filter((l) => l.status === "rejected");
  const open = data.orders.filter(toShip);
  const low = lowStock(data);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Hi, {data.seller.name.split(" ")[0]}</h1>
        <p className="text-sm text-aura-muted">Here&rsquo;s how {data.seller.storeName} is doing.</p>
      </div>
      <SellerBanner banner={data.banner} onCta={() => go("products")} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Orders to ship" value={open.length} onClick={() => go("orders")} />
        <Stat label="Live products" value={live} sub={pending ? `${pending} waiting for review` : undefined} onClick={() => go("products")} />
        <Stat label="Sales" value={formatPrice(data.earnings.sales)} sub={`${data.earnings.items} items sold`} onClick={() => go("earnings")} />
        <Stat label="To be paid to you" value={formatPrice(data.earnings.balance)} sub="for delivered orders" onClick={() => go("earnings")} />
      </div>
      {fix.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="font-semibold text-amber-900">{fix.length} product{fix.length === 1 ? " needs" : "s need"} changes</p>
          <ul className="mt-2 space-y-1 text-sm text-amber-900">
            {fix.slice(0, 5).map((l) => (
              <li key={l.id}>
                <b>{l.draft.title}</b>: {l.reviewNote}
              </li>
            ))}
          </ul>
          <Button variant="outline" className="mt-3" onClick={() => go("products")}>
            Open products
          </Button>
        </section>
      )}
      {low.length > 0 && (
        <section className="rounded-xl bg-white p-4">
          <p className="font-semibold text-aura-ink">Running low</p>
          <ul className="mt-2 divide-y divide-aura-line text-sm">
            {low.slice(0, 6).map((r) => (
              <li key={r.key} className="flex justify-between py-2">
                <span>{r.label}</span>
                <span className={r.qty === 0 ? "font-semibold text-red-600" : "font-semibold text-amber-700"}>{r.qty === 0 ? "Sold out" : `${r.qty} left`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data.listings.length === 0 && (
        <section className="rounded-xl bg-white p-8 text-center">
          <Package className="mx-auto h-10 w-10 text-aura-emerald" />
          <p className="mt-2 font-semibold text-aura-ink">Add your first product</p>
          <p className="text-sm text-aura-muted">It goes live on the shop once we&rsquo;ve checked it.</p>
          <Button className="mt-4" onClick={() => go("products")}>
            <Plus className="h-4 w-4" /> Add a product
          </Button>
        </section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

const stockRows = (p: Product, stock: Record<string, number>) =>
  hasVariants(p) ? p.variants.map((v) => ({ key: v.id, label: `${p.title} · ${v.values.join(" / ")}`, qty: stock[v.id] ?? 0 })) : [{ key: p.id, label: p.title, qty: stock[p.id] ?? 0 }];
const totalStock = (p: Product, stock: Record<string, number>) => stockRows(p, stock).reduce((a, r) => a + r.qty, 0);
const lowStock = (d: SellerDashboard) => d.listings.filter((l) => l.live && !l.paused).flatMap((l) => stockRows(l.live!, d.stock)).filter((r) => r.qty < 5);

function statusChip(l: Listing) {
  if (l.paused) return { text: "Paused", cls: "bg-black/5 text-aura-muted" };
  if (l.live && l.status === "pending") return { text: "Live · changes in review", cls: "bg-emerald-50 text-emerald-700" };
  if (l.live && l.status === "draft") return { text: "Live · unsent changes", cls: "bg-emerald-50 text-emerald-700" };
  if (l.live && l.status === "rejected") return { text: "Live · changes needed", cls: "bg-amber-50 text-amber-800" };
  const cls = { approved: "bg-emerald-50 text-emerald-700", pending: "bg-sky-50 text-sky-800", rejected: "bg-amber-50 text-amber-800", draft: "bg-black/5 text-aura-muted" }[l.status];
  return { text: LISTING_STATUS_LABEL[l.status], cls };
}

function ProductsView({ data, refresh, say }: { data: SellerDashboard; refresh: () => Promise<void>; say: (m: string) => void }) {
  const [editing, setEditing] = useState<Listing | null | "new">(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "live" | "review" | "fix" | "draft">("all");
  const [confirmDel, setConfirmDel] = useState<Listing | null>(null);
  const [previewing, setPreviewing] = useState<Listing | null>(null);
  const cat = useMemo(() => new Map(data.categories.map((c) => [c.id, c.label])), [data.categories]);
  const list = data.listings.filter((l) => {
    const t = q.trim().toLowerCase();
    if (t && !l.draft.title.toLowerCase().includes(t)) return false;
    if (filter === "live") return !!l.live && !l.paused;
    if (filter === "review") return l.status === "pending";
    if (filter === "fix") return l.status === "rejected";
    if (filter === "draft") return l.status === "draft";
    return true;
  });

  const patch = async (l: Listing, body: object, msg: string) => {
    const r = await fetch(`/api/seller/listings/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r?.ok) return say(r ? (await r.json().catch(() => ({}))).error || "Couldn't save." : "Couldn't reach the server.");
    say(msg);
    refresh();
  };
  const remove = async (l: Listing) => {
    const r = await fetch(`/api/seller/listings/${l.id}`, { method: "DELETE" }).catch(() => null);
    setConfirmDel(null);
    if (!r?.ok) return say("Couldn't delete.");
    say("Product deleted.");
    refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-aura-ink">Products</h1>
          <p className="text-sm text-aura-muted">New products and content changes are checked by us before they go live.</p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> Add product
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-aura-muted" />
          <input className={`${inputCls} h-10 pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your products" aria-label="Search products" />
        </label>
        {(
          [
            ["all", "All"],
            ["live", "Live"],
            ["review", "In review"],
            ["fix", "Changes needed"],
            ["draft", "Drafts"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === id ? "bg-aura-emerald text-white" : "bg-white text-aura-ink hover:bg-black/5"}`}>
            {label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-lg bg-white px-5 py-10 text-center text-sm text-aura-muted">{data.listings.length ? "No products match." : "No products yet. Add your first one."}</p>
      ) : (
        <ul className="divide-y divide-aura-line overflow-hidden rounded-xl border border-black/5 bg-white">
          {list.map((l) => {
            const p = l.live ?? l.draft;
            const chip = statusChip(l);
            const price = hasVariants(p) ? Math.min(...p.variants.map((v) => v.price)) : p.price;
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-3 px-3 py-3 sm:flex-nowrap">
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-aura-canvas">
                  <SmartImage src={l.draft.image} alt="" category={l.draft.category} className="h-full w-full" />
                </span>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate font-semibold text-aura-ink">{l.draft.title || "Untitled product"}</p>
                  <p className="text-xs text-aura-muted">
                    {l.draft.suggestedCategory ? `New category asked: ${[l.draft.suggestedCategory.main, l.draft.suggestedCategory.sub].filter(Boolean).join(" › ")}` : (cat.get(l.draft.category) ?? "No category")} · {hasVariants(p) ? "from " : ""}
                    {formatPrice(price)} (shop {formatPrice(shopPrice(price, data.commission, hasVariants(p) ? p.variants.find((v) => v.price === price)?.mrp : p.mrp))}) · {totalStock(l.draft, data.stock)} in stock
                  </p>
                  {l.status === "rejected" && l.reviewNote && <p className="mt-1 text-xs font-medium text-amber-800">Changes needed: {l.reviewNote}</p>}
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${chip.cls}`}>{chip.text}</span>
                <div className="ml-auto flex shrink-0 items-center gap-1">
                  <button onClick={() => setPreviewing(l)} aria-label="Preview" title="See how shoppers will see it" className="grid h-9 w-9 place-items-center rounded-lg text-aura-muted hover:bg-black/5 hover:text-aura-ink">
                    <Eye className="h-4 w-4" />
                  </button>
                  <Button variant="outline" className="h-9" onClick={() => setEditing(l)}>
                    <Pencil className="h-4 w-4" /> Edit
                  </Button>
                  {(l.status === "draft" || l.status === "rejected") && (
                    <Button variant="outline" className="h-9" onClick={() => patch(l, { submit: true }, "Sent for review.")}>
                      Send for review
                    </Button>
                  )}
                  {l.live && (
                    <button
                      onClick={() => patch(l, { paused: !l.paused }, l.paused ? "Back on the shop." : "Paused: hidden from the shop.")}
                      aria-label={l.paused ? "Resume" : "Pause"}
                      title={l.paused ? "Put back on the shop" : "Hide from the shop for now"}
                      className="grid h-9 w-9 place-items-center rounded-lg text-aura-muted hover:bg-black/5 hover:text-aura-ink"
                    >
                      {l.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    </button>
                  )}
                  <button onClick={() => setConfirmDel(l)} aria-label="Delete" title="Delete" className="grid h-9 w-9 place-items-center rounded-lg text-red-600 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <ListingEditor
          listing={editing === "new" ? null : editing}
          categories={data.categories}
          stock={data.stock}
          commission={data.commission}
          storeName={data.seller.storeName}
          onClose={() => setEditing(null)}
          onSaved={(m) => {
            setEditing(null);
            say(m);
            refresh();
          }}
        />
      )}
      {previewing && (
        <ProductPreview
          product={previewing.draft}
          rate={data.commission}
          storeName={data.seller.storeName}
          categoryLabel={previewing.draft.suggestedCategory ? [previewing.draft.suggestedCategory.main, previewing.draft.suggestedCategory.sub].filter(Boolean).join(" › ") : cat.get(previewing.draft.category)}
          onClose={() => setPreviewing(null)}
        />
      )}
      {confirmDel && (
        <Modal
          title="Delete this product?"
          onClose={() => setConfirmDel(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setConfirmDel(null)}>
                Keep it
              </Button>
              <Button variant="accent" onClick={() => remove(confirmDel)}>
                Delete
              </Button>
            </>
          }
        >
          <p className="text-sm text-aura-ink">
            &ldquo;{confirmDel.draft.title}&rdquo; will be removed from the shop and your list. Past orders aren&rsquo;t affected. To hide it for a while instead, use
            Pause.
          </p>
        </Modal>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

function InventoryView({ data, refresh, say }: { data: SellerDashboard; refresh: () => Promise<void>; say: (m: string) => void }) {
  const rows = useMemo(() => data.listings.flatMap((l) => stockRows(l.live ?? l.draft, data.stock).map((r) => ({ ...r, listing: l }))), [data]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const changed = Object.entries(edits).filter(([k, v]) => String(data.stock[k] ?? 0) !== v);
  const save = async () => {
    setBusy(true);
    const r = await fetch("/api/seller/stock", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stock: Object.fromEntries(changed.map(([k, v]) => [k, Math.max(0, Math.round(Number(v)) || 0)])) }),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return say("Couldn't save the stock.");
    setEdits({});
    say("Stock saved.");
    refresh();
  };
  const shown = rows.filter((r) => !q.trim() || r.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-aura-ink">Inventory</h1>
          <p className="text-sm text-aura-muted">Stock goes down by itself when customers order, and back up if an order is cancelled.</p>
        </div>
        <Button onClick={save} disabled={!changed.length || busy}>
          {busy && <LoaderCircle className="h-4 w-4 animate-spin" />} Save {changed.length ? `${changed.length} change${changed.length === 1 ? "" : "s"}` : "stock"}
        </Button>
      </div>
      <label className="relative block max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-aura-muted" />
        <input className={`${inputCls} h-10 pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search stock" />
      </label>
      {shown.length === 0 ? (
        <p className="rounded-lg bg-white px-5 py-10 text-center text-sm text-aura-muted">No products yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-black/5 bg-white">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="border-b border-aura-line text-left text-xs text-aura-muted">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Product</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">In stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aura-line">
              {shown.map((r) => {
                const v = edits[r.key] ?? String(r.qty);
                const n = Number(v);
                return (
                  <tr key={r.key}>
                    <td className="px-4 py-2.5 font-medium text-aura-ink">{r.label}</td>
                    <td className="px-4 py-2.5 text-xs text-aura-muted">{statusChip(r.listing).text}</td>
                    <td className="px-4 py-2 text-right">
                      <span className="ml-auto block w-24">
                      <input
                        type="number"
                        min={0}
                        value={v}
                        onChange={(e) => setEdits({ ...edits, [r.key]: e.target.value })}
                        aria-label={`Stock of ${r.label}`}
                        className={`${inputCls} h-9 text-right ${n === 0 ? "border-red-300 text-red-600" : n < 5 ? "border-amber-300" : ""}`}
                      />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

const FULFIL_LABEL: Record<FulfilStatus, string> = { packed: "Packed", shipped: "Shipped", delivered: "Delivered" };

function OrdersView({ data, refresh, say }: { data: SellerDashboard; refresh: () => Promise<void>; say: (m: string) => void }) {
  const [filter, setFilter] = useState<"open" | "shipped" | "done" | "all">("open");
  const [shipping, setShipping] = useState<SellerOrder | null>(null);
  const list = data.orders.filter((o) => {
    if (filter === "open") return toShip(o);
    if (filter === "shipped") return o.lines.every((l) => l.fulfil?.status === "shipped") && o.status !== "delivered";
    if (filter === "done") return o.status === "delivered" || o.lines.every((l) => l.fulfil?.status === "delivered");
    return true;
  });
  const update = async (o: SellerOrder, status: FulfilStatus, extra: object = {}) => {
    const r = await fetch(`/api/seller/orders/${o.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, ...extra }) }).catch(() => null);
    if (!r?.ok) {
      say(r ? (await r.json().catch(() => ({}))).error || "Couldn't update." : "Couldn't reach the server.");
      return false;
    }
    say(`Marked ${FULFIL_LABEL[status].toLowerCase()}.`);
    refresh();
    return true;
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Orders</h1>
        <p className="text-sm text-aura-muted">Only your items are shown. Pack them, ship them to the address below and mark each step here: the customer is told automatically.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["open", "To ship"],
            ["shipped", "Shipped"],
            ["done", "Delivered"],
            ["all", "All"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === id ? "bg-aura-emerald text-white" : "bg-white text-aura-ink hover:bg-black/5"}`}>
            {label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="rounded-lg bg-white px-5 py-10 text-center text-sm text-aura-muted">No orders here.</p>
      ) : (
        <ul className="space-y-3">
          {list.map((o) => {
            const active = ["placed", "confirmed", "packed", "shipped"].includes(o.status);
            const step = o.lines.every((l) => l.fulfil?.status === "delivered")
              ? "delivered"
              : o.lines.every((l) => l.fulfil?.status === "shipped" || l.fulfil?.status === "delivered")
                ? "shipped"
                : o.lines.every((l) => l.fulfil)
                  ? "packed"
                  : "";
            return (
              <li key={o.id} className="rounded-xl border border-black/5 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-aura-ink">#{o.id}</p>
                    <p className="text-xs text-aura-muted">
                      {fmtDate(o.createdAt)} · {o.payment.method === "cod" ? "Cash on Delivery" : o.payment.status === "paid" ? "Paid online" : "Online payment"} ·{" "}
                      {ORDER_STATUS_LABEL[o.status]}
                    </p>
                  </div>
                  <p className="text-right text-sm">
                    <b className="text-aura-ink">{formatPrice(o.total)}</b>
                    <span className="block text-xs text-aura-muted">You get {formatPrice(o.lines.reduce((a, l) => a + l.net, 0))}</span>
                  </p>
                </div>
                <ul className="mt-3 divide-y divide-aura-line rounded-lg bg-aura-canvas/60">
                  {o.lines.map((l) => (
                    <li key={l.index} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-white">
                        <SmartImage src={l.image} alt="" category="" className="h-full w-full" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-aura-ink">{l.title}</span>
                        <span className="text-xs text-aura-muted">
                          {l.variantLabel ? `${l.variantLabel} · ` : ""}Qty {l.qty} · {formatPrice(l.price)} each
                          {l.yourPrice !== undefined && l.yourPrice !== l.price ? ` (you get ${formatPrice(l.yourPrice)})` : ""}
                          {l.sku ? ` · SKU ${l.sku}` : ""}
                        </span>
                      </span>
                      {l.fulfil && (
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          {FULFIL_LABEL[l.fulfil.status]}
                          {l.fulfil.number ? ` · ${l.fulfil.courier} ${l.fulfil.number}` : ""}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <div className="text-aura-ink">
                    <p className="text-xs font-semibold uppercase tracking-wide text-aura-muted">Ship to</p>
                    <p className="font-semibold">
                      {o.address.name} · {o.address.phone || o.customer.phone}
                    </p>
                    <p className="text-aura-muted">
                      {[o.address.line1, o.address.line2, o.address.landmark, o.address.city, o.address.state].filter(Boolean).join(", ")} – {o.address.pincode}
                    </p>
                  </div>
                  {active && (
                    <div className="flex flex-wrap gap-2">
                      {!step && (
                        <Button variant="outline" onClick={() => update(o, "packed")}>
                          Mark packed
                        </Button>
                      )}
                      {step !== "shipped" && step !== "delivered" && (
                        <Button onClick={() => setShipping(o)}>
                          <Truck className="h-4 w-4" /> Mark shipped
                        </Button>
                      )}
                      {step === "shipped" && (
                        <Button onClick={() => update(o, "delivered")}>Mark delivered</Button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {shipping && <ShipModal order={shipping} onClose={() => setShipping(null)} onShip={async (t) => (await update(shipping, "shipped", t)) && setShipping(null)} />}
    </div>
  );
}

function ShipModal({ order, onClose, onShip }: { order: SellerOrder; onClose: () => void; onShip: (t: { courier: string; number: string; url: string }) => void }) {
  const [t, setT] = useState({ courier: "", number: "", url: "" });
  return (
    <Modal
      title={`Ship order #${order.id}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onShip(t)} disabled={!t.courier.trim() || !t.number.trim()}>
            <Truck className="h-4 w-4" /> Mark shipped
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Courier">
          <input className={inputCls} value={t.courier} onChange={(e) => setT({ ...t, courier: e.target.value })} placeholder="e.g. India Post, Delhivery, DTDC" maxLength={60} />
        </Field>
        <Field label="Tracking number">
          <input className={inputCls} value={t.number} onChange={(e) => setT({ ...t, number: e.target.value })} maxLength={60} />
        </Field>
        <Field label="Tracking link (optional)">
          <input className={inputCls} value={t.url} onChange={(e) => setT({ ...t, url: e.target.value })} placeholder="https://" maxLength={300} />
        </Field>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Earnings                                                            */
/* ------------------------------------------------------------------ */

function EarningsView({ data }: { data: SellerDashboard }) {
  const e = data.earnings;
  const delivered = data.orders.filter((o) => o.status === "delivered" || o.lines.every((l) => l.fulfil?.status === "delivered"));
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Earnings</h1>
        <p className="text-sm text-aura-muted">
          You earn your own selling price for each item once it is delivered. EVERSELL&rsquo;s {data.commission}% commission is added on top of your price, so shoppers pay it, not you. Payouts are sent to your bank account.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="All sales" value={formatPrice(e.sales)} sub="orders not cancelled" />
        <Stat label="Delivered" value={formatPrice(e.delivered)} sub={`commission ${formatPrice(e.commission)}`} />
        <Stat label="Paid to you" value={formatPrice(e.paid)} />
        <Stat label="Still to be paid" value={formatPrice(e.balance)} />
      </div>
      <section className="rounded-xl bg-white p-4">
        <p className="font-semibold text-aura-ink">Payouts</p>
        {data.seller.payouts.length === 0 ? (
          <p className="mt-1 text-sm text-aura-muted">No payouts yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-aura-line text-sm">
            {data.seller.payouts.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2">
                <span>
                  {fmtDate(p.at)}
                  {p.reference ? ` · Ref ${p.reference}` : ""}
                  {p.note ? ` · ${p.note}` : ""}
                </span>
                <b>{formatPrice(p.amount)}</b>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="overflow-x-auto rounded-xl bg-white">
        <p className="px-4 pt-4 font-semibold text-aura-ink">Delivered orders</p>
        {delivered.length === 0 ? (
          <p className="px-4 pb-4 pt-1 text-sm text-aura-muted">None yet.</p>
        ) : (
          <table className="mt-2 w-full min-w-[520px] text-sm">
            <thead className="border-b border-aura-line text-left text-xs text-aura-muted">
              <tr>
                <th className="px-4 py-2 font-semibold">Order</th>
                <th className="px-4 py-2 text-right font-semibold">Sale</th>
                <th className="px-4 py-2 text-right font-semibold">Commission</th>
                <th className="px-4 py-2 text-right font-semibold">You get</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aura-line">
              {delivered.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-2">
                    #{o.id} <span className="text-xs text-aura-muted">{fmtDate(o.createdAt)}</span>
                  </td>
                  <td className="px-4 py-2 text-right">{formatPrice(o.total)}</td>
                  <td className="px-4 py-2 text-right text-aura-muted">−{formatPrice(o.lines.reduce((a, l) => a + l.commission, 0))}</td>
                  <td className="px-4 py-2 text-right font-semibold">{formatPrice(o.lines.reduce((a, l) => a + l.net, 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

function ProfileView({ data, onSaved }: { data: SellerDashboard; onSaved: (m: string) => void }) {
  const s = data.seller;
  const [f, setF] = useState({ name: s.name, phone: s.phone, about: s.about, gstin: s.gstin, pan: s.pan, address: s.address, bank: s.bank });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (body: object, msg: string) => {
    setBusy(true);
    setError("");
    const r = await fetch("/api/seller/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r ? (await r.json().catch(() => ({}))).error || "Couldn't save." : "Couldn't reach the server.");
    onSaved(msg);
    return true;
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Profile</h1>
        <p className="text-sm text-aura-muted">
          {s.storeName} · {s.email}. To change the store name or email, contact us.
        </p>
      </div>
      <section className="grid gap-4 rounded-xl bg-white p-5 sm:grid-cols-2">
        <Field label="Contact person">
          <input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} />
        </Field>
        <Field label="Mobile">
          <input className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={14} />
        </Field>
        <Field label="About your business" className="sm:col-span-2">
          <textarea className={`${inputCls} h-20 py-2`} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} maxLength={1000} />
        </Field>
        <Field label="GSTIN">
          <input className={`${inputCls} uppercase`} value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value })} maxLength={15} />
        </Field>
        <Field label="PAN">
          <input className={`${inputCls} uppercase`} value={f.pan} onChange={(e) => setF({ ...f, pan: e.target.value })} maxLength={10} />
        </Field>
        <Field label="Pickup address" className="sm:col-span-2">
          <input className={inputCls} value={f.address.line1} onChange={(e) => setF({ ...f, address: { ...f.address, line1: e.target.value } })} maxLength={160} />
        </Field>
        <Field label="Address line 2" className="sm:col-span-2">
          <input className={inputCls} value={f.address.line2} onChange={(e) => setF({ ...f, address: { ...f.address, line2: e.target.value } })} maxLength={160} />
        </Field>
        <Field label="City">
          <input className={inputCls} value={f.address.city} onChange={(e) => setF({ ...f, address: { ...f.address, city: e.target.value } })} maxLength={60} />
        </Field>
        <Field label="Pincode">
          <input className={inputCls} value={f.address.pincode} onChange={(e) => setF({ ...f, address: { ...f.address, pincode: e.target.value } })} maxLength={6} />
        </Field>
        <Field label="State">
          <select className={inputCls} value={f.address.state} onChange={(e) => setF({ ...f, address: { ...f.address, state: e.target.value } })}>
            {INDIAN_STATES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <div />
        <Field label="Bank account holder">
          <input className={inputCls} value={f.bank.holder} onChange={(e) => setF({ ...f, bank: { ...f.bank, holder: e.target.value } })} maxLength={100} />
        </Field>
        <Field label="Account number">
          <input className={inputCls} value={f.bank.account} onChange={(e) => setF({ ...f, bank: { ...f.bank, account: e.target.value.replace(/\D/g, "") } })} maxLength={18} />
        </Field>
        <Field label="IFSC">
          <input className={`${inputCls} uppercase`} value={f.bank.ifsc} onChange={(e) => setF({ ...f, bank: { ...f.bank, ifsc: e.target.value } })} maxLength={11} />
        </Field>
        <Field label="UPI id">
          <input className={inputCls} value={f.bank.upi} onChange={(e) => setF({ ...f, bank: { ...f.bank, upi: e.target.value } })} maxLength={60} />
        </Field>
        {error && <p className="text-sm font-medium text-red-600 sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2">
          <Button onClick={() => save(f, "Profile saved.")} disabled={busy}>
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" />} Save profile
          </Button>
        </div>
      </section>
      <section className="grid gap-4 rounded-xl bg-white p-5 sm:grid-cols-2">
        <p className="font-semibold text-aura-ink sm:col-span-2">Change password</p>
        <Field label="Current password">
          <input className={inputCls} type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" />
        </Field>
        <Field label="New password">
          <input className={inputCls} type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} autoComplete="new-password" minLength={8} />
        </Field>
        <div className="sm:col-span-2">
          <Button
            variant="outline"
            disabled={busy || pw.newPassword.length < 8 || !pw.currentPassword}
            onClick={async () => (await save(pw, "Password changed.")) && setPw({ currentPassword: "", newPassword: "" })}
          >
            Change password
          </Button>
        </div>
      </section>
    </div>
  );
}
