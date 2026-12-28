"use client";

import { GST_RATES } from "@/data/gst";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, Copy, ImagePlus, LoaderCircle, Plus, Star, Trash2, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { clone, uniqueId, useAdmin } from "@/components/admin/AdminContext";
import { Button, Field, IconButton, ImageDrop, Modal, Toggle, inputCls, uploadImage } from "@/components/admin/ui";
import CategoryPicker from "@/components/admin/CategoryPicker";
import CustomHtml from "@/components/shop/CustomHtml";
import TestimonialForm, { newTestimonial } from "@/components/admin/TestimonialForm";
import {
  buildVariants,
  discountPercent,
  formatPrice,
  nextSku,
  formatReviews,
  isColourOption,
  guessHex,
  slugify,
  variantId,
  type Product,
  type ProductOption,
  type Sections,
  type Testimonial,
  type Variant, MARKETPLACES, cleanMarketLink, type Marketplace } from "@/data/products";

type FeaturedSlot = "none" | "left" | "spotlight" | "right";
const OPTION_SUGGESTIONS = ["Colour", "Size", "Capacity", "Pack", "Material", "Weight", "Diameter"];
const vkey = (values: string[]) => values.join("|");
const smallBase = "h-9 rounded-md border border-black/10 bg-white px-2 text-sm outline-none focus:border-aura-emerald";
const smallInput = `${smallBase} w-full`;

