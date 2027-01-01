"use client";

import { useMemo, useState } from "react";
import { Eye, LoaderCircle, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button, Field, ImageDrop, Modal, Toggle, inputCls } from "@/components/admin/ui";
import { buildVariants, formatPrice, slugify, type Product, type ProductOption } from "@/data/products";
import { GST_RATES } from "@/data/gst";
import { shopPrice, type Listing } from "@/data/sellers";
import ProductPreview from "@/components/seller/ProductPreview";
import type { SellerDashboard } from "@/lib/seller-data";

const UPLOAD = "/api/seller/upload";
type Cat = SellerDashboard["categories"][number];

/** Options as typed: a name and comma-separated values */
type OptDraft = { name: string; values: string };

const emptyProduct = (): Product => ({
  id: "new",
  title: "",
  category: "",
  price: 0,
  mrp: 0,
  rating: 0,
  reviews: 0,
  image: "",
  gallery: [],
  description: "",
  details: "",
  highlights: [],
  options: [],
  variants: [],
  sku: "",
  status: "live",
  codAvailable: true,
  returnsAvailable: true,
});

/** Add / edit one seller product */
export default function ListingEditor({
  listing,
  categories,
  stock,
  commission,
  storeName,
  onClose,
  onSaved,
}: {
  listing: Listing | null;
  categories: Cat[];
  stock: Record<string, number>;
  /** EVERSELL's commission %, added on top of the seller's price in the shop */
  commission: number;
  storeName: string;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const start = listing?.draft ?? emptyProduct();
  const id = listing?.id ?? "new";
  const [p, setP] = useState<Product>(start);
  const [opts, setOpts] = useState<OptDraft[]>(start.options.map((o) => ({ name: o.name, values: o.values.map((v) => v.label).join(", ") })));
  const [highlights, setHighlights] = useState(start.highlights.join("\n"));
  // stock by key without the product id ("" or the variant suffix)
  const suffix = (key: string) => (key === id ? "" : key.slice(id.length + 2));
  const [qty, setQty] = useState<Record<string, string>>(() => {
    const keys = start.variants.length ? start.variants.map((v) => v.id) : [id];
    return Object.fromEntries(keys.map((k) => [suffix(k), String(stock[k] ?? 0)]));
  });
  const [busy, setBusy] = useState<"" | "draft" | "submit">("");
  const [error, setError] = useState("");

  const set = (patch: Partial<Product>) => setP((x) => ({ ...x, ...patch }));
  // "None of the above": the seller suggests a main category and subcategory for the admin to add
  const [other, setOther] = useState(!!start.suggestedCategory?.main);
  const [suggest, setSuggest] = useState({ main: start.suggestedCategory?.main ?? "", sub: start.suggestedCategory?.sub ?? "" });

  const options: ProductOption[] = useMemo(
    () =>
      opts
        .map((o) => ({
          name: o.name.trim() || "Option",
          values: [...new Set(o.values.split(",").map((v) => v.trim()).filter(Boolean))].slice(0, 20).map((label) => ({ label })),
        }))
        .filter((o) => o.values.length),
    [opts]
  );
  const variants = useMemo(() => buildVariants({ id, price: p.price, mrp: p.mrp, options, variants: p.variants }), [id, p.price, p.mrp, options, p.variants]);
  const vKey = (values: string[]) => slugify(values.join(" "));
  const setVariant = (values: string[], patch: { price?: number; mrp?: number; sku?: string }) => {
    const all = variants.map((v) => (vKey(v.values) === vKey(values) ? { ...v, ...patch } : v));
    set({ variants: all });
  };

  const live = !!listing?.live;
  const [preview, setPreview] = useState(false);
  /** the product as it would be saved */
  const current = (): Product => ({
    ...p,
    category: other ? "" : p.category,
    suggestedCategory: other && suggest.main.trim() ? { main: suggest.main.trim(), sub: suggest.sub.trim() } : undefined,
    options,
    variants,
    highlights: highlights.split("\n").map((h) => h.trim()).filter(Boolean),
  });
  const save = async (submit: boolean) => {
    setError("");
    setBusy(submit ? "submit" : "draft");
    const product = {
      ...p,
      category: other ? "" : p.category,
      suggestedCategory: other && suggest.main.trim() ? { main: suggest.main.trim(), sub: suggest.sub.trim() } : undefined,
      options,
      variants,
      highlights: highlights.split("\n").map((h) => h.trim()).filter(Boolean),
    };
    const keys = variants.length ? variants.map((v) => vKey(v.values)) : [""];
    const stockOut = Object.fromEntries(keys.map((k) => [k, Math.max(0, Math.round(Number(qty[k] ?? 0)) || 0)]));
    const res = await fetch(listing ? `/api/seller/listings/${listing.id}` : "/api/seller/listings", {
      method: listing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product, submit, stock: stockOut }),
    }).catch(() => null);
    setBusy("");
    if (!res?.ok) return setError(res ? (await res.json().catch(() => ({}))).error || "Couldn't save." : "Couldn't reach the server.");
    const { listing: saved } = (await res.json()) as { listing: Listing };
    onSaved(
      saved.status === "pending"
        ? "Sent for review. We'll check it soon."
        : saved.status === "approved"
          ? "Saved. Price and stock changes are live."
          : "Saved as a draft."
    );
  };

  const mains = categories.filter((c) => !c.parent);

  return (
    <Modal
      title={listing ? "Edit product" : "Add a product"}
      onClose={onClose}
      wide
      footer={
        <>
          {error && <p className="mr-auto self-center text-sm font-medium text-red-600">{error}</p>}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="outline" onClick={() => setPreview(true)}>
            <Eye className="h-4 w-4" /> Preview
          </Button>
          <Button variant="outline" onClick={() => save(false)} disabled={!!busy}>
            {busy === "draft" && <LoaderCircle className="h-4 w-4 animate-spin" />} Save draft
          </Button>
          <Button variant="accent" onClick={() => save(true)} disabled={!!busy}>
            {busy === "submit" && <LoaderCircle className="h-4 w-4 animate-spin" />} {live ? "Save & send changes for review" : "Send for review"}
          </Button>
        </>
      }
    >
      {preview && (
        <ProductPreview
          product={current()}
          rate={commission}
          storeName={storeName}
          categoryLabel={other ? [suggest.main, suggest.sub].filter(Boolean).join(" › ") : categories.find((c) => c.id === p.category)?.label}
          onClose={() => setPreview(false)}
        />
      )}
      <div className="space-y-6">
        {listing?.status === "rejected" && listing.reviewNote && (
          <p className="flex gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <b>Changes needed:</b> {listing.reviewNote}
            </span>
          </p>
        )}
        {live && (
          <p className="rounded-lg bg-aura-canvas px-4 py-3 text-sm text-aura-ink">
            This product is live. <b>Price and stock</b> changes go live as soon as you save. Changes to the name, photos, text, category or options are checked
            first; until then customers see the current version.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Product name" className="sm:col-span-2">
            <input className={inputCls} value={p.title} onChange={(e) => set({ title: e.target.value })} maxLength={160} placeholder="e.g. Bamboo cutting board, large" />
          </Field>
          <Field label="Category">
            <select
              className={inputCls}
              value={other ? "__other" : p.category}
              onChange={(e) => {
                const v = e.target.value;
                setOther(v === "__other");
                set({ category: v === "__other" ? "" : v });
              }}
            >
              <option value="">Choose a category…</option>
              {mains.map((m) => {
                const subs = categories.filter((c) => c.parent === m.id);
                return subs.length ? (
                  <optgroup key={m.id} label={m.label}>
                    <option value={m.id}>{m.label} (general)</option>
                    {subs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </optgroup>
                ) : (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                );
              })}
              <option value="__other">None of the above: suggest a new category</option>
            </select>
          </Field>
          {other && (
            <div className="grid gap-3 rounded-lg bg-aura-canvas p-3 sm:col-span-2 sm:grid-cols-2">
              <p className="text-xs text-aura-muted sm:col-span-2">
                Tell us where it belongs. We&rsquo;ll add the category (or pick the closest one) when we review your product.
              </p>
              <Field label="Main category">
                <input className={inputCls} value={suggest.main} onChange={(e) => setSuggest({ ...suggest, main: e.target.value })} maxLength={60} placeholder="e.g. Pet Supplies" />
              </Field>
              <Field label="Subcategory (optional)">
                <input className={inputCls} value={suggest.sub} onChange={(e) => setSuggest({ ...suggest, sub: e.target.value })} maxLength={60} placeholder="e.g. Dog Beds" />
              </Field>
            </div>
          )}
          <Field label="SKU / your code (optional)">
            <input className={inputCls} value={p.sku ?? ""} onChange={(e) => set({ sku: e.target.value })} maxLength={60} />
          </Field>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-semibold text-aura-ink">Photos</p>
          <p className="mb-2 text-xs text-aura-muted">A clear main photo on a plain background, plus up to 7 more. JPG, PNG or WebP.</p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            <div className="col-span-2 row-span-2">
              <ImageDrop value={p.image} onChange={(v) => set({ image: v })} category={p.category} endpoint={UPLOAD} label="Main photo" />
            </div>
            {p.gallery.map((g, i) => (
              <ImageDrop
                key={g + i}
                value={g}
                compact
                endpoint={UPLOAD}
                category={p.category}
                label={`Photo ${i + 2}`}
                onChange={(v) => set({ gallery: v ? p.gallery.map((x, j) => (j === i ? v : x)) : p.gallery.filter((_, j) => j !== i) })}
              />
            ))}
            {p.gallery.length < 7 && (
              <ImageDrop
                value=""
                compact
                endpoint={UPLOAD}
                category={p.category}
                label="More photos"
                maxFiles={7 - p.gallery.length}
                onMany={(urls) => set({ gallery: [...p.gallery, ...urls].slice(0, 7) })}
                onChange={(v) => v && set({ gallery: [...p.gallery, v].slice(0, 7) })}
              />
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Short description" hint="One or two lines." className="sm:col-span-2">
            <input className={inputCls} value={p.description ?? ""} onChange={(e) => set({ description: e.target.value })} maxLength={600} />
          </Field>
          <Field label="Highlights" hint="One per line, e.g. “Made from natural bamboo”.">
            <textarea className={`${inputCls} h-32 py-2`} value={highlights} onChange={(e) => setHighlights(e.target.value)} maxLength={1700} />
          </Field>
          <Field label="Full details" hint="Size, material, what's in the box, care…">
            <textarea className={`${inputCls} h-32 py-2`} value={p.details ?? ""} onChange={(e) => set({ details: e.target.value })} maxLength={5000} />
          </Field>
        </div>

        {/* options and prices */}
        <div className="rounded-lg border border-aura-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-aura-ink">Options</p>
              <p className="text-xs text-aura-muted">Only if it comes in different colours, sizes or packs. Each combination gets its own price and stock.</p>
            </div>
            {opts.length < 2 && (
              <Button variant="outline" onClick={() => setOpts([...opts, { name: opts.length ? "Size" : "Colour", values: "" }])}>
                <Plus className="h-4 w-4" /> Add option
              </Button>
            )}
          </div>
          {opts.map((o, i) => (
            <div key={i} className="mt-3 grid grid-cols-[120px_minmax(0,1fr)_auto] items-center gap-2">
              <input className={inputCls} value={o.name} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} maxLength={30} aria-label="Option name" />
              <input
                className={inputCls}
                value={o.values}
                onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, values: e.target.value } : x)))}
                placeholder="Values, separated by commas: Red, Blue, Green"
                aria-label={`${o.name} values`}
              />
              <button type="button" onClick={() => setOpts(opts.filter((_, j) => j !== i))} aria-label="Remove option" className="grid h-10 w-10 place-items-center rounded-lg text-red-600 hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950">
            <p>
              Enter every price <b>including GST</b>. No GST is added at checkout.
            </p>
            <p className="mt-1">
              EVERSELL adds its <b>{commission}% commission</b> on top of your selling price, so shoppers see a slightly higher price, and you get the full price you enter. For example, your price{" "}
              {formatPrice(1000)} shows as <b>{formatPrice(shopPrice(1000, commission))}</b> on the shop. The shop price never goes above the MRP.
            </p>
          </div>
          {variants.length === 0 ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field label="Your selling price incl. GST (₹)">
                <input className={inputCls} type="number" min={0} value={p.price || ""} onChange={(e) => set({ price: Number(e.target.value) })} />
                <ShopPriceNote price={p.price} mrp={p.mrp} rate={commission} />
              </Field>
              <Field label="MRP incl. GST (₹)" hint="The price before discount.">
                <input className={inputCls} type="number" min={0} value={p.mrp || ""} onChange={(e) => set({ mrp: Number(e.target.value) })} />
              </Field>
              <Field label="Stock">
                <input className={inputCls} type="number" min={0} value={qty[""] ?? "0"} onChange={(e) => setQty({ ...qty, "": e.target.value })} />
              </Field>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs text-aura-muted">
                  <tr>
                    <th className="py-1.5 font-semibold">Option</th>
                    <th className="py-1.5 font-semibold">Your price ₹ incl. GST</th>
                    <th className="py-1.5 font-semibold">MRP ₹ incl. GST</th>
                    <th className="py-1.5 font-semibold">Shop price (+{commission}%)</th>
                    <th className="py-1.5 font-semibold">SKU</th>
                    <th className="py-1.5 font-semibold">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aura-line">
                  {variants.map((v) => {
                    const k = vKey(v.values);
                    return (
                      <tr key={k}>
                        <td className="py-2 pr-2 font-medium text-aura-ink">{v.values.join(" / ")}</td>
                        <td className="py-2 pr-2">
                          <input className={`${inputCls} h-9 min-w-[5rem]`} type="number" min={0} value={v.price || ""} onChange={(e) => setVariant(v.values, { price: Number(e.target.value) })} />
                        </td>
                        <td className="py-2 pr-2">
                          <input className={`${inputCls} h-9 min-w-[5rem]`} type="number" min={0} value={v.mrp || ""} onChange={(e) => setVariant(v.values, { mrp: Number(e.target.value) })} />
                        </td>
                        <td className="whitespace-nowrap py-2 pr-2 font-semibold text-aura-ink">{v.price > 0 ? formatPrice(shopPrice(v.price, commission, v.mrp)) : "—"}</td>
                        <td className="py-2 pr-2">
                          <input className={`${inputCls} h-9 min-w-[5rem]`} value={v.sku ?? ""} onChange={(e) => setVariant(v.values, { sku: e.target.value })} maxLength={60} />
                        </td>
                        <td className="py-2">
                          <input className={`${inputCls} h-9 min-w-[5rem]`} type="number" min={0} value={qty[k] ?? "0"} onChange={(e) => setQty({ ...qty, [k]: e.target.value })} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-lg bg-aura-canvas px-4 py-3">
            <span className="text-sm font-semibold text-aura-ink">Cash on Delivery</span>
            <Toggle label="Cash on Delivery" checked={p.codAvailable !== false} onChange={(v) => set({ codAvailable: v })} onLabel="Yes" offLabel="No" />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-aura-canvas px-4 py-3">
            <span className="text-sm font-semibold text-aura-ink">Returns accepted</span>
            <Toggle label="Returns accepted" checked={p.returnsAvailable !== false} onChange={(v) => set({ returnsAvailable: v })} onLabel="Yes" offLabel="No" />
          </div>
          <Field label="HSN code (optional)">
            <input className={inputCls} value={p.hsn ?? ""} onChange={(e) => set({ hsn: e.target.value })} maxLength={8} inputMode="numeric" />
          </Field>
          <Field label="GST % included in the price">
            <select className={inputCls} value={p.gstRate ?? ""} onChange={(e) => set({ gstRate: e.target.value === "" ? undefined : Number(e.target.value) })}>
              <option value="">Store default</option>
              {GST_RATES.map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}

/** Under the price box: what shoppers will pay once the commission is added */
function ShopPriceNote({ price, mrp, rate }: { price: number; mrp: number; rate: number }) {
  if (!(price > 0)) return null;
  const shop = shopPrice(price, rate, mrp);
  const capped = shop < Math.round(price * (1 + rate / 100));
  return (
    <span className="mt-1 block text-xs text-aura-muted">
      Shop price: <b className="text-aura-ink">{formatPrice(shop)}</b> (your price + {rate}%). You get {formatPrice(price)}.
      {capped && <span className="block text-amber-700">Kept at the MRP: shop prices can&rsquo;t go above the MRP.</span>}
    </span>
  );
}
