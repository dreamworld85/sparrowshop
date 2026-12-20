"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import SectionHeader from "@/components/SectionHeader";
import { AddButton, DiscountBadge, Price, Rating, WishlistButton } from "@/components/ProductCard";
import { useStore } from "@/context/StoreContext";
import { hasVariants, offerFor, productUrl, totalStock, type ShopProduct, type Storefront } from "@/data/products";

function CompactCard({ product }: { product: ShopProduct }) {
  const offer = offerFor(product);
  return (
    <article className="group relative flex flex-1 items-center gap-3 rounded-lg border border-aura-line bg-white p-3 transition hover:border-transparent hover:shadow-lg hover:shadow-black/[0.06] sm:gap-4">
      <div className="relative shrink-0 overflow-hidden rounded-md bg-[#F6F4EF]">
        <SmartImage
          src={product.image}
          alt={product.title}
          category={product.category}
          className="h-24 w-24 transition duration-500 group-hover:scale-105 sm:h-28 sm:w-28"
        />
        <DiscountBadge price={offer.price} mrp={offer.mrp} className="absolute left-1.5 top-1.5 px-2! py-0.5! text-[10px]!" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3 className="line-clamp-2 text-sm font-medium leading-5 text-aura-ink">
          <Link href={productUrl(product)} className="after:absolute after:inset-0 after:content-['']">
            {product.title}
          </Link>
        </h3>
        <Rating product={product} />
        <div className="relative z-10 flex items-end justify-between gap-2">
          <Price price={offer.price} mrp={offer.mrp} from={offer.from} />
          <AddButton product={product} className="h-9! w-9!" />
        </div>
      </div>
    </article>
  );
}

function Spotlight({ product }: { product: ShopProduct }) {
  const { addToCart } = useStore();
  const offer = offerFor(product);
  const stock = totalStock(product);
  const btn =
    "flex w-full items-center justify-center gap-2 rounded-lg bg-aura-terracotta py-3.5 text-[15px] font-bold text-white shadow-lg shadow-aura-terracotta/30 transition hover:bg-aura-terracotta-dark active:scale-[0.99]";
  return (
    <article className="relative flex h-full flex-col rounded-xl border-2 border-aura-emerald bg-white p-4 shadow-xl shadow-aura-emerald/10 sm:p-5">
      <div className="absolute left-5 top-5 z-10 flex gap-2 sm:left-6 sm:top-6">
        <DiscountBadge price={offer.price} mrp={offer.mrp} />
        <span className="rounded-full bg-aura-emerald px-2.5 py-1 text-[11px] font-bold leading-none text-white">Bestseller</span>
      </div>
      <WishlistButton product={product} className="absolute right-5 top-5 z-10 sm:right-6 sm:top-6" />

      <Link href={productUrl(product)} className="overflow-hidden rounded-lg bg-gradient-to-br from-aura-sand to-aura-peach">
        <SmartImage
          src={product.image}
          alt={product.title}
          category={product.category}
          iconClassName="h-1/4 w-1/4"
          className="aspect-[4/3] w-full transition duration-700 hover:scale-105 lg:aspect-square"
        />
      </Link>

      <div className="flex flex-1 flex-col pt-4">
        <h3 className="text-lg font-bold leading-snug text-aura-ink sm:text-xl">
          <Link href={productUrl(product)} className="hover:text-aura-emerald">
            {product.title}
          </Link>
        </h3>
        <div className="mt-2 flex items-center justify-between gap-3">
          <Rating product={product} />
          <span className={`text-xs font-semibold ${stock > 0 ? "text-aura-emerald" : "text-aura-terracotta"}`}>
            {stock > 0 ? "In stock" : "Sold out"}
          </span>
        </div>
        <div className="mt-3">
          <Price price={offer.price} mrp={offer.mrp} from={offer.from} large />
        </div>
        {product.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-aura-muted">{product.description}</p>}
        <div className="mt-auto pt-4">
          {hasVariants(product) ? (
            <Link href={productUrl(product)} className={btn}>
              Choose options
            </Link>
          ) : (
            <button onClick={() => addToCart(product)} disabled={stock <= 0} className={`${btn} disabled:cursor-not-allowed disabled:opacity-50`}>
              <ShoppingCart className="h-5 w-5" /> {stock > 0 ? "Add to Cart" : "Sold out"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function FeaturedSpotlight({ featured, title = "Featured Products" }: { featured: Storefront["featured"]; title?: string }) {
  const { left, spotlight, right } = featured;
  if (!left.length && !spotlight && !right.length) return null;
  const sides = [left, right];
  return (
    <section id="featured">
      <SectionHeader title={title} />
      <div className={`grid gap-4 lg:gap-5 ${spotlight ? "lg:grid-cols-[1fr_1.1fr_1fr]" : "md:grid-cols-2"}`}>
        <div className="flex flex-col gap-4">
          {sides[0].map((p) => (
            <CompactCard key={p.id} product={p} />
          ))}
        </div>
        {spotlight && (
          <div className="order-first lg:order-none">
            <Spotlight product={spotlight} />
          </div>
        )}
        <div className="flex flex-col gap-4">
          {sides[1].map((p) => (
            <CompactCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </section>
  );
}
