"use client";

import { ArrowDown, ArrowUp, Plus, Star, Trash2, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { clone, useAdmin } from "@/components/admin/AdminContext";
import { Button, Field, IconButton, ImageDrop, Toggle, inputCls } from "@/components/admin/ui";
import type { Testimonial } from "@/data/products";

const MAX_IMAGES = 4;

export default function TestimonialsView() {
  const { content, update, notify, ask, library } = useAdmin();
  const list = content.testimonials;

  const set = (i: number, patch: Partial<Testimonial>) => update((d) => Object.assign(d.testimonials[i], patch));
  const move = (i: number, dir: -1 | 1) =>
    update((d) => {
      const l = d.testimonials;
      const j = i + dir;
      if (j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]];
    });
  const add = () => {
    update((d) =>
      d.testimonials.unshift({ id: `t-${Date.now().toString(36)}`, name: "", photo: "", place: "", text: "", rating: 5, images: [], product: "", active: false })
    );
    notify("Testimonial added as hidden. Fill it in, then switch it on.");
  };
  const remove = async (i: number) => {
    const ok = await ask({ title: "Delete this testimonial?", body: `${list[i].name ? `${list[i].name}’s testimonial` : "This testimonial"} will be removed.`, confirm: "Delete", danger: true });
    if (!ok) return;
    const snapshot = clone(content);
    update((d) => d.testimonials.splice(i, 1));
    notify("Testimonial deleted", { undo: snapshot });
  };
  const setImage = (i: number, k: number, url: string) => {
    const imgs = [...list[i].images];
    if (url) imgs[k] = url;
    else imgs.splice(k, 1);
    set(i, { images: imgs.filter(Boolean).slice(0, MAX_IMAGES) });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-aura-ink">Testimonials</h1>
          <p className="max-w-2xl text-sm text-aura-muted">
            Shown above the footer on product pages. Add what real customers told you (WhatsApp, Instagram, calls), with their permission to use their name and photo.
          </p>
        </div>
        <Button variant="accent" onClick={add} disabled={list.length >= 100}>
          <Plus className="h-4 w-4" /> Add testimonial
        </Button>
      </div>

      {!list.length && (
        <div className="rounded-lg border border-dashed border-black/15 bg-white px-6 py-12 text-center text-sm text-aura-muted">
          No testimonials yet. The section stays hidden on product pages until you add one and switch it on.
        </div>
      )}

      <ul className="space-y-4">
        {list.map((t, i) => (
          <li key={t.id} className={`rounded-lg border border-black/5 bg-white ${t.active ? "" : "opacity-90"}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-aura-line px-4 py-2.5">
              <span className="truncate text-sm font-bold text-aura-ink">{t.name || `Testimonial ${i + 1}`}</span>
              <span className="ml-auto" />
              <Toggle label="Testimonial visible" checked={t.active} onChange={(v) => set(i, { active: v })} onLabel="Shown" offLabel="Hidden" />
              <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp className="h-4 w-4" />
              </IconButton>
              <IconButton label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown className="h-4 w-4" />
              </IconButton>
              <IconButton label="Delete testimonial" onClick={() => remove(i)} className="hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </div>

            <div className="grid gap-5 p-4 md:grid-cols-[9rem_1fr]">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-aura-muted">Customer photo</p>
                <ImageDrop value={t.photo} onChange={(v) => set(i, { photo: v })} category="more" library={library} className="aspect-square rounded-full" label="customer photo" />
              </div>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Customer name">
                    <input className={inputCls} value={t.name} onChange={(e) => set(i, { name: e.target.value })} maxLength={60} placeholder="e.g. Anjali R." />
                  </Field>
                  <Field label="Place or short line" hint="Optional, e.g. Kochi">
                    <input className={inputCls} value={t.place} onChange={(e) => set(i, { place: e.target.value })} maxLength={60} />
                  </Field>
                </div>

                <Field label="What they said">
                  <textarea className={`${inputCls} h-28 resize-y py-2.5`} value={t.text} onChange={(e) => set(i, { text: e.target.value })} maxLength={1200} />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <span className="mb-1.5 block text-sm font-semibold text-aura-ink">Stars they gave</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => set(i, { rating: n })} className="p-0.5">
                          <Star className={`h-6 w-6 ${n <= t.rating ? "fill-amber-400 text-amber-400" : "text-black/20"}`} />
                        </button>
                      ))}
                      {t.rating > 0 && (
                        <button type="button" onClick={() => set(i, { rating: 0 })} className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-aura-muted hover:text-aura-ink">
                          <X className="h-3.5 w-3.5" /> No stars
                        </button>
                      )}
                    </div>
                  </div>
                  <Field label="Show on">
                    <select className={inputCls} value={t.product} onChange={(e) => set(i, { product: e.target.value })}>
                      <option value="">Every product page</option>
                      {content.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          Only: {p.title.length > 60 ? `${p.title.slice(0, 60)}…` : p.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div>
                  <p className="mb-1.5 text-sm font-semibold text-aura-ink">
                    Photos they shared <span className="font-normal text-aura-muted">({t.images.length}/{MAX_IMAGES}, optional)</span>
                  </p>
                  <div className="grid grid-cols-4 gap-2 sm:max-w-md">
                    {t.images.map((src, k) => (
                      <ImageDrop key={`${src}-${k}`} value={src} onChange={(v) => setImage(i, k, v)} category="more" library={library} compact label={`photo ${k + 1}`} />
                    ))}
                    {t.images.length < MAX_IMAGES && (
                      <ImageDrop
                        value=""
                        onChange={(v) => v && setImage(i, t.images.length, v)}
                        onMany={(urls) => set(i, { images: [...t.images, ...urls].slice(0, MAX_IMAGES) })}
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
          </li>
        ))}
      </ul>
    </div>
  );
}
