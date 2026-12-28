"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useAdmin } from "@/components/admin/AdminContext";
import { IconButton, inputCls } from "@/components/admin/ui";
import { DEFAULT_LABELS, SECTION_LIMITS, formatPrice, hiddenCategoryIds, type SectionLabels, type Sections } from "@/data/products";

type ListKey = Exclude<keyof Sections, "featuredSpotlight">;

const LABEL_FIELDS: [keyof SectionLabels, string, string][] = [
  ["bestSellers", "Best Sellers section", "Homepage, product grid"],
  ["newArrivals", "New Arrivals section", "Homepage, newest products (filled in automatically)"],
  ["bestDeals", "Best Deals section", "Homepage, product grid"],
  ["testimonials", "Testimonials heading", "Product pages, above the footer"],
  ["featured", "Featured section", "Spotlight area"],
  ["exclusive", "Exclusive banners", "Bottom banner row"],
  ["navDeals", "Deals link", "Under the search bar"],
  ["navBestSellers", "Best sellers link", "Under the search bar"],
  ["navNew", "New arrivals link", "Under the search bar"],
];

const LISTS: { key: ListKey; title: string; target: number; hint: string }[] = [
  { key: "bestSellers", title: "Best Sellers", target: SECTION_LIMITS.bestSellers, hint: "5 per row on desktop, 2 rows. This grid also filters when shoppers pick a category." },
  { key: "bestDeals", title: "Best Deals", target: SECTION_LIMITS.bestDeals, hint: "One row of 5." },
  { key: "featuredLeft", title: "Featured · left column", target: SECTION_LIMITS.featuredLeft, hint: "3 compact cards." },
  { key: "featuredRight", title: "Featured · right column", target: SECTION_LIMITS.featuredRight, hint: "3 compact cards." },
];

export default function SectionsView() {
  const { content, update } = useAdmin();
  const { products, sections, categories } = content;
  const hidden = hiddenCategoryIds(categories);
  const byId = new Map(products.map((p) => [p.id, p]));
  const why = (id: string) => {
    const p = byId.get(id);
    if (!p) return "missing";
    if (p.status !== "live") return "Draft, not shown";
    if (hidden.has(p.category)) return "Category hidden";
    return "";
  };

  const move = (key: ListKey, i: number, dir: -1 | 1) =>
    update((d) => {
      const l = d.sections[key];
      const j = i + dir;
      if (j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]];
    });

  const spot = sections.featuredSpotlight ? byId.get(sections.featuredSpotlight) : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-aura-ink">Homepage sections</h1>
        <p className="text-sm text-aura-muted">Section names, and which products appear in each section and in what order.</p>
      </div>

      <section className="rounded-lg border border-black/5 bg-white p-5">
        <h2 className="font-bold text-aura-ink">Section names</h2>
        <p className="mb-4 text-sm text-aura-muted">Rename the homepage sections and the deals links under the search bar, e.g. “Super Deals” instead of “Best Deals”.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LABEL_FIELDS.map(([key, label, hint]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-sm font-semibold text-aura-ink">{label}</span>
              <input
                className={inputCls}
                value={content.labels[key]}
                maxLength={40}
                placeholder={DEFAULT_LABELS[key]}
                onChange={(e) => update((d) => void (d.labels[key] = e.target.value))}
                onBlur={(e) => !e.target.value.trim() && update((d) => void (d.labels[key] = DEFAULT_LABELS[key]))}
              />
              <span className="mt-1 block text-xs text-aura-muted">{hint}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-lg border-2 border-aura-emerald/40 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-aura-ink">Featured · big spotlight card</h2>
            <p className="text-sm text-aura-muted">The large card in the middle of Featured Products. Its description is shown too.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {spot && <SmartImage src={spot.image} alt="" category={spot.category} className="h-20 w-20 rounded-md" />}
          <label className="min-w-[240px] flex-1">
            <span className="sr-only">Spotlight product</span>
            <select
              className={inputCls}
              value={sections.featuredSpotlight}
              onChange={(e) => update((d) => (d.sections.featuredSpotlight = e.target.value))}
            >
              <option value="">No spotlight product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                  {p.status === "draft" ? " (draft)" : ""}
                </option>
              ))}
            </select>
          </label>
          {spot && why(spot.id) && <span className="text-sm font-semibold text-aura-terracotta">{why(spot.id)}</span>}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        {LISTS.map((l) => {
          const ids = sections[l.key];
          const title = l.key === "bestSellers" ? content.labels.bestSellers : l.key === "bestDeals" ? content.labels.bestDeals : l.title;
          const shown = Math.min(l.target, ids.filter((id) => !why(id)).length);
          const available = products.filter((p) => !ids.includes(p.id));
          return (
            <section key={l.key} className="rounded-lg border border-black/5 bg-white">
              <div className="flex items-start justify-between gap-3 border-b border-aura-line px-5 py-4">
                <div>
                  <h2 className="font-bold text-aura-ink">{title}</h2>
                  <p className="text-xs text-aura-muted">{l.hint}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                    shown >= l.target ? "bg-aura-sage text-aura-emerald" : "bg-aura-peach text-aura-terracotta-dark"
                  }`}
                >
                  {shown} / {l.target} shown
                </span>
              </div>
              <ol className="divide-y divide-aura-line">
                {ids.map((id, i) => {
                  const p = byId.get(id);
                  if (!p) return null;
                  const note = why(id);
                  const rank = ids.slice(0, i + 1).filter((x) => !why(x)).length;
                  return (
                    <li key={id} className={`flex items-center gap-3 px-5 py-2.5 ${note ? "opacity-60" : ""}`}>
                      <span className="w-5 text-xs font-bold text-aura-muted">{i + 1}</span>
                      <SmartImage src={p.image} alt="" category={p.category} className="h-10 w-10 shrink-0 rounded-md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-aura-ink">{p.title}</span>
                        <span className="text-xs text-aura-muted">
                          {formatPrice(p.price)}
                          {note && <span className="ml-2 font-semibold text-aura-terracotta">{note}</span>}
                          {!note && rank > l.target && <span className="ml-2 font-semibold text-aura-terracotta">Beyond {l.target}, not shown</span>}
                        </span>
                      </span>
                      <IconButton label="Move up" disabled={i === 0} onClick={() => move(l.key, i, -1)}>
                        <ArrowUp className="h-4 w-4" />
                      </IconButton>
                      <IconButton label="Move down" disabled={i === ids.length - 1} onClick={() => move(l.key, i, 1)}>
                        <ArrowDown className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        label="Remove from section"
                        className="hover:text-red-600"
                        onClick={() => update((d) => (d.sections[l.key] = d.sections[l.key].filter((x) => x !== id)))}
                      >
                        <X className="h-4 w-4" />
                      </IconButton>
                    </li>
                  );
                })}
                {!ids.length && <li className="px-5 py-6 text-sm text-aura-muted">No products yet.</li>}
              </ol>
              <div className="border-t border-aura-line px-5 py-3">
                <label>
                  <span className="sr-only">Add a product to {title}</span>
                  <select
                    className={inputCls}
                    value=""
                    onChange={(e) => e.target.value && update((d) => d.sections[l.key].push(e.target.value))}
                  >
                    <option value="">+ Add a product…</option>
                    {available.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                        {p.status === "draft" ? " (draft)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
