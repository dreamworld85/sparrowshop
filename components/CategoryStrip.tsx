"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useStore } from "@/context/StoreContext";
import { topCategories } from "@/data/products";

/**
 * One scrollable row of category tiles. On desktop exactly 8 tiles fit the
 * row and arrow buttons scroll to the rest; on phones it swipes.
 */
export default function CategoryStrip({ active }: { active?: string }) {
  const { storefront } = useStore();
  const tiles = [...topCategories(storefront.categories), { id: "more", label: "View all", image: "", tint: "bg-white" }];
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

  return (
    <section aria-label="Shop by category" className="relative pt-6">
      <ul
        ref={row}
        onScroll={update}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto scroll-smooth px-4 pb-2 sm:gap-4 lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {tiles.map((c) => {
          const isMore = c.id === "more";
          const on = active === c.id;
          return (
            // phones ~4 per view, tablets ~6, desktop exactly 8 (7 gaps of 16px)
            <li key={c.id} className="w-[84px] shrink-0 snap-start sm:w-[calc((100%-5*16px)/6)] lg:w-[calc((100%-7*16px)/8)]">
              <Link
                href={isMore ? "/products" : `/products?category=${encodeURIComponent(c.id)}`}
                aria-current={on ? "page" : undefined}
                className="group flex w-full flex-col items-center gap-2 text-center"
              >
                <span
                  className={`relative block aspect-[5/4] w-full overflow-hidden rounded-xl ${c.tint} ring-offset-2 transition duration-200 group-hover:shadow-lg ${
                    on ? "shadow-lg ring-2 ring-aura-emerald" : "ring-1 ring-black/5"
                  }`}
                >
                  {isMore ? (
                    <span className="grid h-full w-full place-items-center border border-dashed border-aura-emerald/30 text-aura-emerald">
                      <LayoutGrid className="h-7 w-7" strokeWidth={1.6} />
                    </span>
                  ) : (
                    // the whole picture, centred, with the same space on every side
                    <span className={`absolute inset-0 grid place-items-center ${c.image ? "p-[10%]" : ""}`}>
                      <SmartImage
                        src={c.image}
                        alt=""
                        category={c.id}
                        fit="contain"
                        className="h-full w-full transition duration-300 group-hover:scale-105"
                      />
                    </span>
                  )}
                </span>
                <span
                  className={`line-clamp-2 text-xs leading-tight sm:text-[13px] ${
                    on ? "font-bold text-aura-emerald" : "font-medium text-aura-ink group-hover:text-aura-emerald"
                  }`}
                >
                  {c.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* desktop arrows */}
      {!edges.start && (
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label="Previous categories"
          className="absolute -left-4 top-[calc(1.5rem+((100%-1.5rem-2.5rem)/2))] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-aura-ink shadow-lg ring-1 ring-black/5 transition hover:text-aura-emerald sm:grid"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {!edges.end && (
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label="More categories"
          className="absolute -right-4 top-[calc(1.5rem+((100%-1.5rem-2.5rem)/2))] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-aura-ink shadow-lg ring-1 ring-black/5 transition hover:text-aura-emerald sm:grid"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}
