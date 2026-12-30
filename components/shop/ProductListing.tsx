"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDownUp, Check, ChevronRight, SlidersHorizontal, Star, X } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { useStore } from "@/context/StoreContext";
import {
  categoryFamily,
  categoryLabel,
  categoryPath,
  categoryTree,
  discountPercent,
  parentCategory,
  rootCategoryId,
  isColourOption,
  offerFor,
  totalStock,
  type ShopProduct,
} from "@/data/products";

export interface ListingParams {
  q?: string;
  category?: string;
  sort?: string;
  price?: string;
  rating?: string;
  discount?: string;
  colour?: string;
  size?: string;
  instock?: string;
}

type Sort = "relevance" | "popular" | "price-asc" | "price-desc" | "new" | "discount";
const SORTS: { id: Sort; label: string }[] = [
  { id: "relevance", label: "Relevance" },
  { id: "popular", label: "Popularity" },
  { id: "price-asc", label: "Price: Low to High" },
  { id: "price-desc", label: "Price: High to Low" },
  { id: "new", label: "Newest First" },
  { id: "discount", label: "Biggest Discount" },
];
const PRICE_BUCKETS = [
  { id: "0-499", label: "Under ₹500", min: 0, max: 499 },
  { id: "500-999", label: "₹500 – ₹999", min: 500, max: 999 },
  { id: "1000-1999", label: "₹1,000 – ₹1,999", min: 1000, max: 1999 },
  { id: "2000-", label: "₹2,000 & above", min: 2000, max: Infinity },
];
const RATINGS = ["4", "3"];
const DISCOUNTS = ["50", "40", "25", "10"];
const PAGE = 20;

const list = (s?: string) => (s ? s.split(",").filter(Boolean) : []);
const sizeOptionName = /size|capacity|diameter|pack|weight/i;

/** 0 = no match; higher = better match (title hits count double) */
function matches(p: ShopProduct, terms: string[], labelFor: (id: string) => string) {
  if (!terms.length) return 1;
  const hay = `${p.title} ${labelFor(p.category)} ${p.options.flatMap((o) => o.values.map((v) => v.label)).join(" ")} ${p.highlights.join(" ")}`.toLowerCase();
  if (!terms.every((t) => hay.includes(t))) return 0;
  return terms.reduce((s, t) => s + (p.title.toLowerCase().includes(t) ? 2 : 1), 0);
}

