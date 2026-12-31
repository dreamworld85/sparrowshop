"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  TriangleAlert,
  Check,
  CloudOff,
  ExternalLink,
  GalleryHorizontalEnd,
  LayoutDashboard,
  ListOrdered,
  MessageSquareQuote,
  LoaderCircle,
  LogOut,
  Package,
  Palette,
  FileText,
  ReceiptText,
  Settings2,
  Store,
  PackageCheck,
  Shapes,
  TicketPercent,
  Users,
} from "lucide-react";
import Logo, { logoFor } from "@/components/Logo";
import ThemeStyle from "@/components/ThemeStyle";
import type { Inventory, StoreContent } from "@/data/products";
import { AdminCtx, clone, type AdminValue, type ToastOpts, type Updater, type View } from "@/components/admin/AdminContext";
import { Button, Modal } from "@/components/admin/ui";
import Overview from "@/components/admin/Overview";
import ProductsView from "@/components/admin/ProductsView";
import ProductEditor from "@/components/admin/ProductEditor";
import SectionsView from "@/components/admin/SectionsView";
import CategoriesView from "@/components/admin/CategoriesView";
import BannersView from "@/components/admin/BannersView";
import OrdersView from "@/components/admin/OrdersView";
import CouponsView from "@/components/admin/CouponsView";
import CustomersView from "@/components/admin/CustomersView";
import SettingsView from "@/components/admin/SettingsView";
import AppearanceView from "@/components/admin/AppearanceView";
import PagesView from "@/components/admin/PagesView";
import TestimonialsView from "@/components/admin/TestimonialsView";
import SellersView from "@/components/admin/SellersView";
import SellerProductsView from "@/components/admin/SellerProductsView";

const NAV: { id: View; label: string; icon: typeof Package }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ReceiptText },
  { id: "products", label: "Products", icon: Package },
  { id: "sections", label: "Homepage sections", icon: ListOrdered },
  { id: "categories", label: "Categories", icon: Shapes },
  { id: "banners", label: "Banners", icon: GalleryHorizontalEnd },
  { id: "coupons", label: "Coupons", icon: TicketPercent },
  { id: "testimonials", label: "Testimonials", icon: MessageSquareQuote },
  { id: "customers", label: "Customers", icon: Users },
  { id: "sellers", label: "Sellers", icon: Store },
  { id: "sellerProducts", label: "Seller products", icon: PackageCheck },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "pages", label: "Policy pages", icon: FileText },
  { id: "settings", label: "Settings & payments", icon: Settings2 },
];

type SaveState = "saved" | "dirty" | "saving" | "error" | "conflict";
interface Toast {
  id: number;
  message: string;
  undo?: StoreContent;
  tone: "ok" | "error";
}
interface Ask {
  title: string;
  body: string;
  confirm: string;
  danger?: boolean;
  resolve: (v: boolean) => void;
}

const readView = (): View => {
  const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
  return NAV.some((n) => n.id === h) ? (h as View) : "overview";
};

