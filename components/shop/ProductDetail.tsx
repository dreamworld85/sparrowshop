"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgePercent, Banknote, CircleX, Check, ChevronLeft, ChevronRight, Copy, ExternalLink, MapPin, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingBag, Truck, Zap } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import PincodeBox from "@/components/shop/PincodeBox";
import CustomHtml from "@/components/shop/CustomHtml";
import Testimonials from "@/components/shop/Testimonials";
import ProductCard, { DiscountBadge, Rating, WishlistButton } from "@/components/ProductCard";
import { useStore } from "@/context/StoreContext";
import {
  categoryFamily,
  categoryLabel,
  categoryPath,
  parentCategory,
  rootCategoryId,
  aboutItemPoints,
  deliveryCharge,
  ownFee,
  productFee,
  regionForPincode,
  regionName,
  deliveryWindow,
  discountPercent,
  findVariant,
  formatPrice,
  hasVariants,
  isColourOption,
  offerFor,
  stockOf,
  type ShopProduct,
  type Testimonial,
  MARKETPLACES,
} from "@/data/products";

/** Accent bar colour per marketplace (text labels only — no logos) */
const MARKET_ICON = { amazon: "/images/marketplaces/amazon.png", flipkart: "/images/marketplaces/flipkart.png", meesho: "/images/marketplaces/meesho.png" } as const;

const RECENT_KEY = "aura_recent_v1";

