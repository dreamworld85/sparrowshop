"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { useStore } from "@/context/StoreContext";
import { topCategories } from "@/data/products";

/**
 * One scrollable row of small round category tiles. Arrow buttons scroll
 * when they don't all fit; on phones it swipes.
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
    <section aria-label="Shop by category" className="relative pt-5">
      <ul
        ref={row}
        onScroll={update}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto scroll-smooth px-4 pb-1 sm:gap-6 lg:mx-0 lg:gap-8 lg:scroll-px-0 lg:px-0"
      >
        {tiles.map((c) => {
          const isMore = c.id === "more";
          const on = active === c.id;
          return (
            <li key={c.id} className="w-[68px] shrink-0 snap-start sm:w-[84px]">
              <Link
                href={isMore ? "/products" : `/products?category=${encodeURIComponent(c.id)}`}
                aria-current={on ? "page" : undefined}
                className="group flex w-full flex-col items-center gap-2 text-center"
              >
                <span
                  className={`relative grid aspect-square w-full place-items-center overflow-hidden rounded-full ${isMore ? "bg-white" : c.tint} transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md ${
                    on ? "ring-2 ring-aura-emerald ring-offset-2" : isMore ? "ring-1 ring-aura-line" : "ring-1 ring-black/5"
                  }`}
                >
                  {isMore ? (
                    <LayoutGrid className="h-6 w-6 text-aura-emerald" strokeWidth={1.6} />
                  ) : (
                    // the whole picture, centred, with the same space on every side
                    <span className={`absolute inset-0 grid place-items-center ${c.image ? "p-[16%]" : ""}`}>
                      <SmartImage
                        src={c.image}
                        alt=""
                        category={c.id}
                        fit="contain"
                        iconClassName="h-2/5 w-2/5"
                        className="h-full w-full transition duration-300 group-hover:scale-105"
                      />
                    </span>
                  )}
                </span>
                <span
                  className={`line-clamp-2 text-[11.5px] leading-tight sm:text-xs ${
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

      {/* desktop arrows */}
      {!edges.start && (
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          aria-label="Previous categories"
          className="absolute -left-4 top-[calc(1.25rem+42px)] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-aura-ink shadow-lg ring-1 ring-black/5 transition hover:text-aura-emerald sm:grid"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {!edges.end && (
        <button
          type="button"
          onClick={() => scrollBy(1)}
          aria-label="More categories"
          className="absolute -right-4 top-[calc(1.25rem+42px)] hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-aura-ink shadow-lg ring-1 ring-black/5 transition hover:text-aura-emerald sm:grid"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}
    </section>
  );
}
