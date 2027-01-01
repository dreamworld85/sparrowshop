"use client";

import { useMemo, useState } from "react";
import { Star } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { Modal } from "@/components/admin/ui";
import { discountPercent, formatPrice, type Product } from "@/data/products";
import { shopPrice } from "@/data/sellers";

/** Plain text of a description that may hold simple HTML */
const plain = (html: string) =>
  html
    .replace(/<(br|\/p|\/li|\/h\d)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/**
 * How a seller's product will look on the shop: the product card in the listing and the
 * top of the product page, with EVERSELL's commission added to the price.
 */
export default function ProductPreview({
  product,
  rate,
  storeName,
  categoryLabel,
  onClose,
}: {
  product: Product;
  rate: number;
  storeName: string;
  categoryLabel?: string;
  onClose: () => void;
}) {
  const p = product;
  const hasOptions = p.variants.length > 0 && p.options.length > 0;
  const [picked, setPicked] = useState<string[]>(() => (hasOptions ? p.variants[0].values : []));
  const variant = hasOptions ? p.variants.find((v) => v.values.every((x, i) => x === picked[i])) ?? p.variants[0] : undefined;

  const own = variant ? variant.price : p.price;
  const mrp = variant ? variant.mrp : p.mrp;
  const price = shopPrice(own, rate, mrp);
  const cardOwn = hasOptions ? Math.min(...p.variants.map((v) => v.price)) : p.price;
  const cardVariant = hasOptions ? p.variants.find((v) => v.price === cardOwn) : undefined;
  const cardMrp = cardVariant ? cardVariant.mrp : p.mrp;
  const cardPrice = shopPrice(cardOwn, rate, cardMrp);

  const photos = useMemo(() => [p.image, ...p.gallery].filter(Boolean).slice(0, 8), [p.image, p.gallery]);
  const [photo, setPhoto] = useState(0);
  const main = (variant?.image || photos[photo] || p.image) ?? "";
  const text = plain(p.description || "");

  return (
    <Modal title="Preview: how shoppers will see it" onClose={onClose} wide>
      <div className="space-y-5">
        <p className="rounded-lg bg-aura-emerald/10 px-3 py-2 text-xs leading-5 text-aura-ink">
          Your price <b>{formatPrice(own)}</b> + {rate}% EVERSELL commission = <b>{formatPrice(price)}</b> shown to shoppers. You get{" "}
          <b>{formatPrice(own)}</b> for each one delivered.
          {price === mrp && price < Math.round(own * (1 + rate / 100)) && " (The shop price can't go above the MRP, so it stops at the MRP.)"}
        </p>

        <div className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
          {/* the card in product lists */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-aura-muted">In product lists</p>
            <div className="overflow-hidden rounded-xl border border-black/5 bg-white shadow-sm">
              <div className="relative aspect-square bg-aura-canvas">
                {p.image ? <SmartImage src={p.image} alt="" category={p.category} className="h-full w-full" /> : <span className="grid h-full place-items-center text-xs text-aura-muted">No photo yet</span>}
                {discountPercent({ price: cardPrice, mrp: cardMrp }) > 0 && (
                  <span className="absolute left-2 top-2 rounded-full bg-aura-terracotta px-2.5 py-1 text-[11px] font-bold leading-none text-white">
                    {discountPercent({ price: cardPrice, mrp: cardMrp })}% OFF
                  </span>
                )}
              </div>
              <div className="space-y-1 p-3">
                <p className="line-clamp-2 text-sm font-medium leading-5 text-aura-ink">{p.title || "Product name"}</p>
                <p className="flex items-center gap-1 text-xs text-aura-muted">
                  <Star className="h-3 w-3" /> New
                </p>
                <p className="flex flex-wrap items-baseline gap-x-1.5">
                  {hasOptions && <span className="text-xs text-aura-muted">from</span>}
                  <span className="text-base font-extrabold text-aura-price">{formatPrice(cardPrice)}</span>
                  {cardMrp > cardPrice && <span className="text-xs text-aura-muted line-through">{formatPrice(cardMrp)}</span>}
                </p>
              </div>
            </div>
          </div>

          {/* the top of the product page */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-aura-muted">Product page</p>
            <div className="grid gap-4 rounded-xl border border-black/5 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div>
                <div className="aspect-square overflow-hidden rounded-lg bg-aura-canvas">
                  {main ? <SmartImage src={main} alt="" category={p.category} className="h-full w-full" /> : <span className="grid h-full place-items-center text-xs text-aura-muted">No photo yet</span>}
                </div>
                {photos.length > 1 && (
                  <div className="mt-2 flex gap-1.5 overflow-x-auto">
                    {photos.map((src, i) => (
                      <button key={src + i} type="button" onClick={() => setPhoto(i)} className={`h-12 w-12 shrink-0 overflow-hidden rounded-md border-2 ${i === photo ? "border-aura-emerald" : "border-transparent"}`} aria-label={`Photo ${i + 1}`}>
                        <SmartImage src={src} alt="" category={p.category} className="h-full w-full" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="min-w-0 space-y-3">
                {categoryLabel && <p className="text-xs text-aura-muted">{categoryLabel}</p>}
                <h3 className="text-lg font-bold leading-6 text-aura-ink">{p.title || "Product name"}</h3>
                <p className="text-xs text-aura-muted">
                  Sold by <b className="text-aura-ink">{storeName}</b>
                </p>
                <div>
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-2xl font-extrabold text-aura-price">{formatPrice(price)}</span>
                    {mrp > price && <span className="text-base text-aura-muted line-through">{formatPrice(mrp)}</span>}
                    {discountPercent({ price, mrp }) > 0 && <span className="text-sm font-bold text-aura-terracotta">{discountPercent({ price, mrp })}% off</span>}
                  </p>
                  <p className="text-xs text-aura-muted">Inclusive of all taxes</p>
                </div>
                {hasOptions &&
                  p.options.map((o, oi) => (
                    <div key={o.name}>
                      <p className="mb-1.5 text-sm font-semibold text-aura-ink">{o.name}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {o.values.map((v) => (
                          <button
                            key={v.label}
                            type="button"
                            onClick={() => setPicked((x) => x.map((y, i) => (i === oi ? v.label : y)))}
                            className={`rounded-lg border px-3 py-1.5 text-sm ${picked[oi] === v.label ? "border-aura-emerald bg-aura-emerald/10 font-semibold text-aura-emerald" : "border-aura-line text-aura-ink"}`}
                          >
                            {v.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                {p.highlights.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-sm text-aura-ink/85">
                    {p.highlights.slice(0, 6).map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
                {text && <p className="line-clamp-6 whitespace-pre-line text-sm leading-6 text-aura-muted">{text}</p>}
              </div>
            </div>
          </div>
        </div>
        <p className="text-xs text-aura-muted">The real page also shows delivery details, reviews and similar products. Stars show once shoppers review it.</p>
      </div>
    </Modal>
  );
}