export default function ProductDetail({
  product: p,
  initialVariant,
  customHtml = "",
  reviews = [],
}: {
  product: ShopProduct;
  initialVariant?: string;
  customHtml?: string;
  /** approved buyer reviews of this product */
  reviews?: Testimonial[];
}) {
  const router = useRouter();
  const { storefront, addToCart, qtyInCart, notify, productById, pincode } = useStore();
  const s = storefront.settings;
  const variants = hasVariants(p);

  const [values, setValues] = useState<string[]>(() => {
    const v = (initialVariant && p.variants.find((x) => x.id === initialVariant)) || offerFor(p).variant;
    return v ? [...v.values] : [];
  });
  const variant = variants ? findVariant(p, values) : undefined;
  const price = variant ? variant.price : p.price;
  const mrp = Math.max(variant ? variant.mrp : p.mrp, price);
  const stock = stockOf(p, variant);
  const maxQty = Math.max(0, Math.min(stock, s.maxQtyPerItem) - qtyInCart(p.id, variant?.id));
  const [qty, setQty] = useState(1);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => setQty((q) => Math.max(1, Math.min(q, maxQty || 1))), [maxQty]);

  /* keep the chosen variant in the URL so it can be shared */
  useEffect(() => {
    if (!variant) return;
    const url = new URL(window.location.href);
    url.searchParams.set("variant", variant.id);
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }, [variant]);

  /* recently viewed */
  useEffect(() => {
    try {
      const prev = (JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") as string[]).filter((x) => x !== p.id);
      setRecent(prev);
      localStorage.setItem(RECENT_KEY, JSON.stringify([p.id, ...prev].slice(0, 12)));
    } catch {
      /* storage unavailable */
    }
  }, [p.id]);

  /* photos: the variant's own photo first, then the product's */
  const images = useMemo(() => [...new Set([variant?.image, p.image, ...p.gallery].filter(Boolean) as string[])], [variant, p]);
  const [active, setActive] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setActive(0);
    strip.current?.scrollTo({ left: 0 });
  }, [variant?.id]);
  const showImage = (i: number) => {
    setActive(i);
    const el = strip.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  /** Is there any in-stock variant if this option takes this value (keeping the others)? */
  const valueInStock = (optIndex: number, label: string) => {
    const test = [...values];
    test[optIndex] = label;
    const v = findVariant(p, test);
    return !!v && (p.stock[v.id] ?? 0) > 0;
  };

  const pick = (optIndex: number, label: string) => {
    const next = [...values];
    next[optIndex] = label;
    // if that exact combination doesn't exist, jump to the first one that has this value
    if (!findVariant(p, next)) {
      const alt = p.variants.find((v) => v.values[optIndex] === label && (p.stock[v.id] ?? 0) > 0) ?? p.variants.find((v) => v.values[optIndex] === label);
      if (alt) return setValues([...alt.values]);
    }
    setValues(next);
  };

  const add = (buyNow: boolean) => {
    if (!addToCart(p, variant?.id, qty, { silent: buyNow })) return;
    if (buyNow) router.push("/checkout");
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: p.title, url });
      else {
        await navigator.clipboard.writeText(url);
        notify("Link copied");
      }
    } catch {
      /* cancelled */
    }
  };

  // same subcategory first, then the rest of its main category
  const family = categoryFamily(storefront.categories, rootCategoryId(storefront.categories, p.category));
  const similar = storefront.products
    .filter((x) => x.id !== p.id && family.has(x.category))
    .sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category))
    .slice(0, 10);
  const alsoLike = storefront.bestSellers.filter((x) => x.id !== p.id && !family.has(x.category)).slice(0, 10);
  const parentCat = parentCategory(storefront.categories, p.category);
  const marketLinks = MARKETPLACES.flatMap((m) => (p.links?.[m.id] ? [{ id: m.id, label: m.label, href: p.links[m.id]! }] : []));
  const recentlyViewed = recent.map(productById).filter((x): x is ShopProduct => !!x && x.id !== p.id).slice(0, 10);
  const soldOut = stock <= 0;
  const pct = discountPercent({ price, mrp });
  const aboutPoints = aboutItemPoints(p.details);
  const region = regionForPincode(pincode);
  const [pinOpen, setPinOpen] = useState(false);
  // delivery charge if this item (at the chosen quantity) were ordered on its own
  const deliveryFee = deliveryCharge(s, [{ product: p, qty }], price * qty, region);
  const feeText = (n: number) => (n ? formatPrice(n) : "free");
  const codOff = !s.codEnabled || p.codAvailable === false;
  const returnsOff = p.returnsAvailable === false;
  /** Cash on Delivery and returns lines; "not available" is shown in red */
  const codReturnLines = (onlyWarnings = false) => (
    <>
      {codOff ? (
        <li className="flex gap-2 font-semibold text-red-600">
          <CircleX className="mt-0.5 h-4 w-4 shrink-0" /> Cash on Delivery not available
        </li>
      ) : (
        !onlyWarnings && (
          <li className="flex gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-aura-muted" /> Cash on Delivery available
          </li>
        )
      )}
      {returnsOff ? (
        <li className="flex gap-2 font-semibold text-red-600">
          <CircleX className="mt-0.5 h-4 w-4 shrink-0" /> No returns on this product
        </li>
      ) : (
        !onlyWarnings &&
        s.returnDays > 0 && (
          <li className="flex gap-2">
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-aura-muted" /> {s.returnDays}-day easy returns
          </li>
        )
      )}
    </>
  );

  return (
    <main className="mx-auto max-w-[1320px] px-0 pb-28 sm:px-4 lg:px-6 lg:pb-10">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 overflow-hidden px-4 py-3 text-xs text-aura-muted sm:px-0">
        <Link href="/" className="shrink-0 hover:text-aura-emerald">
          Home
        </Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        {parentCat && (
          <>
            <Link href={`/products?category=${parentCat.id}`} className="hidden shrink-0 hover:text-aura-emerald sm:inline">
              {parentCat.label}
            </Link>
            <ChevronRight className="hidden h-3 w-3 shrink-0 sm:inline" />
          </>
        )}
        <Link href={`/products?category=${p.category}`} className="shrink-0 hover:text-aura-emerald">
          {categoryLabel(storefront.categories, p.category)}
        </Link>
        <ChevronRight className="h-3 w-3 shrink-0" />
        <span className="truncate text-aura-ink">{p.title}</span>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[minmax(0,540px)_minmax(0,1fr)]">
        {/* ---------------- gallery ---------------- */}
        <section aria-label="Photos" className="w-full sm:mx-auto sm:max-w-lg lg:sticky lg:top-[160px] lg:mx-0 lg:max-w-none lg:self-start">
          <div className="flex gap-3">
            {images.length > 1 && (
              <div className="hidden w-16 shrink-0 flex-col gap-2 lg:flex">
                {images.map((src, i) => (
                  <button
                    key={src}
                    onClick={() => showImage(i)}
                    aria-label={`Photo ${i + 1}`}
                    className={`overflow-hidden rounded-md border-2 transition ${i === active ? "border-aura-emerald" : "border-transparent opacity-70 hover:opacity-100"}`}
                  >
                    <SmartImage src={src} alt="" category={p.category} className="aspect-square w-full" />
                  </button>
                ))}
              </div>
            )}
            <div className="relative min-w-0 flex-1 overflow-hidden bg-[#F6F4EF] sm:rounded-xl">
              <div
                ref={strip}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  setActive(Math.round(el.scrollLeft / el.clientWidth));
                }}
                className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
              >
                {images.length ? (
                  images.map((src, i) => (
                    <div key={src} className="w-full shrink-0 snap-center">
                      <SmartImage src={src} alt={`${p.title}, photo ${i + 1}`} category={p.category} eager={i === 0} className="aspect-square w-full" />
                    </div>
                  ))
                ) : (
                  <SmartImage src="" alt={p.title} category={p.category} className="aspect-square w-full" />
                )}
              </div>
              <DiscountBadge price={price} mrp={mrp} className="absolute left-3 top-3" />
              <div className="absolute right-3 top-3 flex flex-col gap-2">
                <WishlistButton product={p} />
                <button onClick={share} aria-label="Share" className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-aura-muted shadow-sm ring-1 ring-black/5 hover:text-aura-emerald">
                  <Share2 className="h-[17px] w-[17px]" />
                </button>
              </div>
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => showImage((active - 1 + images.length) % images.length)}
                    aria-label="Previous photo"
                    className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow sm:grid"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={() => showImage((active + 1) % images.length)}
                    aria-label="Next photo"
                    className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow sm:grid"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
                    {images.map((src, i) => (
                      <span key={src} className={`h-1.5 rounded-full transition-all ${i === active ? "w-5 bg-aura-emerald" : "w-1.5 bg-black/25"}`} />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* ---------------- details ---------------- */}
        <section aria-label="Product details" className="px-4 sm:px-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-aura-terracotta">{categoryLabel(storefront.categories, p.category)}</p>
          <h1 className="mt-1 text-xl font-bold leading-snug text-aura-ink sm:text-2xl">{p.title}</h1>
          <div className="mt-2">
            <Rating product={p} />
          </div>
          {p.soldBy && (
            <p className="mt-1.5 text-sm text-aura-muted">
              Sold by <span className="font-semibold text-aura-ink">{p.soldBy}</span>
            </p>
          )}
          {p.description && <p className="mt-3 text-[15px] leading-6 text-aura-ink/80">{p.description}</p>}

          <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-3xl font-extrabold text-aura-price">{formatPrice(price)}</span>
            {mrp > price && (
              <>
                <span className="text-base text-aura-muted">
                  MRP <span className="line-through">{formatPrice(mrp)}</span>
                </span>
                <span className="text-base font-bold text-aura-emerald">{pct}% off</span>
              </>
            )}
          </div>
          <p className="text-xs text-aura-muted">Inclusive of all taxes</p>

          {/* options */}
          {variants && (
            <div className="mt-6 space-y-5">
              {p.options.map((o, i) => {
                const colour = isColourOption(o);
                return (
                  <fieldset key={o.name} className="min-w-0">
                    <legend className="mb-2 text-sm font-semibold text-aura-ink">
                      {o.name}: <span className="font-normal text-aura-muted">{values[i]}</span>
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {o.values.map((v) => {
                        const on = values[i] === v.label;
                        const ok = valueInStock(i, v.label);
                        return colour ? (
                          <button
                            key={v.label}
                            onClick={() => pick(i, v.label)}
                            aria-pressed={on}
                            aria-label={`${v.label}${ok ? "" : " (sold out)"}`}
                            title={v.label}
                            className={`relative grid h-11 w-11 place-items-center rounded-full border-2 transition ${
                              on ? "border-aura-emerald" : "border-transparent hover:border-black/20"
                            }`}
                          >
                            <span className="h-8 w-8 rounded-full ring-1 ring-black/10" style={{ background: v.hex ?? "#ddd" }} />
                            {/* sold out: keep the true colour, just strike it through */}
                            {!ok && <span className="absolute h-[3px] w-9 rotate-45 rounded-full bg-white ring-1 ring-red-500/80" />}
                          </button>
                        ) : (
                          <button
                            key={v.label}
                            onClick={() => pick(i, v.label)}
                            aria-pressed={on}
                            className={`min-w-12 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition ${
                              on
                                ? "border-aura-emerald bg-aura-emerald text-white"
                                : ok
                                  ? "border-black/15 bg-white text-aura-ink hover:border-aura-emerald"
                                  : "border-dashed border-black/15 bg-aura-canvas text-aura-muted line-through"
                            }`}
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          )}

          {/* stock + quantity */}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="flex h-11 items-center rounded-lg border border-black/15 bg-white" aria-label="Quantity">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1 || soldOut}
                aria-label="Decrease quantity"
                className="grid h-11 w-11 place-items-center text-aura-ink disabled:opacity-30"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-bold tabular-nums" aria-live="polite">
                {soldOut ? 0 : qty}
              </span>
              <button
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                disabled={qty >= maxQty || soldOut}
                aria-label="Increase quantity"
                className="grid h-11 w-11 place-items-center text-aura-ink disabled:opacity-30"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <p className={`text-sm font-semibold ${soldOut ? "text-red-600" : stock <= 5 ? "text-aura-terracotta-dark" : "text-aura-emerald"}`}>
              {soldOut ? "Sold out" : stock <= 5 ? `Hurry, only ${stock} left` : "In stock"}
            </p>
            {!soldOut && maxQty === 0 && <p className="text-xs text-aura-muted">You already have the maximum in your bag.</p>}
          </div>

          {/* desktop buttons */}
          <div className="mt-6 hidden gap-3 sm:grid sm:grid-cols-2">
            <ActionButtons soldOut={soldOut || maxQty === 0} onAdd={() => add(false)} onBuy={() => add(true)} />
          </div>

          {/* the same product on other marketplaces — only the ones the admin added */}
          {marketLinks.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-aura-muted">Also available on</p>
              <div className="flex flex-wrap gap-2">
                {marketLinks.map(({ id, label, href }) => (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex h-11 items-center gap-2 rounded-lg border border-black/10 bg-white pl-3 pr-4 text-sm font-semibold text-aura-ink shadow-sm transition hover:border-aura-emerald/40 hover:shadow"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={MARKET_ICON[id]} alt="" width={24} height={24} className={`h-6 w-6 shrink-0 object-cover ${id === "amazon" ? "rounded-full" : "rounded-md"}`} />
                    Buy on {label}
                    <ExternalLink className="h-3.5 w-3.5 text-aura-muted" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* offers */}
          {s.showOffersBox && storefront.offers.length > 0 && (
            <div className="mt-7 rounded-xl border border-aura-line bg-white p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-aura-ink">
                <BadgePercent className="h-4 w-4 text-aura-terracotta" /> Available offers
              </h2>
              <ul className="space-y-2.5">
                {storefront.offers.map((o) => (
                  <li key={o.code} className="flex items-start gap-3 text-sm">
                    <span className="min-w-0 flex-1 text-aura-ink/85">{o.description}</span>
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(o.code);
                          notify(`Code ${o.code} copied`, "Apply it in your bag");
                        } catch {
                          notify(`Use code ${o.code} in your bag`);
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-dashed border-aura-terracotta px-2 py-1 font-mono text-xs font-bold text-aura-terracotta-dark"
                    >
                      {o.code} <Copy className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* delivery — one compact row, like Flipkart / Meesho */}
          {s.showDeliveryBox && (
            <div className="mt-4 border-t border-aura-line pt-4">
              <div className="flex flex-wrap items-start gap-x-6 gap-y-2 text-sm">
                <span className="w-16 shrink-0 pt-0.5 font-semibold text-aura-muted">Delivery</span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {pinOpen || pincode ? (
                    <PincodeBox compact onApplied={() => setPinOpen(false)} />
                  ) : (
                    <button type="button" onClick={() => setPinOpen(true)} className="inline-flex items-center gap-1.5 font-semibold text-aura-emerald hover:underline">
                      <MapPin className="h-4 w-4" /> Enter pincode
                    </button>
                  )}
                  <p className="text-aura-ink">
                    <b>Delivery by {deliveryWindow(s).split(" – ").pop()}</b>
                    <span className="text-aura-muted"> | </span>
                    {p.freeShipping || (region && !deliveryFee) ? (
                      <b className="text-aura-emerald">FREE</b>
                    ) : region ? (
                      <span>{formatPrice(deliveryFee)}</span>
                    ) : (
                      <span>
                        {(() => {
                          const k = productFee(s, p, "kerala");
                          const o = productFee(s, p, "other");
                          return k === o ? feeText(k) : `${feeText(k)}–${feeText(o)}`;
                        })()}
                      </span>
                    )}
                    {!p.freeShipping && s.freeShippingAbove > 0 && (region ? deliveryFee > 0 && ownFee(p, region) === undefined : p.shippingKerala === undefined && p.shippingOutside === undefined) && (
                      <span className="text-aura-muted"> · free above {formatPrice(s.freeShippingAbove)}</span>
                    )}
                  </p>
                </div>
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-aura-ink/80">
                {codOff ? (
                  <li className="flex items-center gap-1.5 font-semibold text-red-600">
                    <CircleX className="h-4 w-4" /> No Cash on Delivery
                  </li>
                ) : (
                  <li className="flex items-center gap-1.5">
                    <Banknote className="h-4 w-4 text-aura-muted" /> Cash on Delivery
                  </li>
                )}
                {returnsOff ? (
                  <li className="flex items-center gap-1.5 font-semibold text-red-600">
                    <CircleX className="h-4 w-4" /> No returns
                  </li>
                ) : (
                  s.returnDays > 0 && (
                    <li className="flex items-center gap-1.5">
                      <RotateCcw className="h-4 w-4 text-aura-muted" /> {s.returnDays}-day returns
                    </li>
                  )
                )}
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-aura-muted" /> Secure payments
                </li>
              </ul>
            </div>
          )}
          {!s.showDeliveryBox && (codOff || returnsOff) && (
            <ul className="mt-4 space-y-2 text-sm">
              {codReturnLines(true)}
            </ul>
          )}

          {/* highlights + description */}
          {p.highlights.length > 0 && (
            <div className="mt-7">
              <h2 className="mb-2 text-base font-bold text-aura-ink">Highlights</h2>
              <ul className="space-y-1.5">
                {p.highlights.map((h) => (
                  <li key={h} className="flex gap-2 text-sm leading-6 text-aura-ink/85">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-aura-emerald" /> {h}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {aboutPoints.length > 0 && (
            <div className="mt-7">
              <h2 className="mb-2 text-base font-bold text-aura-ink">About this item</h2>
              <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-aura-ink/85 marker:text-aura-muted">
                {aboutPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
          <dl className="mt-7 grid grid-cols-[8rem_1fr] gap-y-2 rounded-xl bg-white p-4 text-sm ring-1 ring-aura-line">
            <dt className="text-aura-muted">Category</dt>
            <dd className="text-aura-ink">{categoryPath(storefront.categories, p.category)}</dd>
            {p.options.map((o) => (
              <div key={o.name} className="contents">
                <dt className="text-aura-muted">{o.name}</dt>
                <dd className="text-aura-ink">{o.values.map((v) => v.label).join(", ")}</dd>
              </div>
            ))}
            {(variant?.sku || p.sku) && (
              <>
                <dt className="text-aura-muted">SKU</dt>
                <dd className="font-mono text-xs text-aura-ink">{variant?.sku || p.sku}</dd>
              </>
            )}
          </dl>
        </section>
      </div>

      <Shelf title="Similar products" items={similar} href={`/products?category=${p.category}`} />
      {customHtml && (
        <section className="mt-12 overflow-hidden px-4 sm:px-0">
          <CustomHtml html={customHtml} title={`More about ${p.title}`} />
        </section>
      )}
      <Shelf title="You may also like" items={alsoLike} href="/products?sort=popular" />
      <Testimonials
        title={storefront.labels.testimonials}
        items={[...reviews, ...storefront.testimonials.filter((t) => !t.product || t.product === p.id)]}
      />
      <Shelf title="Recently viewed" items={recentlyViewed} />

      {/* mobile sticky buttons */}
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-2 border-t border-aura-line bg-white p-2.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] sm:hidden">
        <ActionButtons soldOut={soldOut || maxQty === 0} onAdd={() => add(false)} onBuy={() => add(true)} />
      </div>
    </main>
  );
}

function ActionButtons({ soldOut, onAdd, onBuy }: { soldOut: boolean; onAdd: () => void; onBuy: () => void }) {
  if (soldOut)
    return (
      <button disabled className="col-span-2 h-12 rounded-lg bg-black/10 text-[15px] font-bold text-aura-muted">
        Not available in this option
      </button>
    );
  return (
    <>
      <button
        onClick={onAdd}
        className="flex h-12 items-center justify-center gap-2 rounded-lg border-2 border-aura-emerald bg-white text-[15px] font-bold text-aura-emerald transition hover:bg-aura-sage active:scale-[0.98]"
      >
        <ShoppingBag className="h-5 w-5" /> Add to bag
      </button>
      <button
        onClick={onBuy}
        className="flex h-12 items-center justify-center gap-2 rounded-lg bg-aura-terracotta text-[15px] font-bold text-white shadow-lg shadow-aura-terracotta/25 transition hover:bg-aura-terracotta-dark active:scale-[0.98]"
      >
        <Zap className="h-5 w-5" /> Buy now
      </button>
    </>
  );
}

function Shelf({ title, items, href }: { title: string; items: ShopProduct[]; href?: string }) {
  if (!items.length) return null;
  return (
    <section className="mt-12 px-4 sm:px-0">
      <div className="mb-3 flex items-end justify-between">
        <h2 className="text-lg font-bold text-aura-ink sm:text-xl">{title}</h2>
        {href && (
          <Link href={href} className="text-sm font-semibold text-aura-terracotta">
            View all →
          </Link>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {items.map((x) => (
          <div key={x.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[19%]">
            <ProductCard product={x} />
          </div>
        ))}
      </div>
    </section>
  );
}
