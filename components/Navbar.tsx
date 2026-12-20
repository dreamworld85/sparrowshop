"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Heart, Menu, Package, Search, ShoppingBag, User, X } from "lucide-react";
import TopBar from "@/components/TopBar";
import SmartImage from "@/components/SmartImage";
import Logo, { logoFor } from "@/components/Logo";
import Avatar from "@/components/shop/Avatar";
import { useStore } from "@/context/StoreContext";
import { SUBNAV_CATEGORY_COUNT, categoryLabel, categoryPath, categoryTree, formatPrice, offerFor, productUrl, searchProducts, topCategories, type SectionLabels } from "@/data/products";

/** Deals links under the search bar; their names come from Admin → Homepage sections */
const quickLinksFor = (l: SectionLabels) => [
  { label: l.navDeals, href: "/products?sort=discount" },
  { label: l.navBestSellers, href: "/products?sort=popular" },
  { label: l.navNew, href: "/products?sort=new" },
];

function IconBadge({ count, bump }: { count: number; bump?: number }) {
  return count > 0 ? (
    <span
      key={bump}
      className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] animate-bump place-items-center rounded-full bg-aura-terracotta px-1 text-[10px] font-bold leading-none text-white ring-2 ring-aura-deep"
    >
      {count > 99 ? "99+" : count}
    </span>
  ) : null;
}