export default function ProductEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const { content, update, notify, library, inventory, setStock } = useAdmin();
  const isNew = id === "new";
  const existing = content.products.find((p) => p.id === id);

  const [p, setP] = useState<Product>(() =>
    existing
      ? clone(existing)
      : {
          id: "",
          title: "",
          category: content.categories[0]?.id ?? "",
          price: 0,
          mrp: 0,
          rating: 4.5,
          reviews: 0,
          image: "",
          gallery: [],
          description: "",
          details: "",
          highlights: [],
          options: [],
          variants: [],
          // the next number in the shop's own SKU series: GSKL-1, GSKL-2, …
          sku: nextSku(content.products),
          status: "live",
          createdAt: Date.now(),
        }
  );
  /** stock keyed by "values joined with |" ("" for a product without options) */
  const [stock, setStockLocal] = useState<Record<string, number>>(() => {
    if (!existing) return { "": 20 };
    const out: Record<string, number> = { "": inventory[existing.id] ?? 0 };
    for (const v of existing.variants) out[vkey(v.values)] = inventory[v.id] ?? 0;
    return out;
  });

  const s = content.sections;
  const [inBest, setInBest] = useState(!isNew && s.bestSellers.includes(id));
  const [inDeals, setInDeals] = useState(!isNew && s.bestDeals.includes(id));
  const [featured, setFeatured] = useState<FeaturedSlot>(() =>
    isNew ? "none" : s.featuredSpotlight === id ? "spotlight" : s.featuredLeft.includes(id) ? "left" : s.featuredRight.includes(id) ? "right" : "none"
  );
  /** this product's own testimonials, saved together with the product */
  const [testimonials, setTestimonials] = useState<Testimonial[]>(() => (isNew ? [] : clone(content.testimonials.filter((t) => t.product === id))));
  const [tried, setTried] = useState(false);
  const [newHighlight, setNewHighlight] = useState("");
  const [bulk, setBulk] = useState({ price: "", mrp: "", stock: "" });

  const usesVariants = p.options.length > 0;

  const errors = useMemo(() => {
    const e: Partial<Record<"title" | "category" | "price" | "mrp" | "options" | "variants", string>> = {};
    if (!p.title.trim()) e.title = "Give the product a name.";
    if (!p.category) e.category = "Choose a category.";
    if (usesVariants) {
      if (p.options.some((o) => !o.name.trim() || !o.values.length)) e.options = "Each option needs a name and at least one value.";
      else if (new Set(p.options.map((o) => o.name.trim().toLowerCase())).size !== p.options.length) e.options = "Two options have the same name.";
      if (p.variants.some((v) => !(v.price > 0))) e.variants = "Every variant needs a price.";
      else if (p.variants.some((v) => v.mrp < v.price)) e.variants = "MRP can't be lower than the price.";
    } else {
      if (!(p.price > 0)) e.price = "Enter the selling price.";
      if (!(p.mrp > 0)) e.mrp = "Enter the MRP.";
      else if (p.price > p.mrp) e.mrp = "MRP should be the same or higher than the price.";
    }
    return e;
  }, [p, usesVariants]);

  if (!isNew && !existing) return null;

  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }));
  /** What's typed in the marketplace link boxes (kept even while not a valid link yet) */
  const [linkDraft, setLinkDraft] = useState<Partial<Record<Marketplace, string>>>({});
  const num = (v: string) => (v === "" ? 0 : Number(v));

  /* ---------- options ---------- */
  const setOptions = (options: ProductOption[]) =>
    setP((x) => {
      const draftId = x.id || "new";
      const variants = buildVariants({ id: draftId, price: x.price, mrp: x.mrp, options, variants: x.variants });
      return { ...x, options, variants };
    });
  const addOption = () => {
    const used = new Set(p.options.map((o) => o.name.toLowerCase()));
    const name = OPTION_SUGGESTIONS.find((n) => !used.has(n.toLowerCase())) ?? "Option";
    setOptions([...p.options, { name, values: [] }]);
  };
  const updateOption = (i: number, patch: Partial<ProductOption>) => setOptions(p.options.map((o, n) => (n === i ? { ...o, ...patch } : o)));
  const addValue = (i: number, raw: string) => {
    const o = p.options[i];
    const labels = raw
      .split(",")
      .map((x) => x.trim())
      .filter((x) => x && !o.values.some((v) => v.label.toLowerCase() === x.toLowerCase()));
    if (!labels.length) return;
    updateOption(i, { values: [...o.values, ...labels.map((label) => ({ label, hex: isColourOption(o) ? guessHex(label) ?? "#cccccc" : undefined }))] });
  };
  const setVariant = (v: Variant, patch: Partial<Variant>) =>
    setP((x) => ({ ...x, variants: x.variants.map((y) => (vkey(y.values) === vkey(v.values) ? { ...y, ...patch } : y)) }));

  const applyBulk = () => {
    setP((x) => ({
      ...x,
      variants: x.variants.map((v) => ({ ...v, price: bulk.price ? Number(bulk.price) : v.price, mrp: bulk.mrp ? Number(bulk.mrp) : v.mrp })),
    }));
    if (bulk.stock) setStockLocal((st) => ({ ...st, ...Object.fromEntries(p.variants.map((v) => [vkey(v.values), Number(bulk.stock)])) }));
    setBulk({ price: "", mrp: "", stock: "" });
  };

  /* ---------- save ---------- */
  const saveIt = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    const finalId = isNew ? uniqueId(slugify(p.title), content.products.map((x) => x.id)) : id;
    // every product gets a SKU; empty variant SKUs become GSKL-12-1, GSKL-12-2, …
    const sku = (p.sku ?? "").trim() || nextSku(content.products.filter((x) => x.id !== id));
    const variants = p.variants.map((v, i) => ({ ...v, id: variantId(finalId, v.values), sku: (v.sku ?? "").trim() || `${sku}-${i + 1}` }));
    const lowest = variants.length ? variants.reduce((a, b) => (b.price < a.price ? b : a)) : null;
    const record: Product = {
      ...p,
      id: finalId,
      title: p.title.trim(),
      sku,
      variants,
      // keep a "from" price on the product too, so lists and exports make sense
      price: lowest ? lowest.price : p.price,
      mrp: lowest ? Math.max(lowest.mrp, lowest.price) : p.mrp,
      gallery: p.gallery.filter(Boolean),
      highlights: p.highlights.filter((h) => h.trim()),
    };
    update((d) => {
      // this product's testimonials: the editor's list replaces the saved one, keeping its place in the order
      const mine = testimonials.map((t) => ({ ...t, product: finalId }));
      const at = d.testimonials.findIndex((t) => t.product === id);
      const rest = d.testimonials.filter((t) => isNew || t.product !== id);
      d.testimonials = at < 0 || isNew ? [...mine, ...rest] : [...rest.slice(0, at), ...mine, ...rest.slice(at)];
      if (isNew) d.products.unshift(record);
      else d.products[d.products.findIndex((x) => x.id === id)] = record;
      const sec: Sections = d.sections;
      const toggle = (list: string[], on: boolean) => {
        const has = list.includes(finalId);
        if (on && !has) list.push(finalId);
        if (!on && has) list.splice(list.indexOf(finalId), 1);
      };
      toggle(sec.bestSellers, inBest);
      toggle(sec.bestDeals, inDeals);
      toggle(sec.featuredLeft, featured === "left");
      toggle(sec.featuredRight, featured === "right");
      if (featured === "spotlight") sec.featuredSpotlight = finalId;
      else if (sec.featuredSpotlight === finalId) sec.featuredSpotlight = "";
    });
    setStock(
      variants.length
        ? Object.fromEntries(variants.map((v) => [v.id, Math.max(0, Math.round(stock[vkey(v.values)] ?? 0))]))
        : { [finalId]: Math.max(0, Math.round(stock[""] ?? 0)) }
    );
    notify(isNew ? `Added “${record.title}”` : "Product updated");
    onClose();
  };

  /* ---------- preview numbers ---------- */
  const previewPrice = usesVariants && p.variants.length ? Math.min(...p.variants.map((v) => v.price || Infinity)) : p.price;
  const previewVariant = p.variants.find((v) => v.price === previewPrice);
  const previewMrp = previewVariant ? previewVariant.mrp : p.mrp;
  const pct = discountPercent({ price: previewPrice || 0, mrp: previewMrp || 0 });
  const totalStock = usesVariants ? p.variants.reduce((a, v) => a + (stock[vkey(v.values)] ?? 0), 0) : stock[""] ?? 0;

  return (
    <Modal
      title={isNew ? "Add product" : "Edit product"}
      onClose={onClose}
      wide
      footer={
        <>
          {tried && Object.keys(errors).length > 0 && <p className="mr-auto self-center text-sm font-medium text-red-600">Please fix the highlighted fields.</p>}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={saveIt}>{isNew ? "Add product" : "Save changes"}</Button>
        </>
      }
    >
      <div className="grid gap-6 md:grid-cols-[260px_minmax(0,1fr)]">
        {/* ---------------- left: photos + preview ---------------- */}
        <div className="space-y-5">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-aura-ink">Main photo</p>
            <ImageDrop value={p.image} onChange={(v) => set("image", v)} category={p.category} library={library} label={p.title} />
            <p className="mt-1 text-xs text-aura-muted">Square photos look best (at least 800 × 800 px).</p>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-semibold text-aura-ink">More photos ({p.gallery.length}/8)</p>
            <div className="grid grid-cols-4 gap-2">
              {p.gallery.map((g, i) => (
                <ImageDrop
                  key={`${g}-${i}`}
                  value={g}
                  onChange={(v) =>
                    setP((x) => ({ ...x, gallery: v ? x.gallery.map((g2, n) => (n === i ? v : g2)) : x.gallery.filter((_, n) => n !== i) }))
                  }
                  label={`photo ${i + 2}`}
                  category={p.category}
                  compact
                  className="aspect-square"
                />
              ))}
              {p.gallery.length < 8 && (
                <ImageDrop
                  value=""
                  onChange={(v) => v && setP((x) => ({ ...x, gallery: [...x.gallery, v].slice(0, 8) }))}
                  onMany={(urls) => setP((x) => ({ ...x, gallery: [...x.gallery, ...urls].slice(0, 8) }))}
                  maxFiles={8 - p.gallery.length}
                  category={p.category}
                  compact
                  className="aspect-square"
                  label="Add photos"
                />
              )}
            </div>
            <p className="mt-1 text-xs text-aura-muted">Click + to pick several photos at once (or drop them). Shown in the swipeable gallery on the product page.</p>
          </div>

          <div>
            <p className="mb-1.5 text-sm font-semibold text-aura-ink">Card preview</p>
            <div className="relative rounded-lg border border-aura-line bg-white p-3">
              {pct > 0 && <span className="absolute left-3 top-3 z-10 rounded-full bg-aura-terracotta px-2 py-0.5 text-[10px] font-bold text-white">{pct}% OFF</span>}
              <SmartImage src={p.image} alt="" category={p.category} className="aspect-square w-full rounded-md" />
              <p className="mt-2 line-clamp-2 text-[13px] font-medium leading-5 text-aura-ink">{p.title || "Product name"}</p>
              <p className="mt-1 flex items-center gap-1 text-xs">
                <span className="inline-flex items-center gap-0.5 rounded bg-aura-emerald px-1.5 py-0.5 font-bold text-white">
                  {p.rating.toFixed(1)} <Star className="h-3 w-3 fill-current" />
                </span>
                <span className="text-aura-muted">({formatReviews(p.reviews)})</span>
              </p>
              <p className="mt-1.5">
                {usesVariants && <span className="text-xs text-aura-muted">from </span>}
                <span className="font-extrabold">{formatPrice(Number.isFinite(previewPrice) ? previewPrice : 0)}</span>{" "}
                {previewMrp > previewPrice && <span className="text-xs text-aura-muted line-through">{formatPrice(previewMrp)}</span>}
              </p>
              <p className={`mt-1 text-xs font-semibold ${totalStock > 0 ? "text-aura-emerald" : "text-red-600"}`}>
                {totalStock > 0 ? `${totalStock} in stock` : "Sold out"}
              </p>
            </div>
          </div>
        </div>

        {/* ---------------- right: fields ---------------- */}
        <div className="min-w-0 space-y-5">
          <Field label="Product name" error={tried ? errors.title : undefined}>
            <input
              className={inputCls}
              value={p.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="e.g. AURA Rose Water Face Mist 100ml"
              maxLength={160}
              autoFocus={isNew}
            />
          </Field>

          <Field
            label="SKU"
            hint={
              isNew
                ? `Filled in automatically with the next number. You can change it.`
                : "Your product code. Options without their own code get this one plus -1, -2…"
            }
          >
            <div className="flex gap-2">
              <input className={`${inputCls} font-mono`} value={p.sku ?? ""} onChange={(e) => set("sku", e.target.value)} maxLength={60} placeholder={nextSku(content.products)} />
              {!p.sku?.trim() && (
                <Button variant="outline" onClick={() => set("sku", nextSku(content.products.filter((x) => x.id !== id)))}>
                  Use {nextSku(content.products.filter((x) => x.id !== id))}
                </Button>
              )}
            </div>
          </Field>

          <CategoryPicker value={p.category} onChange={(id) => set("category", id)} error={tried ? errors.category : undefined} />
          <div className="flex items-center gap-3">
            <Toggle label="Product status" checked={p.status === "live"} onChange={(v) => set("status", v ? "live" : "draft")} />
            <span className="text-sm text-aura-ink">
              <b>{p.status === "live" ? "Live" : "Draft"}</b>
              <span className="text-aura-muted"> · {p.status === "live" ? "shown in the shop" : "saved but hidden from shoppers"}</span>
            </span>
          </div>

          {/* ---------------- GST ---------------- */}
          <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
            <legend className="px-1 text-sm font-semibold text-aura-ink">GST (for invoices)</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="HSN code"
                hint={`4–8 digits, e.g. 6204 for women's dresses, 3304 for skincare. Find codes at services.gst.gov.in → Search HSN.${content.seller.defaultHsn ? ` Empty = ${content.seller.defaultHsn} (store default).` : ""}`}
              >
                <input
                  className={`${inputCls} font-mono`}
                  inputMode="numeric"
                  maxLength={8}
                  value={p.hsn ?? ""}
                  placeholder={content.seller.defaultHsn || "e.g. 6204"}
                  onChange={(e) => set("hsn", e.target.value.replace(/\D/g, "") || undefined)}
                />
              </Field>
              <Field label="GST rate" hint="Included in the price. Clothing: 5% up to ₹2,500 a piece, 18% above. The invoice splits it into CGST + SGST or IGST.">
                <select className={inputCls} value={p.gstRate ?? ""} onChange={(e) => set("gstRate", e.target.value === "" ? undefined : Number(e.target.value))}>
                  <option value="">Store default ({content.seller.defaultGstRate}%)</option>
                  {p.gstRate !== undefined && !(GST_RATES as readonly number[]).includes(p.gstRate) && <option value={p.gstRate}>{p.gstRate}% (old rate)</option>}
                  {GST_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r}%
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </fieldset>

          {/* ---------------- options & variants ---------------- */}
          <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
            <legend className="px-1 text-sm font-semibold text-aura-ink">Price, stock and options</legend>
            {!usesVariants && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Price (₹)" error={tried ? errors.price : undefined}>
                  <input className={inputCls} type="number" min={0} inputMode="decimal" value={p.price || ""} onChange={(e) => set("price", num(e.target.value))} />
                </Field>
                <Field label="MRP (₹)" error={tried ? errors.mrp : undefined} hint={pct > 0 ? `${pct}% OFF` : undefined}>
                  <input className={inputCls} type="number" min={0} inputMode="decimal" value={p.mrp || ""} onChange={(e) => set("mrp", num(e.target.value))} />
                </Field>
                <Field label="Stock">
                  <input className={inputCls} type="number" min={0} value={stock[""] ?? 0} onChange={(e) => setStockLocal({ ...stock, "": num(e.target.value) })} />
                </Field>
              </div>
            )}

            <div className={usesVariants ? "" : "mt-4 border-t border-aura-line pt-4"}>
              {!usesVariants && (
                <p className="mb-2 text-sm text-aura-muted">Sold in different colours, sizes or packs? Add options and each combination gets its own price and stock.</p>
              )}
              <div className="space-y-3">
                {p.options.map((o, i) => (
                  <OptionEditor
                    key={i}
                    option={o}
                    onName={(name) => updateOption(i, { name })}
                    onAdd={(raw) => addValue(i, raw)}
                    onRemoveValue={(label) => updateOption(i, { values: o.values.filter((v) => v.label !== label) })}
                    onHex={(label, hex) => updateOption(i, { values: o.values.map((v) => (v.label === label ? { ...v, hex } : v)) })}
                    onRemove={() => setOptions(p.options.filter((_, n) => n !== i))}
                  />
                ))}
              </div>
              {tried && errors.options && <p className="mt-2 text-xs font-medium text-red-600">{errors.options}</p>}
              {p.options.length < 3 && (
                <Button variant="outline" className="mt-3" onClick={addOption}>
                  <Plus className="h-4 w-4" /> Add option (colour, size…)
                </Button>
              )}
            </div>

            {usesVariants && p.variants.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex flex-wrap items-end gap-2 rounded-md bg-aura-canvas p-2.5">
                  <span className="w-full text-xs font-semibold text-aura-muted sm:w-auto sm:self-center">Set for all {p.variants.length}:</span>
                  <input className={`${smallBase} w-24`} placeholder="Price" inputMode="decimal" value={bulk.price} onChange={(e) => setBulk({ ...bulk, price: e.target.value.replace(/[^\d.]/g, "") })} />
                  <input className={`${smallBase} w-24`} placeholder="MRP" inputMode="decimal" value={bulk.mrp} onChange={(e) => setBulk({ ...bulk, mrp: e.target.value.replace(/[^\d.]/g, "") })} />
                  <input className={`${smallBase} w-24`} placeholder="Stock" inputMode="numeric" value={bulk.stock} onChange={(e) => setBulk({ ...bulk, stock: e.target.value.replace(/\D/g, "") })} />
                  <Button variant="outline" className="h-9" onClick={applyBulk} disabled={!bulk.price && !bulk.mrp && !bulk.stock}>
                    Apply
                  </Button>
                </div>
                <div className="overflow-x-auto rounded-md border border-aura-line">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead className="bg-aura-canvas text-left text-xs text-aura-muted">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Variant</th>
                        <th className="w-24 px-2 py-2 font-semibold">Price ₹</th>
                        <th className="w-24 px-2 py-2 font-semibold">MRP ₹</th>
                        <th className="w-20 px-2 py-2 font-semibold">Stock</th>
                        <th className="w-28 px-2 py-2 font-semibold">SKU</th>
                        <th className="w-32 px-2 py-2 font-semibold">Photo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-aura-line">
                      {p.variants.map((v) => {
                        const k = vkey(v.values);
                        const bad = tried && (!(v.price > 0) || v.mrp < v.price);
                        return (
                          <tr key={k} className={bad ? "bg-red-50" : ""}>
                            <td className="px-3 py-1.5">
                              <span className="flex flex-wrap items-center gap-1">
                                {v.values.map((val, i) => {
                                  const hex = isColourOption(p.options[i]) ? p.options[i].values.find((x) => x.label === val)?.hex : undefined;
                                  return (
                                    <span key={i} className="inline-flex items-center gap-1 rounded bg-aura-canvas px-1.5 py-0.5 text-xs font-medium">
                                      {hex && <span className="h-3 w-3 rounded-full ring-1 ring-black/10" style={{ background: hex }} />}
                                      {val}
                                    </span>
                                  );
                                })}
                              </span>
                            </td>
                            <td className="px-2 py-1.5">
                              <input className={smallInput} type="number" min={0} value={v.price || ""} onChange={(e) => setVariant(v, { price: num(e.target.value) })} aria-label="Price" />
                            </td>
                            <td className="px-2 py-1.5">
                              <input className={smallInput} type="number" min={0} value={v.mrp || ""} onChange={(e) => setVariant(v, { mrp: num(e.target.value) })} aria-label="MRP" />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                className={`${smallInput} ${(stock[k] ?? 0) <= 0 ? "text-red-600" : ""}`}
                                type="number"
                                min={0}
                                value={stock[k] ?? 0}
                                onChange={(e) => setStockLocal({ ...stock, [k]: num(e.target.value) })}
                                aria-label="Stock"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input className={smallInput} value={v.sku ?? ""} onChange={(e) => setVariant(v, { sku: e.target.value })} aria-label="SKU" maxLength={60} />
                            </td>
                            <td className="px-2 py-1.5">
                              <VariantPhotoPicker
                                value={v.image ?? ""}
                                main={p.image}
                                gallery={p.gallery}
                                category={p.category}
                                label={v.values.join(" / ") || "this option"}
                                onChange={(src) => setVariant(v, { image: src })}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {tried && errors.variants && <p className="mt-2 text-xs font-medium text-red-600">{errors.variants}</p>}
                <p className="mt-2 text-xs text-aura-muted">Tip: add a photo per colour under “More photos”, then pick it here so the product page switches photo with the colour.</p>
              </div>
            )}
          </fieldset>

          {/* ---------------- delivery ---------------- */}
          <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
            <legend className="px-1 text-sm font-semibold text-aura-ink">Delivery, COD &amp; returns</legend>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0 accent-aura-emerald"
                checked={!!p.freeShipping}
                onChange={(e) => set("freeShipping", e.target.checked)}
              />
              <span>
                <span className="block text-sm font-semibold text-aura-ink">Free delivery for this product</span>
                <span className="block text-xs text-aura-muted">No delivery charge for it, in Kerala or outside. An order with only free-delivery items pays nothing for delivery.</span>
              </span>
            </label>
            <div className={`mt-4 grid gap-4 sm:grid-cols-2 ${p.freeShipping ? "pointer-events-none opacity-50" : ""}`}>
              <Field label="Delivery charge in Kerala (₹)" hint={`Pincodes 670xxx–695xxx. Leave empty to use the store charge (${formatPrice(content.settings.shippingFeeKerala)}, free above ${formatPrice(content.settings.freeShippingAbove)}).`}>
                <input
                  className={inputCls}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={!!p.freeShipping}
                  value={p.shippingKerala ?? ""}
                  placeholder={`${content.settings.shippingFeeKerala} (store charge)`}
                  onChange={(e) => set("shippingKerala", e.target.value === "" ? undefined : num(e.target.value))}
                />
              </Field>
              <Field label="Delivery charge outside Kerala (₹)" hint={`Rest of India. Leave empty to use the store charge (${formatPrice(content.settings.shippingFee)}, free above ${formatPrice(content.settings.freeShippingAbove)}).`}>
                <input
                  className={inputCls}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={!!p.freeShipping}
                  value={p.shippingOutside ?? ""}
                  placeholder={`${content.settings.shippingFee} (store charge)`}
                  onChange={(e) => set("shippingOutside", e.target.value === "" ? undefined : num(e.target.value))}
                />
              </Field>
            </div>
            <p className="mt-2 text-xs text-aura-muted">
              Shoppers see the charge for their pincode. A charge typed here is always added, even above the free-delivery amount. When the bag has several products, the highest charge is used once.
            </p>

            <div className="mt-4 grid gap-3 border-t border-aura-line pt-4 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-aura-emerald"
                  checked={p.codAvailable !== false}
                  onChange={(e) => set("codAvailable", e.target.checked)}
                />
                <span>
                  <span className="block text-sm font-semibold text-aura-ink">Cash on Delivery available</span>
                  <span className="block text-xs text-aura-muted">Untick to show “Cash on Delivery not available” in red. A bag with this product must be paid online.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-aura-emerald"
                  checked={p.returnsAvailable !== false}
                  onChange={(e) => set("returnsAvailable", e.target.checked)}
                />
                <span>
                  <span className="block text-sm font-semibold text-aura-ink">Returns available</span>
                  <span className="block text-xs text-aura-muted">Untick to show “No returns on this product” in red.</span>
                </span>
              </label>
            </div>
          </fieldset>

          <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
            <legend className="px-1 text-sm font-semibold text-aura-ink">Packing details</legend>
            <p className="mb-3 text-xs text-aura-muted">Only for you: shown on orders in the admin when you pack. Customers never see these.</p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {(
                [
                  ["packWeight", "Weight (kg)", "e.g. 0.5", "0.01"],
                  ["packLength", "Length (cm)", "e.g. 30", "0.1"],
                  ["packWidth", "Width (cm)", "e.g. 20", "0.1"],
                  ["packHeight", "Height (cm)", "e.g. 10", "0.1"],
                ] as const
              ).map(([key, label, ph, step]) => (
                <Field key={key} label={label}>
                  <input
                    className={inputCls}
                    type="number"
                    min={0}
                    step={step}
                    inputMode="decimal"
                    value={p[key] ?? ""}
                    placeholder={ph}
                    onChange={(e) => set(key, e.target.value === "" ? undefined : Number(e.target.value))}
                  />
                </Field>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rating (0–5)">
              <input className={inputCls} type="number" min={0} max={5} step={0.1} value={p.rating} onChange={(e) => set("rating", Math.min(5, Math.max(0, num(e.target.value))))} />
            </Field>
            <Field label="Number of reviews">
              <input className={inputCls} type="number" min={0} value={p.reviews} onChange={(e) => set("reviews", num(e.target.value))} />
            </Field>
          </div>

          <Field label="Short description" hint="One or two sentences. Shown under the product title, above the price, and on the Featured card.">
            <textarea className={`${inputCls} h-20 resize-y py-2.5`} value={p.description ?? ""} onChange={(e) => set("description", e.target.value)} maxLength={600} />
          </Field>

          <div>
            <p className="mb-1.5 text-sm font-semibold text-aura-ink">Highlights</p>
            <ul className="space-y-1.5">
              {p.highlights.map((h, i) => (
                <li key={i} className="flex gap-2">
                  <input className={inputCls} value={h} onChange={(e) => set("highlights", p.highlights.map((x, n) => (n === i ? e.target.value : x)))} maxLength={160} />
                  <IconButton label="Remove highlight" className="h-11 w-11 hover:text-red-600" onClick={() => set("highlights", p.highlights.filter((_, n) => n !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </li>
              ))}
            </ul>
            {p.highlights.length < 10 && (
              <form
                className="mt-1.5 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newHighlight.trim()) {
                    set("highlights", [...p.highlights, newHighlight.trim()]);
                    setNewHighlight("");
                  }
                }}
              >
                <input className={inputCls} value={newHighlight} onChange={(e) => setNewHighlight(e.target.value)} placeholder="e.g. 100% organic cotton" maxLength={160} />
                <Button type="submit" variant="outline" className="h-11" disabled={!newHighlight.trim()}>
                  Add
                </Button>
              </form>
            )}
          </div>

          <Field label="About this item" hint="One point per line. Each line shows as a bullet point on the product page.">
            <textarea
              className={`${inputCls} h-40 resize-y py-2.5`}
              value={p.details ?? ""}
              onChange={(e) => set("details", e.target.value)}
              maxLength={5000}
              placeholder={"Made from 100% cotton\nMachine washable\nSize: 60 × 90 cm"}
            />
          </Field>

          <HtmlBlockField value={p.customHtml ?? ""} onChange={(v) => setP((x) => ({ ...x, customHtml: v }))} />

          <ProductTestimonials
            list={testimonials}
            setList={setTestimonials}
            everywhere={content.testimonials.filter((t) => !t.product && t.active).length}
          />

          <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
            <legend className="px-1 text-sm font-semibold text-aura-ink">Also sold on</legend>
            <p className="mb-3 text-xs text-aura-muted">Paste this product&rsquo;s link on other sites. Each link adds a “Buy on …” button on the product page; leave empty to hide it.</p>
            <div className="space-y-3">
              {MARKETPLACES.map((m) => {
                const v = linkDraft[m.id] ?? p.links?.[m.id] ?? "";
                const bad = !!v.trim() && !cleanMarketLink(m.id, v);
                return (
                  <Field key={m.id} label={`${m.label} link`} hint={bad ? undefined : `e.g. ${m.example}`}>
                    <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/images/marketplaces/${m.id}.png`} alt="" className={`pointer-events-none absolute left-2.5 top-1/2 h-6 w-6 -translate-y-1/2 object-cover ${m.id === "amazon" ? "rounded-full" : "rounded-md"}`} />
                    <input
                      className={`${inputCls} pl-11 ${bad ? "border-red-400" : ""}`}
                      inputMode="url"
                      value={v}
                      placeholder={`${m.label} product page link`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLinkDraft((d) => ({ ...d, [m.id]: val }));
                        const clean = cleanMarketLink(m.id, val);
                        if (clean || !val.trim()) set("links", { ...(p.links ?? {}), [m.id]: clean || undefined });
                      }}
                    />
                    </div>
                    {bad && <span className="mt-1 block text-xs font-medium text-red-600">That isn&rsquo;t a {m.label} link.</span>}
                  </Field>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
            <legend className="px-1 text-sm font-semibold text-aura-ink">Show on the homepage</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-aura-emerald" checked={inBest} onChange={(e) => setInBest(e.target.checked)} />
                {content.labels.bestSellers}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-aura-emerald" checked={inDeals} onChange={(e) => setInDeals(e.target.checked)} />
                {content.labels.bestDeals}
              </label>
            </div>
            <p className="mb-2 mt-4 text-sm font-medium text-aura-ink">Featured Products</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["none", "Not featured"],
                  ["left", "Left column"],
                  ["spotlight", "Big spotlight card"],
                  ["right", "Right column"],
                ] as [FeaturedSlot, string][]
              ).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setFeatured(v)}
                  aria-pressed={featured === v}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    featured === v ? "border-aura-emerald bg-aura-emerald text-white" : "border-black/10 text-aura-ink hover:border-aura-emerald/40"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            {featured === "spotlight" && s.featuredSpotlight && s.featuredSpotlight !== id && (
              <p className="mt-2 text-xs text-aura-muted">This replaces the product currently in the spotlight.</p>
            )}
          </fieldset>
        </div>
      </div>
    </Modal>
  );
}

function OptionEditor({
  option: o,
  onName,
  onAdd,
  onRemoveValue,
  onHex,
  onRemove,
}: {
  option: ProductOption;
  onName: (v: string) => void;
  onAdd: (raw: string) => void;
  onRemoveValue: (label: string) => void;
  onHex: (label: string, hex: string) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState("");
  const colour = isColourOption(o);
  const commit = () => {
    if (draft.trim()) onAdd(draft);
    setDraft("");
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commit();
    }
  };
  return (
    <div className="rounded-md border border-aura-line bg-white p-3">
      <div className="flex items-center gap-2">
        <input className={`${inputCls} h-10 w-auto min-w-0 max-w-[200px] flex-1 font-semibold`} value={o.name} onChange={(e) => onName(e.target.value)} list="aura-option-names" aria-label="Option name" maxLength={30} />
        <datalist id="aura-option-names">
          {OPTION_SUGGESTIONS.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <span className="text-xs text-aura-muted">{colour ? "Shown as colour swatches · click a dot or type a colour code" : "Shown as buttons"}</span>
        <IconButton label="Remove option" className="ml-auto hover:text-red-600" onClick={onRemove}>
          <Trash2 className="h-4 w-4" />
        </IconButton>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {o.values.map((v) => (
          <span key={v.label} className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-aura-canvas py-1 pl-1.5 pr-1 text-sm">
            {colour && (
              <label className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-full ring-1 ring-black/20" style={{ background: v.hex ?? "#ccc" }} title="Click to pick the colour">
                <input type="color" value={v.hex ?? "#cccccc"} onChange={(e) => onHex(v.label, e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={`Colour for ${v.label}`} />
              </label>
            )}
            <span className={colour ? "" : "pl-1"}>{v.label}</span>
            {colour && <HexInput value={v.hex ?? "#cccccc"} label={v.label} onChange={(hex) => onHex(v.label, hex)} />}
            <button type="button" onClick={() => onRemoveValue(v.label)} aria-label={`Remove ${v.label}`} className="rounded-full p-0.5 text-aura-muted hover:bg-black/5 hover:text-red-600">
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={commit}
          placeholder={o.values.length ? "Add another…" : colour ? "e.g. Sage, Black, Ivory" : "e.g. S, M, L, XL"}
          aria-label={`Add ${o.name} value`}
          className="h-8 min-w-[140px] flex-1 rounded-md border border-dashed border-black/15 px-2 text-sm outline-none focus:border-aura-emerald"
        />
      </div>
    </div>
  );
}

/**
 * Photo for one colour / size: shows the chosen photo as a thumbnail and opens a
 * grid of the product's photos to pick from. Empty value = the main photo.
 */
function VariantPhotoPicker({
  value,
  main,
  gallery,
  category,
  label,
  onChange,
}: {
  value: string;
  main: string;
  gallery: string[];
  category: string;
  label: string;
  onChange: (src: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // the main photo is "" (default); gallery photos are stored by address
  const options = [{ src: "", show: main, name: "Main photo" }, ...gallery.filter((g) => g && g !== main).map((g, i) => ({ src: g, show: g, name: `Photo ${i + 2}` }))];
  const current = options.find((o) => o.src === value) ?? (value ? { src: value, show: value, name: "Photo" } : options[0]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-[150px] items-center gap-2 rounded-md border border-black/15 bg-white p-1 pr-2 text-left text-sm hover:border-aura-emerald"
        aria-label={`Photo for ${label}: ${current.name}. Change`}
      >
        <span className="h-9 w-9 shrink-0 overflow-hidden rounded bg-aura-canvas">
          {current.show ? <SmartImage src={current.show} alt="" category={category} className="h-full w-full" /> : null}
        </span>
        <span className="min-w-0 flex-1 truncate">{current.name}</span>
      </button>
      {open && (
        <Modal title={`Photo for ${label}`} onClose={() => setOpen(false)}>
          {options.length < 2 && <p className="mb-3 text-sm text-aura-muted">Add more photos under “More photos” to give each colour its own picture.</p>}
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {options.map((o) => (
              <button
                key={o.src || "main"}
                type="button"
                onClick={() => {
                  onChange(o.src);
                  setOpen(false);
                }}
                className={`overflow-hidden rounded-lg border-2 text-left transition hover:border-aura-terracotta ${
                  o.src === current.src ? "border-aura-emerald ring-2 ring-aura-emerald/30" : "border-black/10"
                }`}
              >
                <span className="block aspect-square bg-aura-canvas">{o.show ? <SmartImage src={o.show} alt={o.name} category={category} className="h-full w-full" /> : null}</span>
                <span className="block px-2 py-1 text-xs font-semibold text-aura-ink">{o.name}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

/** Colour code box (#RRGGBB) next to a colour; saves when the code is complete */
function HexInput({ value, label, onChange }: { value: string; label: string; onChange: (hex: string) => void }) {
  const [text, setText] = useState(value);
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : value;
  return (
    <input
      value={shown}
      onFocus={(e) => {
        setText(value);
        setFocused(true);
        // select the whole code so typing replaces it
        const el = e.currentTarget;
        requestAnimationFrame(() => el.select());
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        let t = e.target.value.trim().toLowerCase();
        if (t && !t.startsWith("#")) t = `#${t}`;
        t = t.slice(0, 7);
        setText(t);
        if (/^#[0-9a-f]{6}$/.test(t)) onChange(t);
        else if (/^#[0-9a-f]{3}$/.test(t)) onChange(`#${[...t.slice(1)].map((c) => c + c).join("")}`);
      }}
      aria-label={`Colour code for ${label}`}
      title="Colour code, e.g. #808080"
      spellCheck={false}
      className={`h-6 w-[74px] rounded border bg-white px-1 font-mono text-xs uppercase outline-none focus:border-aura-emerald ${
        focused && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(text) ? "border-red-400" : "border-black/10"
      }`}
    />
  );
}

/** Custom HTML block shown above "You may also like" on the product page */
function HtmlBlockField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [preview, setPreview] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [copied, setCopied] = useState("");
  const [gallery, setGallery] = useState(false);
  const { library } = useAdmin();
  const full = (src: string) => (/^https?:/.test(src) ? src : new URL(src, window.location.origin).href);
  /** puts one picture's link in the HTML: the next PHOTO_LINK, or at the cursor */
  const insertLink = (link: string) => {
    if (value.includes("PHOTO_LINK")) return onChange(value.replace("PHOTO_LINK", link));
    const at = box.current?.selectionStart ?? value.length;
    const tag = `<img src="${link}" alt="">`;
    onChange(value.slice(0, at) + tag + value.slice(at));
    requestAnimationFrame(() => box.current?.setSelectionRange(at + tag.length, at + tag.length));
  };

  /** Stores pictures for the template (not as product photos) and puts their links in the HTML */
  const insertImages = async (files: File[]) => {
    if (!files.length) return;
    setError("");
    let html = value;
    let cursor = box.current?.selectionStart ?? html.length;
    const links: string[] = [];
    for (let i = 0; i < files.length; i++) {
      setBusy(`Uploading ${i + 1} of ${files.length}…`);
      try {
        const link = new URL(await uploadImage(files[i]), window.location.origin).href;
        links.push(link);
        if (html.includes("PHOTO_LINK")) {
          // templates with PHOTO_LINK placeholders get filled in, in order
          html = html.replace("PHOTO_LINK", link);
        } else {
          const tag = `<img src="${link}" alt="">`;
          html = html.slice(0, cursor) + tag + html.slice(cursor);
          cursor += tag.length;
        }
      } catch (e) {
        setError(`${files[i].name}: ${e instanceof Error ? e.message : "upload failed"}`);
      }
    }
    setBusy("");
    if (links.length) {
      onChange(html);
      setUploaded((u) => [...links, ...u]);
    }
  };
  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(link);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      setError("Couldn’t copy. Select the link and press Ctrl+C.");
    }
  };

  return (
    <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
      <legend className="px-1 text-sm font-semibold text-aura-ink">Custom HTML block</legend>
      <p className="mb-3 text-xs text-aura-muted">
        Paste an HTML template (with its &lt;style&gt;) to show above “You may also like” on this product&rsquo;s page. Use full image links (https://…). Scripts don&rsquo;t run. Leave empty to hide it.
      </p>
      <div className="mb-2 flex gap-1 rounded-lg bg-aura-canvas p-1 text-sm font-semibold" role="tablist">
        {(["HTML", "Preview"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={(t === "Preview") === preview}
            onClick={() => setPreview(t === "Preview")}
            className={`flex-1 rounded-md px-3 py-1.5 transition ${(t === "Preview") === preview ? "bg-white text-aura-emerald shadow-sm" : "text-aura-muted"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Button variant="outline" type="button" onClick={() => picker.current?.click()} disabled={!!busy}>
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {busy || "Insert image"}
        </Button>
        {library.length > 0 && (
          <Button variant="outline" type="button" onClick={() => setGallery(true)}>
            <Copy className="h-4 w-4" /> Gallery links
          </Button>
        )}
        <span className="text-xs text-aura-muted">
          {value.includes("PHOTO_LINK") ? "Fills the next PHOTO_LINK in the template." : "Adds the picture where the cursor is in the HTML."} It isn&rsquo;t added to the product&rsquo;s photos.
        </span>
        <input
          ref={picker}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          multiple
          hidden
          onChange={(e) => {
            // copy the list first: clearing the picker empties it
            insertImages(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="mb-2 rounded-md bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
      {gallery && (
        <Modal title="Pictures in your store" onClose={() => setGallery(false)} wide>
          <p className="mb-3 text-sm text-aura-muted">
            Copy a picture&rsquo;s link to paste into your HTML, or click <b>Insert</b> to add it {value.includes("PHOTO_LINK") ? "in place of the next PHOTO_LINK" : "where your cursor was"}. You can insert several.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {library.map((src) => {
              const link = full(src);
              return (
                <div key={src} className="overflow-hidden rounded-lg border border-aura-line bg-white">
                  <SmartImage src={src} alt="" category="more" className="aspect-square w-full" />
                  <div className="flex gap-1 p-1.5">
                    <button
                      type="button"
                      onClick={() => copy(link)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-aura-ink ring-1 ring-aura-line hover:text-aura-emerald"
                    >
                      {copied === link ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied === link ? "Copied" : "Copy link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        insertLink(link);
                        setCopied(`in:${link}`);
                        setTimeout(() => setCopied(""), 1200);
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-md bg-aura-emerald px-2 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                    >
                      {copied === `in:${link}` ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} Insert
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Modal>
      )}
      {uploaded.length > 0 && (
        <ul className="mb-2 space-y-1.5 rounded-lg bg-aura-canvas p-2">
          {uploaded.map((link) => (
            <li key={link} className="flex items-center gap-2 text-xs">
              <SmartImage src={link} alt="" category="more" className="h-8 w-8 shrink-0 rounded" />
              <span className="min-w-0 flex-1 truncate font-mono text-aura-muted">{link}</span>
              <button type="button" onClick={() => copy(link)} className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 font-semibold text-aura-ink ring-1 ring-aura-line hover:text-aura-emerald">
                {copied === link ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied === link ? "Copied" : "Copy link"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {preview ? (
        value.trim() ? (
          <div className="max-h-[480px] overflow-auto rounded-lg border border-aura-line bg-white">
            <CustomHtml html={value} />
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-aura-line px-4 py-8 text-center text-sm text-aura-muted">Nothing to preview yet.</p>
        )
      ) : (
        <textarea
          ref={box}
          className={`${inputCls} h-56 resize-y py-2.5 font-mono text-[13px] leading-5`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={40000}
          spellCheck={false}
          placeholder={'<div style="text-align:center;padding:24px">\n  <h2>Why you\'ll love it</h2>\n  <img src="https://…/banner.jpg" alt="">\n</div>'}
        />
      )}
      {htmlProblem(value) && (
        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {htmlProblem(value)} Copy the whole template again (Ctrl+A, then Ctrl+C in the file) and paste it here.
        </p>
      )}
      <p className="mt-1 text-right text-[11px] text-aura-muted">{value.length.toLocaleString("en-IN")} / 40,000</p>
    </fieldset>
  );
}

/** Testimonials that show only on this product's page */
function ProductTestimonials({ list, setList, everywhere }: { list: Testimonial[]; setList: (fn: (l: Testimonial[]) => Testimonial[]) => void; everywhere: number }) {
  const patch = (i: number, p: Partial<Testimonial>) => setList((l) => l.map((t, n) => (n === i ? { ...t, ...p } : t)));
  return (
    <fieldset className="min-w-0 rounded-lg border border-aura-line p-4">
      <legend className="px-1 text-sm font-semibold text-aura-ink">Testimonials for this product</legend>
      <p className="mb-3 text-xs text-aura-muted">
        Shown above the footer on this product&rsquo;s page{everywhere ? `, together with ${everywhere} testimonial${everywhere > 1 ? "s" : ""} set to show on every product (Admin → Testimonials)` : ""}. Use real customers&rsquo; words, with their permission.
      </p>
      <div className="space-y-3">
        {list.map((t, i) => (
          <div key={t.id} className="rounded-lg border border-black/10">
            <div className="flex items-center gap-2 border-b border-aura-line px-3 py-2">
              <span className="truncate text-sm font-semibold text-aura-ink">{t.name || `Testimonial ${i + 1}`}</span>
              <span className="ml-auto" />
              <Toggle label="Testimonial visible" checked={t.active} onChange={(v) => patch(i, { active: v })} onLabel="Shown" offLabel="Hidden" />
              <IconButton label="Remove testimonial" onClick={() => setList((l) => l.filter((_, n) => n !== i))} className="hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="p-3">
              <TestimonialForm t={t} onChange={(p) => patch(i, p)} showProduct={false} />
            </div>
          </div>
        ))}
      </div>
      <Button variant="outline" className="mt-3" onClick={() => setList((l) => [...l, newTestimonial()])} disabled={list.length >= 30}>
        <Plus className="h-4 w-4" /> Add testimonial
      </Button>
    </fieldset>
  );
}

/** A pasted template that was cut off part-way shows nothing, so point it out */
function htmlProblem(html: string): string {
  if (!html.trim()) return "";
  const count = (re: RegExp) => (html.match(re) ?? []).length;
  if (count(/<style\b/gi) > count(/<\/style>/gi)) return "This HTML looks cut off: a <style> section isn't closed, so nothing will show.";
  if (count(/<!--/g) > count(/-->/g)) return "This HTML looks cut off: a comment (<!-- … -->) isn't closed, so part of it won't show.";
  const opened = count(/<(div|section)\b/gi), closed = count(/<\/(div|section)>/gi);
  if (opened > closed + 1) return `This HTML looks cut off: ${opened - closed} section${opened - closed > 1 ? "s aren't" : " isn't"} closed.`;
  return "";
}
