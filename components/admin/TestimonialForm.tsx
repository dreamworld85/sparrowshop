"use client";

import { Star, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useAdmin } from "@/components/admin/AdminContext";
import { Field, ImageDrop, inputCls } from "@/components/admin/ui";
import type { Testimonial } from "@/data/products";

export const MAX_TESTIMONIAL_IMAGES = 4;
const MAX_IMAGES = MAX_TESTIMONIAL_IMAGES;

export const newTestimonial = (product = ""): Testimonial => ({
  id: `t-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
  name: "",
  photo: "",
  place: "",
  text: "",
  rating: 5,
  images: [],
  product,
  active: true,
});

/** Fields for one testimonial: photo, name, place, text, stars, photos (and where it shows) */
export default function TestimonialForm({
  t,
  onChange,
  showProduct = true,
}: {
  t: Testimonial;
  onChange: (patch: Partial<Testimonial>) => void;
  /** false inside the product editor, where it always belongs to that product */
  showProduct?: boolean;
}) {
  const { content, library } = useAdmin();
  const setImage = (k: number, url: string) => {
    const imgs = [...t.images];
    if (url) imgs[k] = url;
    else imgs.splice(k, 1);
    onChange({ images: imgs.filter(Boolean).slice(0, MAX_IMAGES) });
  };
  return (
    <div className="grid gap-5 p-4 md:grid-cols-[9rem_1fr]">
      <div>
        <p className="mb-1.5 text-xs font-semibold text-aura-muted">Customer photo</p>
        <ImageDrop value={t.photo} onChange={(v) => onChange({ photo: v })} category="more" library={library} className="aspect-square rounded-full" label="customer photo" />
      </div>

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Customer name">
            <input className={inputCls} value={t.name} onChange={(e) => onChange({ name: e.target.value })} maxLength={60} placeholder="e.g. Anjali R." />
          </Field>
          <Field label="Place or short line" hint="Optional, e.g. Kochi">
            <input className={inputCls} value={t.place} onChange={(e) => onChange({ place: e.target.value })} maxLength={60} />
          </Field>
        </div>

        <Field label="What they said">
          <textarea className={`${inputCls} h-28 resize-y py-2.5`} value={t.text} onChange={(e) => onChange({ text: e.target.value })} maxLength={1200} />
        </Field>

        <div className={`grid gap-4 ${showProduct ? "sm:grid-cols-2" : ""}`}>
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Stars they gave</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onChange({ rating: n })} className="p-0.5">
                  <Star className={`h-6 w-6 ${n <= t.rating ? "fill-amber-400 text-amber-400" : "text-black/20"}`} />
                </button>
              ))}
              {t.rating > 0 && (
                <button type="button" onClick={() => onChange({ rating: 0 })} className="ml-2 inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-aura-muted hover:text-aura-ink">
                  <X className="h-3.5 w-3.5" /> No stars
                </button>
              )}
            </div>
          </div>
          {showProduct && (
          <Field label="Show on">
            <select className={inputCls} value={t.product} onChange={(e) => onChange({ product: e.target.value })}>
              <option value="">Every product page</option>
              {content.products.map((p) => (
                <option key={p.id} value={p.id}>
                  Only: {p.title.length > 60 ? `${p.title.slice(0, 60)}…` : p.title}
                </option>
              ))}
            </select>
          </Field>
          )}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-semibold text-aura-ink">
            Photos they shared <span className="font-normal text-aura-muted">({t.images.length}/{MAX_IMAGES}, optional)</span>
          </p>
          <div className="grid grid-cols-4 gap-2 sm:max-w-md">
            {t.images.map((src, k) => (
              <ImageDrop key={`${src}-${k}`} value={src} onChange={(v) => setImage(k, v)} category="more" library={library} compact label={`photo ${k + 1}`} />
            ))}
            {t.images.length < MAX_IMAGES && (
              <ImageDrop
                value=""
                onChange={(v) => v && setImage(t.images.length, v)}
                onMany={(urls) => onChange({ images: [...t.images, ...urls].slice(0, MAX_IMAGES) })}
                maxFiles={MAX_IMAGES - t.images.length}
                category="more"
                library={library}
                compact
                label="Add photos"
              />
            )}
          </div>
        </div>

        {/* small preview of how the card's footer looks */}
        <div className="flex items-center gap-3 rounded-lg bg-aura-canvas px-3 py-2.5">
          {t.photo ? (
            <SmartImage src={t.photo} alt="" category="more" className="h-9 w-9 shrink-0 rounded-full" />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-aura-sage text-sm font-bold text-aura-emerald">{(t.name || "?").charAt(0).toUpperCase()}</span>
          )}
          <span className="min-w-0 text-sm">
            <span className="block truncate font-bold text-aura-ink">{t.name || "Customer name"}</span>
            {t.place && <span className="block truncate text-xs text-aura-muted">{t.place}</span>}
          </span>
        </div>
      </div>
    </div>
  );
}