export default function ProductListing({ initial }: { initial: ListingParams }) {
  const { storefront } = useStore();
  const all = storefront.products;
  const cats = storefront.categories;

  const [q] = useState(initial.q?.trim() ?? "");
  const [sort, setSort] = useState<Sort>(
    SORTS.some((s) => s.id === initial.sort) ? (initial.sort as Sort) : initial.q ? "relevance" : "popular"
  );
  const [category, setCategory] = useState<string[]>(list(initial.category));
  const [price, setPrice] = useState<string[]>(list(initial.price));
  const [rating, setRating] = useState(initial.rating ?? "");
  const [discount, setDiscount] = useState(initial.discount ?? "");
  const [colour, setColour] = useState<string[]>(list(initial.colour));
  const [size, setSize] = useState<string[]>(list(initial.size));
  const [inStock, setInStock] = useState(initial.instock === "1");
  const [shown, setShown] = useState(PAGE);
  const [sheet, setSheet] = useState<"sort" | "filter" | null>(null);
  const more = useRef<HTMLDivElement>(null);

  /* facets available across the catalogue */
  const facets = useMemo(() => {
    const colours = new Map<string, string | undefined>();
    const sizes = new Set<string>();
    for (const p of all)
      for (const o of p.options) {
        if (isColourOption(o)) o.values.forEach((v) => colours.set(v.label, v.hex));
        else if (sizeOptionName.test(o.name)) o.values.forEach((v) => sizes.add(v.label));
      }
    return { colours: [...colours.entries()], sizes: [...sizes] };
  }, [all]);

  const terms = useMemo(() => q.toLowerCase().split(/\s+/).filter(Boolean), [q]);
  const labelFor = (id: string) => categoryLabel(cats, id);
  const pathFor = (id: string) => categoryPath(cats, id);
  // a main category includes all of its subcategories
  const catSet = useMemo(() => new Set(category.flatMap((id) => [...categoryFamily(cats, id)])), [category, cats]);
  const tree = useMemo(() => categoryTree(cats), [cats]);

  const results = useMemo(() => {
    const priceRanges = PRICE_BUCKETS.filter((b) => price.includes(b.id));
    const rows = all
      .map((p) => ({ p, score: matches(p, terms, pathFor), offer: offerFor(p) }))
      .filter(({ p, score, offer }) => {
        if (!score) return false;
        if (category.length && !catSet.has(p.category)) return false;
        if (priceRanges.length && !priceRanges.some((b) => offer.price >= b.min && offer.price <= b.max)) return false;
        if (rating && p.rating < Number(rating)) return false;
        if (discount && discountPercent(offer) < Number(discount)) return false;
        if (inStock && totalStock(p) <= 0) return false;
        const vals = (pred: (n: string, isColour: boolean) => boolean) =>
          p.options.filter((o) => pred(o.name, isColourOption(o))).flatMap((o) => o.values.map((v) => v.label));
        if (colour.length && !vals((_, c) => c).some((v) => colour.includes(v))) return false;
        if (size.length && !vals((n, c) => !c && sizeOptionName.test(n)).some((v) => size.includes(v))) return false;
        return true;
      });
    const pop = (p: ShopProduct) => p.rating * Math.log10(p.reviews + 10);
    rows.sort((a, b) => {
      // sold-out items always sink to the bottom
      const sa = totalStock(a.p) > 0 ? 0 : 1;
      const sb = totalStock(b.p) > 0 ? 0 : 1;
      if (sa !== sb) return sa - sb;
      switch (sort) {
        case "price-asc":
          return a.offer.price - b.offer.price;
        case "price-desc":
          return b.offer.price - a.offer.price;
        case "new":
          return (b.p.createdAt ?? 0) - (a.p.createdAt ?? 0);
        case "discount":
          return discountPercent(b.offer) - discountPercent(a.offer);
        case "relevance":
          return b.score - a.score || pop(b.p) - pop(a.p);
        default:
          return pop(b.p) - pop(a.p);
      }
    });
    return rows.map((r) => r.p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, terms, catSet, price, rating, discount, colour, size, inStock, sort]);

  /* keep the address bar in sync so results can be shared / bookmarked */
  useEffect(() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (category.length) sp.set("category", category.join(","));
    if (sort !== (q ? "relevance" : "popular")) sp.set("sort", sort);
    if (price.length) sp.set("price", price.join(","));
    if (rating) sp.set("rating", rating);
    if (discount) sp.set("discount", discount);
    if (colour.length) sp.set("colour", colour.join(","));
    if (size.length) sp.set("size", size.join(","));
    if (inStock) sp.set("instock", "1");
    const qs = sp.toString();
    window.history.replaceState(window.history.state, "", qs ? `/products?${qs}` : "/products");
    setShown(PAGE);
  }, [q, category, sort, price, rating, discount, colour, size, inStock]);

  /* infinite scroll */
  useEffect(() => {
    const el = more.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setShown((n) => n + PAGE), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [results.length, shown]);

  const toggle = (arr: string[], set: (v: string[]) => void, v: string) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const chips: { label: string; clear: () => void }[] = [
    ...category.map((c) => ({ label: labelFor(c), clear: () => toggle(category, setCategory, c) })),
    ...price.map((p) => ({ label: PRICE_BUCKETS.find((b) => b.id === p)?.label ?? p, clear: () => toggle(price, setPrice, p) })),
    ...(rating ? [{ label: `${rating}★ & above`, clear: () => setRating("") }] : []),
    ...(discount ? [{ label: `${discount}% or more off`, clear: () => setDiscount("") }] : []),
    ...colour.map((c) => ({ label: c, clear: () => toggle(colour, setColour, c) })),
    ...size.map((s) => ({ label: s, clear: () => toggle(size, setSize, s) })),
    ...(inStock ? [{ label: "In stock only", clear: () => setInStock(false) }] : []),
  ];
  const clearAll = () => {
    setCategory([]);
    setPrice([]);
    setRating("");
    setDiscount("");
    setColour([]);
    setSize([]);
    setInStock(false);
  };

  // chips: main categories, or — inside one category — that category and its subcategories

  const heading = q ? `Results for “${q}”` : category.length === 1 ? labelFor(category[0]) : "All products";

  const filters = (
    <div className="divide-y divide-aura-line">
      <FilterGroup title="Category">
        {tree.map(({ cat, subs }) => {
          const open = category.includes(cat.id) || subs.some((x) => category.includes(x.id));
          return (
            <div key={cat.id}>
              <Check2
                on={category.includes(cat.id)}
                onClick={() =>
                  // picking a main category replaces its single subcategories
                  setCategory((cur) => (cur.includes(cat.id) ? cur.filter((x) => x !== cat.id) : [...cur.filter((x) => !subs.some((s) => s.id === x)), cat.id]))
                }
              >
                {cat.label}
              </Check2>
              {open && subs.length > 0 && (
                <div className="ml-2 border-l border-aura-line pl-4">
                  {subs.map((x) => (
                    <Check2
                      key={x.id}
                      on={category.includes(x.id) || category.includes(cat.id)}
                      onClick={() =>
                        setCategory((cur) => {
                          // unticking one subcategory of a ticked main category keeps the others
                          if (cur.includes(cat.id)) return [...cur.filter((y) => y !== cat.id), ...subs.filter((s) => s.id !== x.id).map((s) => s.id)];
                          return cur.includes(x.id) ? cur.filter((y) => y !== x.id) : [...cur, x.id];
                        })
                      }
                    >
                      <span className="text-[13px]">{x.label}</span>
                    </Check2>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </FilterGroup>
      <FilterGroup title="Price">
        {PRICE_BUCKETS.map((b) => (
          <Check2 key={b.id} on={price.includes(b.id)} onClick={() => toggle(price, setPrice, b.id)}>
            {b.label}
          </Check2>
        ))}
      </FilterGroup>
      {facets.colours.length > 0 && (
        <FilterGroup title="Colour">
          <div className="flex flex-wrap gap-2 pt-1">
            {facets.colours.map(([label, hex]) => (
              <button
                key={label}
                onClick={() => toggle(colour, setColour, label)}
                aria-pressed={colour.includes(label)}
                className={`flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs font-medium transition ${
                  colour.includes(label) ? "border-aura-emerald bg-aura-sage text-aura-emerald" : "border-black/10 hover:border-aura-emerald/40"
                }`}
              >
                <span className="h-5 w-5 rounded-full ring-1 ring-black/10" style={{ background: hex ?? "#ddd" }} />
                {label}
              </button>
            ))}
          </div>
        </FilterGroup>
      )}
      {facets.sizes.length > 0 && (
        <FilterGroup title="Size">
          <div className="flex flex-wrap gap-2 pt-1">
            {facets.sizes.map((s) => (
              <button
                key={s}
                onClick={() => toggle(size, setSize, s)}
                aria-pressed={size.includes(s)}
                className={`min-w-11 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  size.includes(s) ? "border-aura-emerald bg-aura-emerald text-white" : "border-black/10 hover:border-aura-emerald/40"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </FilterGroup>
      )}
      <FilterGroup title="Customer rating">
        {RATINGS.map((r) => (
          <Check2 key={r} radio on={rating === r} onClick={() => setRating(rating === r ? "" : r)}>
            <span className="inline-flex items-center gap-1">
              {r} <Star className="h-3.5 w-3.5 fill-aura-emerald text-aura-emerald" /> & above
            </span>
          </Check2>
        ))}
      </FilterGroup>
      <FilterGroup title="Discount">
        {DISCOUNTS.map((d) => (
          <Check2 key={d} radio on={discount === d} onClick={() => setDiscount(discount === d ? "" : d)}>
            {d}% or more
          </Check2>
        ))}
      </FilterGroup>
      <FilterGroup title="Availability">
        <Check2 on={inStock} onClick={() => setInStock(!inStock)}>
          Hide out of stock
        </Check2>
      </FilterGroup>
    </div>
  );

  return (
    <main className="mx-auto max-w-[1320px] px-3 pb-24 pt-4 sm:px-4 lg:px-6 lg:pb-8">
      {/* breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1 text-xs text-aura-muted">
        <Link href="/" className="hover:text-aura-emerald">
          Home
        </Link>
        <ChevronRight className="h-3 w-3" />
        <Link href="/products" className="hover:text-aura-emerald">
          Products
        </Link>
        {category.length === 1 && parentCategory(cats, category[0]) && (
          <>
            <ChevronRight className="h-3 w-3" />
            <button onClick={() => setCategory([rootCategoryId(cats, category[0])])} className="hover:text-aura-emerald">
              {parentCategory(cats, category[0])!.label}
            </button>
          </>
        )}
        {category.length === 1 && (
          <>
            <ChevronRight className="h-3 w-3" />
            <span className="text-aura-ink">{labelFor(category[0])}</span>
          </>
        )}
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* desktop filters */}
        <aside className="hidden self-start rounded-lg border border-aura-line bg-white lg:sticky lg:top-[150px] lg:block lg:max-h-[calc(100vh-170px)] lg:overflow-y-auto">
          <div className="flex items-center justify-between border-b border-aura-line px-4 py-3">
            <h2 className="font-bold text-aura-ink">Filters</h2>
            {chips.length > 0 && (
              <button onClick={clearAll} className="text-xs font-bold text-aura-terracotta">
                Clear all
              </button>
            )}
          </div>
          <div className="px-4">{filters}</div>
        </aside>

        <section aria-label="Products" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-aura-ink sm:text-2xl">{heading}</h1>
              <p className="text-sm text-aura-muted">
                {results.length} product{results.length === 1 ? "" : "s"}
              </p>
            </div>
            {/* desktop sort tabs */}
            <div className="hidden items-center gap-1 text-sm lg:flex">
              <span className="mr-1 font-semibold text-aura-ink">Sort by</span>
              {SORTS.filter((s) => s.id !== "relevance" || q).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSort(s.id)}
                  className={`rounded-full px-3 py-1.5 font-medium transition ${
                    sort === s.id ? "bg-aura-emerald text-white" : "text-aura-ink/75 hover:bg-white hover:text-aura-emerald"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {chips.map((c) => (
                <button
                  key={c.label}
                  onClick={c.clear}
                  className="inline-flex items-center gap-1 rounded-full bg-aura-sage px-3 py-1.5 text-xs font-semibold text-aura-emerald hover:bg-aura-emerald hover:text-white"
                >
                  {c.label} <X className="h-3 w-3" />
                </button>
              ))}
              <button onClick={clearAll} className="px-2 text-xs font-bold text-aura-terracotta">
                Clear all
              </button>
            </div>
          )}

          {results.length === 0 ? (
            <div className="rounded-lg border border-aura-line bg-white px-6 py-16 text-center">
              <p className="text-lg font-bold text-aura-ink">No products match</p>
              <p className="mt-1 text-sm text-aura-muted">Try removing a filter or searching for something else.</p>
              <div className="mt-5 flex justify-center gap-2">
                {chips.length > 0 && (
                  <button onClick={clearAll} className="rounded-lg bg-aura-emerald px-5 py-2.5 text-sm font-semibold text-white">
                    Clear filters
                  </button>
                )}
                <Link href="/products" className="rounded-lg border border-black/10 px-5 py-2.5 text-sm font-semibold text-aura-ink">
                  See all products
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
                {results.slice(0, shown).map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {shown < results.length && (
                <div ref={more} className="flex justify-center py-8">
                  <button
                    onClick={() => setShown((n) => n + PAGE)}
                    className="rounded-full border border-aura-emerald/30 bg-white px-6 py-2.5 text-sm font-semibold text-aura-emerald"
                  >
                    Show more ({results.length - shown} left)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* mobile sort / filter bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t border-aura-line bg-white shadow-[0_-4px_20px_rgba(0,0,0,0.06)] lg:hidden">
        <button onClick={() => setSheet("sort")} className="flex h-14 items-center justify-center gap-2 border-r border-aura-line text-sm font-semibold text-aura-ink">
          <ArrowDownUp className="h-4 w-4" /> Sort
          <span className="max-w-[6.5rem] truncate text-xs font-normal text-aura-muted">{SORTS.find((s) => s.id === sort)?.label}</span>
        </button>
        <button onClick={() => setSheet("filter")} className="flex h-14 items-center justify-center gap-2 text-sm font-semibold text-aura-ink">
          <SlidersHorizontal className="h-4 w-4" /> Filter
          {chips.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-aura-terracotta px-1 text-[11px] text-white">{chips.length}</span>}
        </button>
      </div>

      {sheet && (
        <BottomSheet title={sheet === "sort" ? "Sort by" : "Filters"} onClose={() => setSheet(null)}>
          {sheet === "sort" ? (
            <div className="py-1">
              {SORTS.filter((s) => s.id !== "relevance" || q).map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setSort(s.id);
                    setSheet(null);
                  }}
                  className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[15px]"
                >
                  <span className={sort === s.id ? "font-bold text-aura-emerald" : "text-aura-ink"}>{s.label}</span>
                  {sort === s.id && <Check className="h-5 w-5 text-aura-emerald" />}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="px-5">{filters}</div>
              <div className="sticky bottom-0 grid grid-cols-2 gap-2 border-t border-aura-line bg-white p-3">
                <button onClick={clearAll} className="h-12 rounded-lg border border-black/10 text-sm font-semibold text-aura-ink">
                  Clear all
                </button>
                <button onClick={() => setSheet(null)} className="h-12 rounded-lg bg-aura-terracotta text-sm font-bold text-white">
                  Show {results.length} products
                </button>
              </div>
            </>
          )}
        </BottomSheet>
      )}
    </main>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 py-4">
      <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-aura-muted">{title}</legend>
      <div className="space-y-1">{children}</div>
    </fieldset>
  );
}

function Check2({ on, onClick, children, radio = false }: { on: boolean; onClick: () => void; children: ReactNode; radio?: boolean }) {
  return (
    <button onClick={onClick} role={radio ? "radio" : "checkbox"} aria-checked={on} className="flex w-full items-center gap-2.5 rounded-md py-1.5 text-left text-sm text-aura-ink hover:text-aura-emerald">
      <span
        className={`grid h-[18px] w-[18px] shrink-0 place-items-center border transition ${radio ? "rounded-full" : "rounded"} ${
          on ? "border-aura-emerald bg-aura-emerald text-white" : "border-black/25 bg-white"
        }`}
      >
        {on && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      {children}
    </button>
  );
}

export function BottomSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", esc);
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[85] flex items-end bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full animate-toast-in flex-col rounded-t-2xl bg-white"
      >
        <div className="flex items-center justify-between border-b border-aura-line px-5 py-4">
          <h2 className="text-base font-bold text-aura-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-aura-muted hover:bg-black/5">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
