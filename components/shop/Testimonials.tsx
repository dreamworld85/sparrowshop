"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Quote, Star, X } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import type { Testimonial } from "@/data/products";

export default function Testimonials({ title, items }: { title: string; items: Testimonial[] }) {
  const row = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  if (!items.length) return null;
  const scroll = (dir: -1 | 1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.9, behavior: "smooth" });

  return (
    <section className="mt-14 px-4 sm:px-0" aria-label={title}>
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="text-lg font-bold text-aura-ink sm:text-xl">{title}</h2>
        {items.length > 3 && (
          <div className="hidden gap-2 sm:flex">
            <button onClick={() => scroll(-1)} aria-label="Previous testimonials" className="grid h-9 w-9 place-items-center rounded-full bg-white text-aura-ink ring-1 ring-aura-line transition hover:text-aura-emerald">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button onClick={() => scroll(1)} aria-label="More testimonials" className="grid h-9 w-9 place-items-center rounded-full bg-white text-aura-ink ring-1 ring-aura-line transition hover:text-aura-emerald">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      <div ref={row} className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:gap-4 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {items.map((t) => (
          <figure
            key={t.id}
            className="flex w-[85%] shrink-0 snap-start flex-col rounded-2xl bg-white p-5 ring-1 ring-aura-line sm:w-[calc((100%-2rem)/3)]"
          >
            <div className="flex items-center justify-between">
              <Quote className="h-7 w-7 text-aura-emerald/25" aria-hidden />
              {t.rating > 0 && (
                <span className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className={`h-4 w-4 ${i < t.rating ? "fill-amber-400 text-amber-400" : "text-black/15"}`} />
                  ))}
                </span>
              )}
            </div>
            {t.text && <blockquote className="mt-3 flex-1 whitespace-pre-line text-[15px] leading-6 text-aura-ink/85">{t.text}</blockquote>}
            {t.images.length > 0 && (
              <div className="mt-4 flex gap-2">
                {t.images.map((src, i) => (
                  <button key={i} onClick={() => setZoom(src)} aria-label={`Open photo ${i + 1} from ${t.name || "customer"}`} className="h-16 w-16 overflow-hidden rounded-lg ring-1 ring-aura-line transition hover:ring-aura-emerald">
                    <SmartImage src={src} alt="" category="more" className="h-full w-full" />
                  </button>
                ))}
              </div>
            )}
            <figcaption className="mt-4 flex items-center gap-3 border-t border-aura-line pt-4">
              {t.photo ? (
                <SmartImage src={t.photo} alt="" category="more" className="h-11 w-11 shrink-0 rounded-full ring-2 ring-aura-sage" />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-aura-sage text-base font-bold text-aura-emerald">
                  {(t.name || "?").trim().charAt(0).toUpperCase()}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-aura-ink">{t.name || "Customer"}</span>
                {t.place && <span className="block truncate text-xs text-aura-muted">{t.place}</span>}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label="Customer photo" className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4" onClick={() => setZoom(null)}>
          <button aria-label="Close photo" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25">
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-[85vh] max-w-full rounded-lg object-contain" />
        </div>
      )}
    </section>
  );
}
