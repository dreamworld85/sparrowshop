"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleCheck, Heart, X } from "lucide-react";
import { hasVariants, stockOf, type ShopProduct, type Storefront } from "@/data/products";
import { lineKey, type CartLine, type PublicCustomer } from "@/data/orders";

type ToastTone = "cart" | "wish" | "info" | "error";
interface Toast {
  id: number;
  title: string;
  message?: string;
  tone: ToastTone;
  action?: { label: string; href: string };
}

interface StoreValue {
  storefront: Storefront;
  productById: (id: string) => ShopProduct | undefined;
  /* cart */
  cart: CartLine[];
  cartReady: boolean;
  cartCount: number;
  cartBump: number;
  qtyInCart: (productId: string, variantId?: string) => number;
  addToCart: (p: ShopProduct, variantId?: string, qty?: number, opts?: { silent?: boolean }) => boolean;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
  /* wishlist */
  wishlist: Set<string>;
  isWishlisted: (id: string) => boolean;
  toggleWishlist: (p: ShopProduct) => void;
  /* delivery pincode chosen by the shopper (top bar, product page or checkout) */
  pincode: string;
  setPincode: (pin: string) => void;
  /* account */
  customer: PublicCustomer | null;
  customerReady: boolean;
  refreshCustomer: () => Promise<void>;
  notify: (title: string, message?: string, tone?: ToastTone, action?: Toast["action"]) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

const CART_KEY = "aura_cart_v1";
const WISH_KEY = "aura_wishlist_v1";
const PIN_KEY = "aura_pincode_v1";
const load = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private mode / storage full — cart still works for this visit */
  }
};