export default function AdminApp({
  initial,
  initialRev,
  initialInventory,
  defaultPassword,
  razorpay,
  services,
}: {
  initial: StoreContent;
  /** Fingerprint of the saved catalogue this page was loaded with */
  initialRev: string;
  initialInventory: Inventory;
  defaultPassword: boolean;
  razorpay: AdminValue["razorpay"];
  services: AdminValue["services"];
}) {
  const [inventory, setInventory] = useState<Inventory>(initialInventory);
  const [stockSave, setStockSave] = useState<SaveState>("saved");
  const pendingStock = useRef<Inventory>({});
  const [pendingOrders, setPendingOrders] = useState(0);
  const [market, setMarket] = useState({ sellers: 0, products: 0 });
  const [content, setContent] = useState(initial);
  const [save, setSave] = useState<SaveState>("saved");
  const [view, setView] = useState<View>("overview");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [asking, setAsking] = useState<Ask | null>(null);
  const version = useRef(0);
  const rev = useRef(initialRev);
  const conflictRef = useRef(false);
  useEffect(() => {
    conflictRef.current = save === "conflict";
  }, [save]);
  const toastId = useRef(1);

  /* ---------------- navigation ---------------- */
  useEffect(() => {
    const sync = () => setView(readView());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const go = useCallback((v: View, f = "") => {
    setFilter(f);
    if (window.location.hash.slice(1) !== v) window.location.hash = v;
    setView(v);
    window.scrollTo({ top: 0 });
  }, []);

  /* ---------------- editing & autosave ---------------- */
  const update = useCallback((fn: Updater) => {
    setContent((prev) => {
      const draft = clone(prev);
      fn(draft);
      return draft;
    });
    version.current++;
    setSave("dirty");
  }, []);

  const replace = useCallback((next: StoreContent) => {
    setContent(next);
    version.current++;
    setSave("dirty");
  }, []);

  const persist = useCallback(async (data: StoreContent) => {
    const v = version.current;
    setSave("saving");
    try {
      const res = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-Content-Rev": rev.current },
        body: JSON.stringify(data),
      });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (res.status === 409) {
        // newer changes were saved elsewhere: never overwrite them
        setSave("conflict");
        return;
      }
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Save failed");
      rev.current = res.headers.get("X-Content-Rev") ?? rev.current;
      setSave(version.current === v ? "saved" : "dirty");
    } catch {
      setSave("error");
    }
  }, []);

  useEffect(() => {
    if (save !== "dirty") return;
    if (conflictRef.current) return setSave("conflict");
    const t = window.setTimeout(() => persist(content), 650);
    return () => window.clearTimeout(t);
  }, [content, save, persist]);

  const savedWaiters = useRef<(() => void)[]>([]);
  useEffect(() => {
    if (save === "saved" || save === "conflict" || save === "error") savedWaiters.current.splice(0).forEach((f) => f());
  }, [save]);
  const whenSaved = useCallback(
    () =>
      new Promise<void>((resolve) => {
        savedWaiters.current.push(resolve);
        window.setTimeout(resolve, 8000);
      }),
    []
  );

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if ((save !== "saved" && save !== "conflict") || stockSave !== "saved") e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save, stockSave]);

  /* ---------------- stock (saved on its own, so orders never get overwritten) ---------------- */
  const setStock = useCallback((changes: Inventory) => {
    setInventory((inv) => ({ ...inv, ...changes }));
    Object.assign(pendingStock.current, changes);
    setStockSave("dirty");
  }, []);
  const persistStock = useCallback(async () => {
    const changes = pendingStock.current;
    pendingStock.current = {};
    if (!Object.keys(changes).length) return setStockSave("saved");
    setStockSave("saving");
    try {
      const r = await fetch("/api/admin/inventory", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set: changes }) });
      if (r.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (!r.ok) throw new Error();
      setStockSave(Object.keys(pendingStock.current).length ? "dirty" : "saved");
    } catch {
      Object.assign(pendingStock.current, { ...changes, ...pendingStock.current });
      setStockSave("error");
    }
  }, []);
  useEffect(() => {
    if (stockSave !== "dirty") return;
    const t = window.setTimeout(persistStock, 500);
    return () => window.clearTimeout(t);
  }, [stockSave, inventory, persistStock]);

  /* ---------------- orders badge ---------------- */
  const refreshPending = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/orders", { cache: "no-store" });
      if (!r.ok) return;
      const list = (await r.json()) as { status: string }[];
      setPendingOrders(list.filter((o) => o.status === "placed" || o.status === "confirmed" || o.status === "packed").length);
      const m = await fetch("/api/admin/marketplace", { cache: "no-store" }).catch(() => null);
      if (m?.ok) setMarket(await m.json());
    } catch {
      /* offline */
    }
  }, []);
  useEffect(() => {
    refreshPending();
    const t = window.setInterval(refreshPending, 60000);
    return () => window.clearInterval(t);
  }, [refreshPending]);

  /* ---------------- toasts & confirm ---------------- */
  const notify = useCallback((message: string, opts: ToastOpts = {}) => {
    const id = toastId.current++;
    setToasts((t) => [...t.slice(-2), { id, message, undo: opts.undo, tone: opts.tone ?? "ok" }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts.undo ? 7000 : 3000);
  }, []);

  const ask = useCallback<AdminValue["ask"]>((o) => new Promise((resolve) => setAsking({ ...o, resolve })), []);
  const closeAsk = (v: boolean) => {
    asking?.resolve(v);
    setAsking(null);
  };

  const library = useMemo(() => {
    const all = [
      ...content.products.flatMap((p) => [
        p.image,
        ...p.gallery,
        ...p.variants.map((v) => v.image ?? ""),
        // pictures used in HTML templates
        ...[...(p.customHtml ?? "").matchAll(/src="([^"]+)"/g)].map((m) => m[1]).filter((u) => /^(https?:|\/)/.test(u)),
      ]),
      ...content.categories.map((c) => c.image),
      ...Object.values(content.banners).flatMap((g) => g.flatMap((b) => b.images)),
      ...content.testimonials.flatMap((t) => [t.photo, ...t.images]),
    ];
    return [...new Set(all.filter(Boolean))];
  }, [content]);

  const value: AdminValue = useMemo(
    () => ({ content, update, replace, notify, ask, openProduct: setEditing, go, library, inventory, setStock, razorpay, defaultPassword, services, pendingOrders, refreshPending, whenSaved }),
    [content, update, replace, notify, ask, go, library, inventory, setStock, razorpay, defaultPassword, services, pendingOrders, refreshPending, whenSaved]
  );

  const logout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    window.location.href = "/admin/login";
  };

  return (
    <AdminCtx.Provider value={value}>
      <ThemeStyle appearance={content.appearance} />
      <div className="min-h-screen bg-[#F4F3EF]">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-aura-deep text-white shadow-sm">
          <div className="flex h-16 items-center gap-3 px-4 lg:px-6">
            <Logo showTagline={false} href="/admin" {...logoFor(content.appearance, "header")} height={Math.min(content.appearance.headerLogoHeight, 44)} />
            <span className="rounded-md bg-white/10 px-2 py-1 text-xs font-semibold text-white/80">Admin</span>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <SavePill
                state={save === "conflict" ? "conflict" : save === "error" || stockSave === "error" ? "error" : save === "saved" && stockSave === "saved" ? "saved" : "saving"}
                onRetry={() => {
                  if (save === "error") persist(content);
                  if (stockSave === "error") persistStock();
                }}
              />
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="hidden h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white/85 hover:bg-white/10 hover:text-white sm:inline-flex"
              >
                View site <ExternalLink className="h-4 w-4" />
              </a>
              <button
                onClick={logout}
                className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white/85 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
          {/* Mobile tabs */}
          <nav className="flex gap-1 overflow-x-auto border-t border-white/10 px-2 lg:hidden" aria-label="Admin sections">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => go(n.id)}
                className={`shrink-0 px-3 py-3 text-sm font-semibold ${
                  view === n.id ? "text-white shadow-[inset_0_-3px_0_var(--color-aura-terracotta)]" : "text-white/65"
                }`}
              >
                {n.label}
                {n.id === "orders" && pendingOrders > 0 && <span className="ml-1.5 rounded-full bg-aura-terracotta px-1.5 text-[11px] text-white">{pendingOrders}</span>}
                {n.id === "sellers" && market.sellers > 0 && <span className="ml-1.5 rounded-full bg-aura-terracotta px-1.5 text-[11px] text-white">{market.sellers}</span>}
                {n.id === "sellerProducts" && market.products > 0 && <span className="ml-1.5 rounded-full bg-aura-terracotta px-1.5 text-[11px] text-white">{market.products}</span>}
              </button>
            ))}
          </nav>
        </header>
        {save === "conflict" && (
          <div role="alert" className="sticky top-16 z-30 flex flex-wrap items-center justify-center gap-3 bg-amber-100 px-4 py-3 text-center text-sm text-amber-900">
            <span>
              <b>This admin page is out of date.</b> The shop was changed in another tab or window, so your latest edit was <b>not saved</b> (nothing was overwritten).
            </span>
            <button onClick={() => window.location.reload()} className="rounded-full bg-amber-900 px-4 py-1.5 text-xs font-bold text-white">
              Reload to get the latest
            </button>
          </div>
        )}

        <div className="mx-auto flex max-w-[1400px]">
          {/* Sidebar */}
          <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col border-r border-black/5 bg-white p-3 lg:flex">
            <nav className="space-y-1" aria-label="Admin sections">
              {NAV.map((n) => {
                const Icon = n.icon;
                const on = view === n.id;
                return (
                  <button
                    key={n.id}
                    onClick={() => go(n.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${
                      on ? "bg-aura-sage text-aura-emerald" : "text-aura-ink/75 hover:bg-aura-canvas hover:text-aura-ink"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" /> <span className="flex-1">{n.label}</span>
                    {n.id === "orders" && pendingOrders > 0 && (
                      <span className="rounded-full bg-aura-terracotta px-2 py-0.5 text-[11px] font-bold text-white">{pendingOrders}</span>
                    )}
                    {n.id === "sellers" && market.sellers > 0 && <span className="rounded-full bg-aura-terracotta px-2 py-0.5 text-[11px] font-bold text-white">{market.sellers}</span>}
                    {n.id === "sellerProducts" && market.products > 0 && (
                      <span className="rounded-full bg-aura-terracotta px-2 py-0.5 text-[11px] font-bold text-white">{market.products}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="mt-auto rounded-lg bg-aura-canvas p-3 text-xs leading-5 text-aura-muted">
              Changes save automatically and show on the shop as soon as you refresh it.
            </div>
          </aside>

          <main className="min-w-0 flex-1 px-4 py-6 lg:px-8 lg:py-8">
            {defaultPassword && (
              <div className="mb-5 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  You&rsquo;re using the default password. Add <code className="font-semibold">ADMIN_PASSWORD=your-password</code> to a{" "}
                  <code className="font-semibold">.env.local</code> file in the project folder, then restart the site.
                </p>
              </div>
            )}
            {view === "overview" && <Overview />}
            {view === "products" && <ProductsView filter={filter} />}
            {view === "sections" && <SectionsView />}
            {view === "categories" && <CategoriesView />}
            {view === "banners" && <BannersView filter={filter} />}
            {view === "orders" && <OrdersView />}
            {view === "coupons" && <CouponsView />}
            {view === "testimonials" && <TestimonialsView />}
            {view === "customers" && <CustomersView />}
            {view === "appearance" && <AppearanceView />}
            {view === "pages" && <PagesView />}
            {view === "settings" && <SettingsView />}
            {view === "sellers" && <SellersView />}
            {view === "sellerProducts" && <SellerProductsView />}
          </main>
        </div>

        {editing && <ProductEditor id={editing} onClose={() => setEditing(null)} />}

        {asking && (
          <Modal
            title={asking.title}
            onClose={() => closeAsk(false)}
            footer={
              <>
                <Button variant="outline" onClick={() => closeAsk(false)}>
                  Cancel
                </Button>
                <Button variant={asking.danger ? "accent" : "primary"} onClick={() => closeAsk(true)} autoFocus>
                  {asking.confirm}
                </Button>
              </>
            }
          >
            <p className="text-[15px] leading-6 text-aura-ink/80">{asking.body}</p>
          </Modal>
        )}

        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[95] flex flex-col items-center gap-2 px-4">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex w-full max-w-md animate-toast-in items-center gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-2xl ${
                t.tone === "error" ? "bg-red-700" : "bg-aura-deep"
              }`}
            >
              <span className="flex-1">{t.message}</span>
              {t.undo && (
                <button
                  onClick={() => {
                    replace(t.undo!);
                    setToasts((x) => x.filter((y) => y.id !== t.id));
                  }}
                  className="rounded-md px-2 py-1 font-bold text-aura-terracotta hover:bg-white/10"
                >
                  Undo
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </AdminCtx.Provider>
  );
}

function SavePill({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === "conflict")
    return (
      <button onClick={() => window.location.reload()} className="inline-flex h-9 items-center gap-2 rounded-full bg-amber-400 px-3 text-xs font-bold text-aura-ink">
        <CloudOff className="h-4 w-4" /> Out of date · Reload
      </button>
    );
  if (state === "error")
    return (
      <button onClick={onRetry} className="inline-flex h-9 items-center gap-2 rounded-full bg-red-500/90 px-3 text-xs font-bold text-white">
        <CloudOff className="h-4 w-4" /> Not saved · Retry
      </button>
    );
  return (
    <span className="inline-flex h-9 items-center gap-2 rounded-full bg-white/10 px-3 text-xs font-semibold text-white/85" aria-live="polite">
      {state === "saved" ? (
        <>
          <Check className="h-4 w-4 text-emerald-300" />
          <span><span className="hidden sm:inline">All changes </span>saved</span>
        </>
      ) : (
        <>
          <LoaderCircle className="h-4 w-4 animate-spin" /> <span>Saving…</span>
        </>
      )}
    </span>
  );
}