export const categoryHref = (id: string) => `/products?category=${encodeURIComponent(id)}`;

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { storefront, cartCount, cartBump, wishlist, customer } = useStore();
  const quickLinks = quickLinksFor(storefront.labels);
  const categories = storefront.categories;
  const mainCategories = topCategories(categories);
  const tree = categoryTree(categories);
  const navCategories = mainCategories.slice(0, SUBNAV_CATEGORY_COUNT);
  const moreIds = new Set(mainCategories.slice(SUBNAV_CATEGORY_COUNT).map((c) => c.id));
  const moreCategories = mainCategories.slice(SUBNAV_CATEGORY_COUNT);
  const [openCat, setOpenCat] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menu, setMenu] = useState<"all" | "more" | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const results = useMemo(() => searchProducts(storefront.products, categories, query), [storefront.products, categories, query]);
  const matchedCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? categories.filter((c) => c.label.toLowerCase().includes(q)).slice(0, 3) : [];
  }, [query, categories]);

  // close menus when the page changes
  useEffect(() => {
    setSearchOpen(false);
    setDrawerOpen(false);
    setMenu(null);
  }, [pathname]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      // a click anywhere outside the category bar closes its menu
      if (navRef.current && !navRef.current.contains(e.target as Node)) setMenu(null);
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setDrawerOpen(false);
        setMenu(null);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
  }, [drawerOpen]);

  const go = (href: string) => {
    setSearchOpen(false);
    setMenu(null);
    setDrawerOpen(false);
    router.push(href);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (highlight >= 0 && results[highlight]) return go(productUrl(results[highlight]));
    const q = query.trim();
    go(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h <= 0 ? results.length - 1 : h - 1));
    }
  };

  const searchBox = (
    <div ref={searchRef} className="relative w-full">
      <form onSubmit={onSubmit} role="search" className="relative">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchOpen(true);
            setHighlight(-1);
          }}
          onFocus={() => setSearchOpen(true)}
          onKeyDown={onKeyDown}
          enterKeyHint="search"
          placeholder="Search for skincare, home decor, bags, dresses..."
          aria-label="Search products"
          className="h-11 w-full rounded-full border-0 bg-white pl-5 pr-14 text-[15px] text-aura-ink shadow-inner outline-none ring-2 ring-transparent transition placeholder:text-aura-muted focus:ring-[#ffd23f]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-12 top-1/2 -translate-y-1/2 rounded-full p-1 text-aura-muted hover:text-aura-ink"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-aura-emerald text-white transition hover:bg-aura-deep"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>
      </form>

      {searchOpen && query.trim() && (
        <div className="absolute inset-x-0 top-full z-[60] mt-2 overflow-hidden rounded-2xl border border-black/5 bg-white text-aura-ink shadow-2xl">
          {matchedCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 border-b border-aura-line px-4 py-3">
              {matchedCategories.map((c) => (
                <Link
                  key={c.id}
                  href={categoryHref(c.id)}
                  className="rounded-full bg-aura-sage px-3 py-1 text-xs font-semibold text-aura-emerald hover:bg-aura-emerald hover:text-white"
                >
                  in {categoryPath(categories, c.id)}
                </Link>
              ))}
            </div>
          )}
          {results.length ? (
            <ul className="max-h-[60vh] overflow-y-auto py-2">
              {results.map((p, i) => {
                const offer = offerFor(p);
                return (
                  <li key={p.id}>
                    <Link
                      href={productUrl(p)}
                      onMouseEnter={() => setHighlight(i)}
                      className={`flex items-center gap-3 px-4 py-2 ${i === highlight ? "bg-aura-canvas" : ""}`}
                    >
                      <SmartImage src={p.image} alt="" category={p.category} className="h-12 w-12 shrink-0 rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.title}</span>
                        <span className="text-xs text-aura-muted">
                          {categoryLabel(categories, p.category)} · <span className="font-semibold text-aura-ink">{formatPrice(offer.price)}</span>{" "}
                          {offer.mrp > offer.price && <span className="line-through">{formatPrice(offer.mrp)}</span>}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-aura-muted" />
                    </Link>
                  </li>
                );
              })}
              <li className="border-t border-aura-line">
                <Link href={`/products?q=${encodeURIComponent(query.trim())}`} className="block px-4 py-3 text-sm font-semibold text-aura-emerald hover:bg-aura-canvas">
                  See all results for “{query.trim()}”
                </Link>
              </li>
            </ul>
          ) : (
            <p className="px-4 py-5 text-sm text-aura-muted">
              No products match “{query}”. Try <b>serum</b>, <b>tote</b> or <b>candle</b>.
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-50 shadow-sm">
      <TopBar />

      {/* Main header */}
      <div className="bg-aura-deep text-white">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 lg:flex-nowrap lg:gap-8 lg:px-6">
          <div className="flex items-center gap-2">
            <button onClick={() => setDrawerOpen(true)} className="-ml-2 rounded-full p-2 transition hover:bg-white/10 lg:hidden" aria-label="Open menu">
              <Menu className="h-6 w-6" />
            </button>
            <Logo {...logoFor(storefront.appearance, "header")} />
          </div>

          <div className="order-last w-full lg:order-none lg:flex-1">{searchBox}</div>

          <div className="ml-auto flex items-center gap-1 sm:gap-2 lg:ml-0">
            <Link href="/wishlist" className="relative rounded-full p-2.5 transition hover:bg-white/10" aria-label={`Wishlist, ${wishlist.size} items`}>
              <Heart className="h-[22px] w-[22px]" />
              <IconBadge count={wishlist.size} />
            </Link>
            <Link href="/account" className="flex items-center gap-2 rounded-full p-2.5 transition hover:bg-white/10" aria-label="Account">
              {customer ? <Avatar name={customer.name} src={customer.avatar} className="h-[26px] w-[26px] text-xs" /> : <User className="h-[22px] w-[22px]" />}
              <span className="hidden max-w-[7rem] truncate text-sm font-medium xl:inline">{customer ? customer.name.split(" ")[0] : "Account"}</span>
            </Link>
            <Link
              href="/cart"
              className="relative flex items-center gap-2 rounded-full bg-white/10 py-2 pl-3 pr-4 transition hover:bg-white/15"
              aria-label={`Bag, ${cartCount} items`}
            >
              <span className="relative">
                <ShoppingBag className="h-[22px] w-[22px]" />
                <IconBadge count={cartCount} bump={cartBump} />
              </span>
              <span className="hidden text-sm font-semibold sm:inline">Bag</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Sub navigation */}
      <nav ref={navRef} onMouseLeave={() => setMenu(null)} className="relative border-b border-aura-line bg-white">
        <div className="no-scrollbar mx-auto flex max-w-[1320px] items-center gap-1 overflow-x-auto px-4 text-sm font-medium text-aura-ink lg:px-6">
          <button
            onClick={() => setMenu((m) => (m === "all" ? null : "all"))}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-3 font-semibold transition ${
              menu === "all" ? "text-aura-terracotta" : "text-aura-emerald hover:text-aura-terracotta"
            }`}
            aria-expanded={menu === "all"}
          >
            <Menu className="h-4 w-4" /> All Categories
            <ChevronDown className={`h-4 w-4 transition ${menu === "all" ? "rotate-180" : ""}`} />
          </button>
          <span className="mx-1 h-5 w-px shrink-0 bg-aura-line" />
          {quickLinks.map((l) => (
            <Link key={l.label} href={l.href} onClick={() => setMenu(null)} className="shrink-0 rounded-full px-3 py-3 transition hover:text-aura-terracotta">
              {l.label}
            </Link>
          ))}
          {navCategories.map((c) => (
            <Link key={c.id} href={categoryHref(c.id)} onClick={() => setMenu(null)} className="shrink-0 rounded-full px-3 py-3 transition hover:text-aura-terracotta">
              {c.label}
            </Link>
          ))}
          {moreCategories.length > 0 && (
            <button
              onClick={() => setMenu((m) => (m === "more" ? null : "more"))}
              className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-3 transition hover:text-aura-terracotta ${
                menu === "more" ? "text-aura-terracotta" : ""
              }`}
              aria-expanded={menu === "more"}
            >
              More <ChevronDown className={`h-4 w-4 transition ${menu === "more" ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>

        {menu && (
          <div className="absolute inset-x-0 top-full z-40 border-b border-aura-line bg-white shadow-xl">
            <div className="mx-auto grid max-h-[70vh] max-w-[1320px] grid-cols-2 gap-x-4 gap-y-5 overflow-y-auto px-4 py-5 sm:grid-cols-3 lg:grid-cols-5 lg:px-6">
              {tree
                .filter(({ cat }) => menu === "all" || moreIds.has(cat.id))
                .map(({ cat, subs }) => (
                  <div key={cat.id} className="min-w-0">
                    <Link href={categoryHref(cat.id)} onClick={() => setMenu(null)} className="block rounded-lg px-3 py-1.5 text-sm font-bold text-aura-ink transition hover:bg-aura-sage hover:text-aura-emerald">
                      {cat.label}
                    </Link>
                    {subs.map((s) => (
                      <Link
                        key={s.id}
                        href={categoryHref(s.id)}
                        onClick={() => setMenu(null)}
                        className="block truncate rounded-lg px-3 py-1 text-[13px] text-aura-muted transition hover:bg-aura-sage hover:text-aura-emerald"
                      >
                        {s.label}
                      </Link>
                    ))}
                  </div>
                ))}
              {menu === "all" && (
                <Link href="/products" onClick={() => setMenu(null)} className="self-start rounded-lg px-3 py-1.5 text-left text-sm font-semibold text-aura-terracotta hover:bg-aura-peach">
                  View everything →
                </Link>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Hamburger drawer */}
      <div className={`fixed inset-0 z-[80] ${drawerOpen ? "" : "pointer-events-none"}`} aria-hidden={!drawerOpen}>
        <div
          onClick={() => setDrawerOpen(false)}
          className={`absolute inset-0 bg-black/40 transition-opacity ${drawerOpen ? "opacity-100" : "opacity-0"}`}
        />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between bg-aura-deep px-5 py-4 text-white">
            <Logo {...logoFor(storefront.appearance, "header")} height={Math.min(storefront.appearance.headerLogoHeight, 44)} />
            <button onClick={() => setDrawerOpen(false)} className="rounded-full p-2 hover:bg-white/10" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
          </div>
          <Link href="/account" className="flex items-center gap-3 border-b border-aura-line px-5 py-4 text-[15px] font-semibold text-aura-ink">
            {customer ? <Avatar name={customer.name} src={customer.avatar} className="h-8 w-8 text-sm" /> : <User className="h-5 w-5 text-aura-emerald" />}
            {customer ? `Hi, ${customer.name.split(" ")[0]}` : "Sign in / Create account"}
          </Link>
          <div className="flex-1 overflow-y-auto p-3">
            <p className="px-3 pb-2 pt-3 text-xs font-semibold text-aura-muted">Shop by category</p>
            {tree.map(({ cat, subs }) => (
              <div key={cat.id}>
                {subs.length ? (
                  <button
                    type="button"
                    onClick={() => setOpenCat((o) => (o === cat.id ? null : cat.id))}
                    aria-expanded={openCat === cat.id}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-[15px] hover:bg-aura-canvas"
                  >
                    {cat.label}
                    <ChevronDown className={`h-4 w-4 text-aura-muted transition ${openCat === cat.id ? "rotate-180" : ""}`} />
                  </button>
                ) : (
                  <Link href={categoryHref(cat.id)} className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-[15px] hover:bg-aura-canvas">
                    {cat.label}
                    <ChevronRight className="h-4 w-4 text-aura-muted" />
                  </Link>
                )}
                {subs.length > 0 && openCat === cat.id && (
                  <div className="mb-1 ml-3 border-l-2 border-aura-line pl-2">
                    <Link href={categoryHref(cat.id)} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-aura-emerald hover:bg-aura-canvas">
                      All {cat.label}
                    </Link>
                    {subs.map((s) => (
                      <Link key={s.id} href={categoryHref(s.id)} className="block rounded-lg px-3 py-2.5 text-sm text-aura-ink/85 hover:bg-aura-canvas">
                        {s.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <p className="px-3 pb-2 pt-5 text-xs font-semibold text-aura-muted">Quick links</p>
            {[
              ...quickLinks,
              { label: "All products", href: "/products" },
              { label: "My orders", href: "/account" },
              { label: "Track an order", href: "/track" },
              { label: "Wishlist", href: "/wishlist" },
            ].map((l) => (
              <Link key={l.label} href={l.href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] hover:bg-aura-canvas">
                {l.label === "Track an order" && <Package className="h-4 w-4 text-aura-muted" />}
                {l.label}
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </header>
  );
}
