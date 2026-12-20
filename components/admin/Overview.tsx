"use client";

import { ArrowRight, CircleCheck, ImageOff, Plus, TriangleAlert } from "lucide-react";
import { useAdmin, type View } from "@/components/admin/AdminContext";
import { Button } from "@/components/admin/ui";
import { BANNER_GROUPS, SECTION_LIMITS, categoryPath, hiddenCategoryIds } from "@/data/products";
import { stockTotal } from "@/components/admin/ProductsView";
import { useOrders } from "@/components/admin/OrdersView";
import { formatPrice } from "@/data/products";

const TARGETS = SECTION_LIMITS;

export default function Overview() {
  const { content, go, openProduct, inventory } = useAdmin();
  const { products, categories, banners, sections } = content;

  const { orders } = useOrders();
  const counted = (orders ?? []).filter((o) => o.status !== "cancelled" && o.status !== "pending_payment");
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const weekAgo = Date.now() - 7 * 86400000;
  const sales = {
    today: counted.filter((o) => o.createdAt >= startOfDay.getTime()),
    week: counted.filter((o) => o.createdAt >= weekAgo),
    toShip: (orders ?? []).filter((o) => o.status === "placed" || o.status === "confirmed" || o.status === "packed").length,
  };
  const live = products.filter((p) => p.status === "live");
  const hiddenCats = hiddenCategoryIds(categories);
  const activeBanners = Object.values(banners).flat().filter((b) => b.active !== false);

  type Issue = { text: string; action: string; onClick: () => void };
  const issues: Issue[] = [];
  for (const p of products) {
    if (!p.image) issues.push({ text: `“${p.title}” has no photo`, action: "Add photo", onClick: () => openProduct(p.id) });
    if (p.price <= 0) issues.push({ text: `“${p.title}” has no price`, action: "Fix price", onClick: () => openProduct(p.id) });
    else if (p.price > p.mrp) issues.push({ text: `“${p.title}” costs more than its MRP`, action: "Fix price", onClick: () => openProduct(p.id) });
    if (!categories.some((c) => c.id === p.category))
      issues.push({ text: `“${p.title}” has no category`, action: "Pick category", onClick: () => openProduct(p.id) });
  }
  for (const g of BANNER_GROUPS)
    banners[g.id].forEach((b, i) => {
      if (b.active !== false && !b.images.some(Boolean))
        issues.push({ text: `${g.label} banner ${i + 1} has no image`, action: "Open banners", onClick: () => go("banners", g.id) });
    });
  const sectionRows: { key: keyof typeof TARGETS | "featuredSpotlight"; label: string; ids: string[]; target: number }[] = [
    { key: "bestSellers", label: content.labels.bestSellers, ids: sections.bestSellers, target: TARGETS.bestSellers },
    { key: "bestDeals", label: content.labels.bestDeals, ids: sections.bestDeals, target: TARGETS.bestDeals },
    { key: "featuredLeft", label: "Featured · left", ids: sections.featuredLeft, target: TARGETS.featuredLeft },
    { key: "featuredSpotlight", label: "Featured · spotlight", ids: sections.featuredSpotlight ? [sections.featuredSpotlight] : [], target: 1 },
    { key: "featuredRight", label: "Featured · right", ids: sections.featuredRight, target: TARGETS.featuredRight },
  ];
  const showing = (ids: string[]) =>
    ids.filter((id) => {
      const p = products.find((x) => x.id === id);
      return p && p.status === "live" && !hiddenCats.has(p.category);
    }).length;
  for (const s of sectionRows) {
    const n = showing(s.ids);
    if (n < s.target)
      issues.push({
        text: `${s.label} shows ${n} of ${s.target} products`,
        action: "Arrange",
        onClick: () => go("sections"),
      });
  }

  const stats: { label: string; value: number; sub: string; view: View; filter?: string }[] = [
    { label: "Live products", value: live.length, sub: `${products.length - live.length} in drafts`, view: "products" },
    { label: "Categories", value: categories.filter((c) => !c.parent && !hiddenCats.has(c.id)).length, sub: `${categories.filter((c) => c.parent).length} subcategories · ${hiddenCats.size} hidden`, view: "categories" },
    { label: "Active banners", value: activeBanners.length, sub: `${Object.values(banners).flat().length} in total`, view: "banners" },
    { label: "Needs attention", value: issues.length, sub: issues.length ? "see list below" : "all good", view: "overview" },
  ];

  const lowStock = products
    .filter((p) => p.status === "live" && stockTotal(p, inventory) <= 5)
    .sort((a, b) => stockTotal(a, inventory) - stockTotal(b, inventory))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-aura-ink">Store overview</h1>
          <p className="text-sm text-aura-muted">Sales, stock and everything on the AURA shop, at a glance.</p>
        </div>
        <Button variant="accent" onClick={() => openProduct("new")}>
          <Plus className="h-4 w-4" /> Add product
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Orders today", value: String(sales.today.length), sub: formatPrice(sales.today.reduce((a, o) => a + o.total, 0)) },
          { label: "Sales, last 7 days", value: formatPrice(sales.week.reduce((a, o) => a + o.total, 0)), sub: `${sales.week.length} orders` },
          { label: "To pack & ship", value: String(sales.toShip), sub: sales.toShip ? "open Orders" : "all caught up" },
          {
            label: "Average order",
            value: formatPrice(counted.length ? counted.reduce((a, o) => a + o.total, 0) / counted.length : 0),
            sub: `${counted.length} orders all time`,
          },
        ].map((s) => (
          <button
            key={s.label}
            onClick={() => go("orders")}
            className="rounded-lg border border-aura-emerald/15 bg-aura-deep p-4 text-left text-white transition hover:shadow-md"
          >
            <p className="text-sm font-medium text-white/70">{s.label}</p>
            <p className="mt-1 text-2xl font-extrabold sm:text-3xl">{orders ? s.value : "…"}</p>
            <p className="text-xs text-white/60">{s.sub}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <button
            key={s.label}
            onClick={() => go(s.view)}
            className="rounded-lg border border-black/5 bg-white p-4 text-left transition hover:border-aura-emerald/30 hover:shadow-md"
          >
            <p className="text-sm font-medium text-aura-muted">{s.label}</p>
            <p className={`mt-1 text-3xl font-extrabold ${s.label === "Needs attention" && s.value ? "text-aura-terracotta" : "text-aura-ink"}`}>
              {s.value}
            </p>
            <p className="text-xs text-aura-muted">{s.sub}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <section className="rounded-lg border border-black/5 bg-white">
          <h2 className="border-b border-aura-line px-5 py-4 font-bold text-aura-ink">Needs attention</h2>
          {issues.length ? (
            <ul className="divide-y divide-aura-line">
              {issues.slice(0, 12).map((i, n) => (
                <li key={n} className="flex items-center gap-3 px-5 py-3">
                  {i.text.includes("photo") || i.text.includes("image") ? (
                    <ImageOff className="h-4 w-4 shrink-0 text-aura-terracotta" />
                  ) : (
                    <TriangleAlert className="h-4 w-4 shrink-0 text-aura-terracotta" />
                  )}
                  <span className="min-w-0 flex-1 text-sm text-aura-ink">{i.text}</span>
                  <button onClick={i.onClick} className="shrink-0 text-sm font-semibold text-aura-emerald hover:underline">
                    {i.action}
                  </button>
                </li>
              ))}
              {issues.length > 12 && <li className="px-5 py-3 text-sm text-aura-muted">+ {issues.length - 12} more</li>}
            </ul>
          ) : (
            <p className="flex items-center gap-2 px-5 py-6 text-sm text-aura-muted">
              <CircleCheck className="h-5 w-5 text-aura-emerald" /> Nothing to fix. The landing page is complete.
            </p>
          )}
        </section>

        <section className="rounded-lg border border-black/5 bg-white">
          <h2 className="border-b border-aura-line px-5 py-4 font-bold text-aura-ink">Landing page, top to bottom</h2>
          <ol className="divide-y divide-aura-line text-sm">
            {[
              { label: "Category strip", detail: `${categories.filter((c) => !c.parent && !hiddenCats.has(c.id)).length} tiles`, view: "categories" as View },
              { label: "Hero banners", detail: `${banners.hero.filter((b) => b.active !== false).length} active`, view: "banners" as View },
              ...sectionRows.slice(0, 1).map((s) => ({ label: s.label, detail: `${showing(s.ids)} products`, view: "sections" as View })),
              { label: "Mini banners", detail: `${banners.mini.filter((b) => b.active !== false).length} active`, view: "banners" as View },
              { label: content.labels.bestDeals, detail: `${showing(sections.bestDeals)} products`, view: "sections" as View },
              { label: "Mid-page banners", detail: `${banners.mid.filter((b) => b.active !== false).length} active`, view: "banners" as View },
              {
                label: "Featured Products",
                detail: `${showing(sections.featuredLeft) + showing(sections.featuredRight) + showing(sections.featuredSpotlight ? [sections.featuredSpotlight] : [])} products`,
                view: "sections" as View,
              },
              { label: "Exclusive banners", detail: `${banners.exclusive.filter((b) => b.active !== false).length} active`, view: "banners" as View },
            ].map((r, i) => (
              <li key={r.label}>
                <button onClick={() => go(r.view)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-aura-canvas">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-aura-sage text-xs font-bold text-aura-emerald">{i + 1}</span>
                  <span className="flex-1 font-medium text-aura-ink">{r.label}</span>
                  <span className="text-aura-muted">{r.detail}</span>
                  <ArrowRight className="h-4 w-4 text-aura-muted" />
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {lowStock.length > 0 && (
        <section className="rounded-lg border border-black/5 bg-white">
          <h2 className="border-b border-aura-line px-5 py-4 font-bold text-aura-ink">Low stock (5 or fewer)</h2>
          <ul className="divide-y divide-aura-line">
            {lowStock.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="flex-1 text-aura-ink">{p.title}</span>
                <span className="text-aura-muted">{categoryPath(categories, p.category)}</span>
                <span className="w-16 text-right font-semibold text-aura-terracotta">{stockTotal(p, inventory) <= 0 ? "Sold out" : `${stockTotal(p, inventory)} left`}</span>
                <button onClick={() => openProduct(p.id)} className="font-semibold text-aura-emerald hover:underline">
                  Edit
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