export function StoreProvider({ storefront, children }: { storefront: Storefront; children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [cartBump, setCartBump] = useState(0);
  const [wishlist, setWishlist] = useState<Set<string>>(() => new Set());
  const [pincode, setPincodeState] = useState("");
  const [customer, setCustomer] = useState<PublicCustomer | null>(null);
  const [customerReady, setCustomerReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const byId = useMemo(() => new Map(storefront.products.map((p) => [p.id, p])), [storefront.products]);
  const productById = useCallback((id: string) => byId.get(id), [byId]);

  /* restore saved cart & wishlist, and keep tabs in sync */
  useEffect(() => {
    setCart(load<CartLine[]>(CART_KEY, []).filter((l) => l && typeof l.productId === "string" && l.qty > 0));
    setWishlist(new Set(load<string[]>(WISH_KEY, [])));
    const pin = load<string>(PIN_KEY, "");
    if (typeof pin === "string" && /^[1-9]\d{5}$/.test(pin)) setPincodeState(pin);
    setCartReady(true);
    const sync = (e: StorageEvent) => {
      if (e.key === CART_KEY) setCart(load<CartLine[]>(CART_KEY, []));
      if (e.key === WISH_KEY) setWishlist(new Set(load<string[]>(WISH_KEY, [])));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (cartReady) save(CART_KEY, cart);
  }, [cart, cartReady]);
  useEffect(() => {
    if (cartReady) save(WISH_KEY, [...wishlist]);
  }, [wishlist, cartReady]);
  const setPincode = useCallback((pin: string) => {
    const p = pin.replace(/\D/g, "").slice(0, 6);
    if (!/^[1-9]\d{5}$/.test(p)) return;
    setPincodeState(p);
    save(PIN_KEY, p);
  }, []);

  const refreshCustomer = useCallback(async () => {
    try {
      const r = await fetch("/api/account", { cache: "no-store" });
      const d = (await r.json()) as { customer: PublicCustomer | null };
      setCustomer(d.customer);
    } catch {
      setCustomer(null);
    } finally {
      setCustomerReady(true);
    }
  }, []);
  useEffect(() => {
    refreshCustomer();
  }, [refreshCustomer]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const notify = useCallback(
    (title: string, message?: string, tone: ToastTone = "info", action?: Toast["action"]) => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-2), { id, title, message, tone, action }]);
      window.setTimeout(() => dismiss(id), action ? 3800 : 2600);
    },
    [dismiss]
  );

  const qtyInCart = useCallback(
    (productId: string, variantId?: string) => cart.find((l) => lineKey(l) === lineKey({ productId, variantId }))?.qty ?? 0,
    [cart]
  );

  const addToCart = useCallback(
    (p: ShopProduct, variantId?: string, qty = 1, opts: { silent?: boolean } = {}) => {
      const v = hasVariants(p) ? p.variants.find((x) => x.id === variantId) : undefined;
      if (hasVariants(p) && !v) return false;
      const max = Math.min(stockOf(p, v), storefront.settings.maxQtyPerItem);
      const key = lineKey({ productId: p.id, variantId: v?.id });
      const current = cart.find((l) => lineKey(l) === key)?.qty ?? 0;
      if (max <= 0) {
        notify("Sold out", p.title, "error");
        return false;
      }
      if (current >= max) {
        notify(`You already have the maximum (${max})`, p.title, "error", { label: "View bag", href: "/cart" });
        return false;
      }
      const next = Math.min(current + qty, max);
      setCart((c) => {
        const rest = c.filter((l) => lineKey(l) !== key);
        return [...rest, { productId: p.id, variantId: v?.id, qty: next }];
      });
      setCartBump((b) => b + 1);
      if (!opts.silent) notify("Added to bag", p.title, "cart", { label: "View bag", href: "/cart" });
      return true;
    },
    [cart, notify, storefront.settings.maxQtyPerItem]
  );

  const setQty = useCallback((key: string, qty: number) => {
    setCart((c) => (qty <= 0 ? c.filter((l) => lineKey(l) !== key) : c.map((l) => (lineKey(l) === key ? { ...l, qty } : l))));
  }, []);
  const removeLine = useCallback((key: string) => setCart((c) => c.filter((l) => lineKey(l) !== key)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (p: ShopProduct) => {
      const removing = wishlist.has(p.id);
      setWishlist((prev) => {
        const next = new Set(prev);
        if (removing) next.delete(p.id);
        else next.add(p.id);
        return next;
      });
      notify(removing ? "Removed from wishlist" : "Saved to wishlist", p.title, "wish", removing ? undefined : { label: "View", href: "/wishlist" });
    },
    [notify, wishlist]
  );

  const value = useMemo<StoreValue>(
    () => ({
      storefront,
      productById,
      cart,
      cartReady,
      cartCount: cart.reduce((a, l) => a + l.qty, 0),
      cartBump,
      qtyInCart,
      addToCart,
      setQty,
      removeLine,
      clearCart,
      wishlist,
      isWishlisted: (id) => wishlist.has(id),
      toggleWishlist,
      pincode,
      setPincode,
      customer,
      customerReady,
      refreshCustomer,
      notify,
    }),
    [storefront, productById, cart, cartReady, cartBump, qtyInCart, addToCart, setQty, removeLine, clearCart, wishlist, toggleWishlist, pincode, setPincode, customer, customerReady, refreshCustomer, notify]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:inset-x-auto sm:right-6 sm:items-end"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex w-full max-w-sm animate-toast-in items-center gap-3 rounded-xl border border-white/10 px-4 py-3 text-white shadow-2xl shadow-black/20 ${
              t.tone === "error" ? "bg-[#7a2e1c]" : "bg-aura-deep"
            }`}
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                t.tone === "wish" ? "bg-rose-400/20 text-rose-300" : "bg-aura-terracotta/20 text-aura-terracotta"
              }`}
            >
              {t.tone === "wish" ? <Heart className="h-4 w-4 fill-current" /> : <CircleCheck className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.message && <p className="truncate text-xs text-white/70">{t.message}</p>}
            </div>
            {t.action && (
              <Link href={t.action.href} onClick={() => dismiss(t.id)} className="shrink-0 rounded-md px-2 py-1 text-sm font-bold text-aura-terracotta hover:bg-white/10">
                {t.action.label}
              </Link>
            )}
            <button
              onClick={() => dismiss(t.id)}
              className="-mr-1 rounded-full p-1 text-white/60 transition hover:bg-white/10 hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}
