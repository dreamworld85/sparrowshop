"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgePercent, Heart, LoaderCircle, Minus, Plus, ShieldCheck, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useStore } from "@/context/StoreContext";
import { discountPercent, formatPrice, productUrl, regionName } from "@/data/products";
import PincodeBox from "@/components/shop/PincodeBox";
import type { Quote } from "@/data/orders";
import { loadCoupon, saveCoupon, useQuote } from "@/components/shop/useQuote";

export default function CartView() {
  const router = useRouter();
  const { cart, cartReady, setQty, removeLine, storefront, productById, toggleWishlist, isWishlisted } = useStore();
  const [coupon, setCoupon] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    const c = loadCoupon();
    setCoupon(c);
    setCode(c);
  }, []);
  const { quote, loading, confirmed } = useQuote(coupon);

  const apply = (c: string) => {
    const v = c.trim().toUpperCase();
    setCoupon(v);
    setCode(v);
    saveCoupon(v);
  };
  // drop a coupon the server rejected so it doesn't follow the shopper to checkout
  useEffect(() => {
    if (confirmed && coupon && quote.couponError) saveCoupon("");
    if (confirmed && quote.coupon) saveCoupon(quote.coupon.code);
  }, [confirmed, coupon, quote.couponError, quote.coupon]);

  if (!cartReady)
    return (
      <main className="grid min-h-[50vh] place-items-center">
        <LoaderCircle className="h-7 w-7 animate-spin text-aura-emerald" />
      </main>
    );

  if (!cart.length)
    return (
      <main className="mx-auto max-w-lg px-6 py-20 text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-aura-sage text-aura-emerald">
          <ShoppingBag className="h-9 w-9" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-aura-ink">Your bag is empty</h1>
        <p className="mt-2 text-aura-muted">Add some favourites and they&rsquo;ll show up here.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/products" className="rounded-lg bg-aura-terracotta px-6 py-3 text-sm font-bold text-white">
            Start shopping
          </Link>
          <Link href="/wishlist" className="rounded-lg border border-black/10 px-6 py-3 text-sm font-semibold text-aura-ink">
            View wishlist
          </Link>
        </div>
      </main>
    );

  const s = storefront.settings;
  const after = quote.subtotal - (quote.coupon?.discount ?? 0);
  const toFree = s.freeShippingAbove - after;

  return (
    <main className="mx-auto max-w-[1180px] px-3 pb-28 pt-5 sm:px-4 lg:px-6 lg:pb-10">
      <h1 className="mb-4 text-xl font-bold text-aura-ink sm:text-2xl">
        My Bag <span className="text-base font-medium text-aura-muted">({quote.itemCount || cart.reduce((a, l) => a + l.qty, 0)} items)</span>
      </h1>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-3">
          <div className="rounded-lg border border-aura-line bg-white p-4">
            <PincodeBox />
            {quote.subtotal > 0 && quote.shippingRegion && (
              <p className="mt-1 text-xs text-aura-muted">
                Delivery {regionName(quote.shippingRegion)}: {quote.shipping ? formatPrice(quote.shipping) : "FREE"} on this bag
              </p>
            )}
          </div>
          {s.freeShippingAbove > 0 && quote.subtotal > 0 && (
            <div className="rounded-lg border border-aura-line bg-white p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-aura-ink">
                <Truck className="h-4 w-4 text-aura-emerald" />
                {toFree > 0 ? (
                  <>
                    Add <b>{formatPrice(toFree)}</b> more for free delivery
                  </>
                ) : (
                  <>Your order gets free delivery</>
                )}
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-aura-canvas">
                <div className="h-full rounded-full bg-aura-emerald transition-all" style={{ width: `${Math.min(100, (after / s.freeShippingAbove) * 100)}%` }} />
              </div>
            </div>
          )}

          <ul className="divide-y divide-aura-line overflow-hidden rounded-lg border border-aura-line bg-white">
            {quote.lines.map((l) => {
              const p = productById(l.productId);
              const max = Math.max(1, Math.min(l.available, s.maxQtyPerItem));
              return (
                <li key={l.key} className="flex gap-3 p-3 sm:gap-4 sm:p-4">
                  <Link href={p ? productUrl(p) + (l.variantId ? `?variant=${l.variantId}` : "") : "/products"} className="shrink-0 overflow-hidden rounded-md bg-[#F6F4EF]">
                    <SmartImage src={l.image} alt="" category={l.category} className="h-24 w-24 sm:h-28 sm:w-28" />
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href={p ? productUrl(p) : "/products"} className="line-clamp-2 text-sm font-semibold leading-5 text-aura-ink hover:text-aura-emerald">
                      {l.title}
                    </Link>
                    {l.variantLabel && <p className="mt-0.5 text-xs text-aura-muted">{l.variantLabel}</p>}
                    {l.price > 0 && (
                      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                        <span className="font-extrabold text-aura-ink">{formatPrice(l.price * l.qty)}</span>
                        {l.mrp > l.price && (
                          <>
                            <span className="text-xs text-aura-muted line-through">{formatPrice(l.mrp * l.qty)}</span>
                            <span className="text-xs font-bold text-aura-emerald">{discountPercent(l)}% off</span>
                          </>
                        )}
                      </p>
                    )}
                    {l.problem && <p className="mt-1 text-xs font-semibold text-red-600">{l.problem}</p>}
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-2.5">
                      {l.available > 0 && (
                        <div className="flex h-9 items-center rounded-lg border border-black/15">
                          <button
                            onClick={() => setQty(l.key, l.qty - 1)}
                            aria-label="Decrease quantity"
                            className="grid h-9 w-9 place-items-center disabled:opacity-30"
                            disabled={l.qty <= 1}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-sm font-bold tabular-nums">{l.qty}</span>
                          <button
                            onClick={() => setQty(l.key, Math.min(max, l.qty + 1))}
                            aria-label="Increase quantity"
                            className="grid h-9 w-9 place-items-center disabled:opacity-30"
                            disabled={l.qty >= max}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                      {l.problem && l.available > 0 && l.qty > l.available && (
                        <button onClick={() => setQty(l.key, l.available)} className="text-xs font-bold text-aura-emerald">
                          Set to {l.available}
                        </button>
                      )}
                      <span className="ml-auto flex">
                        {p && (
                          <button
                            onClick={() => {
                              if (!isWishlisted(p.id)) toggleWishlist(p);
                              removeLine(l.key);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-aura-ink/70 hover:bg-aura-canvas"
                          >
                            <Heart className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Save for later</span>
                          </button>
                        )}
                        <button
                          onClick={() => removeLine(l.key)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-aura-ink/70 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-[160px] lg:self-start">
          {/* coupon */}
          <div className="rounded-lg border border-aura-line bg-white p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-aura-ink">
              <Tag className="h-4 w-4 text-aura-terracotta" /> Coupons
            </h2>
            {quote.coupon ? (
              <div className="flex items-center gap-3 rounded-lg bg-aura-sage px-3 py-2.5">
                <BadgePercent className="h-5 w-5 shrink-0 text-aura-emerald" />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-bold text-aura-emerald">{quote.coupon.code}</p>
                  <p className="text-xs text-aura-ink/75">You save {formatPrice(quote.coupon.discount)}</p>
                </div>
                <button onClick={() => apply("")} aria-label="Remove coupon" className="rounded-full p-1 text-aura-muted hover:bg-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    apply(code);
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    aria-label="Coupon code"
                    autoCapitalize="characters"
                    className="h-11 min-w-0 flex-1 rounded-lg border border-black/15 px-3 font-mono text-[15px] uppercase outline-none focus:border-aura-emerald"
                  />
                  <button disabled={!code.trim()} className="h-11 rounded-lg bg-aura-emerald px-4 text-sm font-bold text-white disabled:opacity-40">
                    Apply
                  </button>
                </form>
                {coupon && quote.couponError && confirmed && <p className="mt-2 text-xs font-semibold text-red-600">{quote.couponError}</p>}
                {storefront.offers.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {storefront.offers.map((o) => (
                      <li key={o.code} className="flex items-center gap-2 text-xs">
                        <span className="min-w-0 flex-1 text-aura-ink/75">{o.description}</span>
                        <button onClick={() => apply(o.code)} className="shrink-0 rounded-md border border-dashed border-aura-terracotta px-2 py-1 font-mono font-bold text-aura-terracotta-dark">
                          {o.code}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          <PriceDetails quote={quote} loading={loading} />

          <button
            onClick={() => router.push("/checkout")}
            disabled={!quote.ok}
            className="hidden h-12 w-full items-center justify-center rounded-lg bg-aura-terracotta text-[15px] font-bold text-white shadow-lg shadow-aura-terracotta/25 transition hover:bg-aura-terracotta-dark disabled:opacity-50 lg:flex"
          >
            {quote.ok ? "Place order" : "Fix items above to continue"}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-aura-muted">
            <ShieldCheck className="h-4 w-4" /> Safe and secure payments
          </p>
        </aside>
      </div>

      {/* mobile sticky bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-aura-line bg-white px-4 py-2.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden">
        <div className="min-w-0 flex-1">
          {quote.mrpTotal > quote.total && <p className="text-xs text-aura-muted line-through">{formatPrice(quote.mrpTotal + quote.shipping)}</p>}
          <p className="text-lg font-extrabold text-aura-ink">{formatPrice(quote.total)}</p>
        </div>
        <button
          onClick={() => router.push("/checkout")}
          disabled={!quote.ok}
          className="h-12 rounded-lg bg-aura-terracotta px-7 text-[15px] font-bold text-white disabled:opacity-50"
        >
          Place order
        </button>
      </div>
    </main>
  );
}

export function PriceDetails({ quote, loading, title = "Price details" }: { quote: Quote; loading?: boolean; title?: string }) {
  const saved = quote.productDiscount + (quote.coupon?.discount ?? 0);
  return (
    <div className="rounded-lg border border-aura-line bg-white">
      <h2 className="flex items-center justify-between border-b border-aura-line px-4 py-3 text-sm font-bold uppercase tracking-wide text-aura-muted">
        {title} {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
      </h2>
      <dl className="space-y-2.5 px-4 py-4 text-sm">
        <Row label={`Price (${quote.itemCount} item${quote.itemCount === 1 ? "" : "s"})`} value={formatPrice(quote.mrpTotal)} />
        {quote.productDiscount > 0 && <Row label="Discount" value={`− ${formatPrice(quote.productDiscount)}`} green />}
        {quote.coupon && <Row label={`Coupon (${quote.coupon.code})`} value={`− ${formatPrice(quote.coupon.discount)}`} green />}
        <Row
          label={quote.shippingRegion ? `Delivery (${regionName(quote.shippingRegion)})` : "Delivery"}
          value={quote.shipping ? formatPrice(quote.shipping) : "FREE"}
          green={!quote.shipping}
        />
        {!quote.shippingRegion && quote.shipping > 0 && <p className="-mt-1 text-xs text-aura-muted">Estimate. Enter your pincode for the exact delivery charge.</p>}
        {quote.codFee > 0 && <Row label="Cash on Delivery fee" value={formatPrice(quote.codFee)} />}
        <div className="flex items-center justify-between border-t border-dashed border-aura-line pt-3 text-base font-extrabold text-aura-ink">
          <dt>Total amount</dt>
          <dd>{formatPrice(quote.total)}</dd>
        </div>
      </dl>
      {saved > 0 && <p className="border-t border-aura-line px-4 py-3 text-sm font-bold text-aura-emerald">You save {formatPrice(saved)} on this order</p>}
    </div>
  );
}

const Row = ({ label, value, green = false }: { label: string; value: string; green?: boolean }) => (
  <div className="flex items-center justify-between gap-3">
    <dt className="text-aura-ink/80">{label}</dt>
    <dd className={green ? "font-semibold text-aura-emerald" : "text-aura-ink"}>{value}</dd>
  </div>
);
