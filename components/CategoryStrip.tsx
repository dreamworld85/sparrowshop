"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { isIconSetImage } from "@/data/category-icons";
import { useStore } from "@/context/StoreContext";
import { topCategories } from "@/data/products";

/** Up to this many categories are spread evenly across the row on computers; more scroll */
const SPREAD_MAX = 8;

/**
 * "Shop by category": small round tiles. On computers up to 8 categories are
 * spread evenly across the full width; with more, the row scrolls with arrows.
 * On phones it swipes.
 */
export default function CategoryStrip({ active }: { active?: string }) {
  const { storefront } = useStore();
  const tiles = topCategories(storefront.categories);
  const spread = tiles.length <= SPREAD_MAX;
  const row = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const update = () => {
    const el = row.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4 });
  };
  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [tiles.length]);

  const scrollBy = (dir: -1 | 1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.9, behavior: "smooth" });
  if (!tiles.length) return null;

  return (
    <section aria-label="Shop by category" className="relative pt-6">
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="text-base font-bold text-aura-ink sm:text-lg">Shop by category</h2>
        <Link href="/products" className="group inline-flex items-center gap-1 text-sm font-semibold text-aura-emerald hover:underline">
          View all <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>

      <ul
        ref={row}
        onScroll={update}
        style={spread ? ({ "--cols": tiles.length } as CSSProperties) : undefined}
        className={`no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto scroll-smooth px-4 pb-1 sm:gap-6 lg:mx-0 lg:px-0 ${
          spread
            ? // 6–8 fill the row edge to edge; fewer line up from the left under the heading
              `lg:grid lg:overflow-visible ${
                tiles.length >= 6 ? "lg:grid-cols-[repeat(var(--cols),minmax(0,170px))] lg:justify-between lg:gap-4" : "lg:grid-cols-[repeat(var(--cols),120px)] lg:justify-start lg:gap-10"
              }`
            : "lg:gap-8 lg:scroll-px-0"
        }`}
      >
        {tiles.map((c) => {
          const on = active === c.id;
          return (
            <li key={c.id} className={`w-[72px] shrink-0 snap-start sm:w-[88px] ${spread ? "lg:flex lg:w-auto lg:justify-center" : ""}`}>
              <Link
                href={`/products?category=${encodeURIComponent(c.id)}`}
                aria-current={on ? "page" : undefined}
                className="group flex w-full flex-col items-center gap-2.5 text-center lg:w-[104px]"
              >
                <span
                  className={`relative grid aspect-square w-full place-items-center overflow-hidden rounded-full ${c.tint} transition duration-200 group-hover:-translate-y-1 group-hover:shadow-lg ${
                    on ? "ring-2 ring-aura-emerald ring-offset-2" : "ring-1 ring-black/5"
                  }`}
                >
                  {/* the whole picture, centred, with the same space on every side */}
                  <span className={`absolute inset-0 grid place-items-center ${c.image ? (isIconSetImage(c.image) ? "p-[24%]" : "p-[16%]") : ""}`}>
                    <SmartImage
                      src={c.image}
                      alt=""
                      category={c.id}
                      fit="contain"
                      iconClassName="h-2/5 w-2/5"
                      className="h-full w-full transition duration-300 group-hover:scale-105"
                    />
                  </span>
                </span>
                <span
                  className={`line-clamp-2 text-[11.5px] leading-tight sm:text-[13px] ${
                    on ? "font-bold text-aura-emerald" : "font-medium text-aura-ink/80 group-hover:text-aura-emerald"
                  }`}
                >
                  {c.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* computer arrows, only when the row scrolls */}
      {!spread && !edges.start && (
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label="Previous categories"
          className="absolute -left-4 top-[calc(4.25rem+44px)] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-aura-ink shadow-lg ring-1 ring-black/5 transition hover:text-aura-emerald sm:grid"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {!spread && !edges.end && (
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label="More categories"
          className="absolute -right-4 top-[calc(4.25rem+44px)] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-aura-ink shadow-lg ring-1 ring-black/5 transition hover:text-aura-emerald sm:grid"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}
