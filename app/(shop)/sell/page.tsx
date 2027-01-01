import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, PackageCheck, Store, Wallet } from "lucide-react";
import SellerSignup from "@/components/seller/SellerSignup";
import { readContent } from "@/lib/content";
import { currentSeller } from "@/lib/seller-auth";
import { brand, type SellBanner } from "@/data/products";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `Sell on ${brand.name}`, description: `List your products on ${brand.name} and reach shoppers across India.` };

const STEPS = [
  { icon: Store, title: "Apply", text: "Tell us about your business. We review every seller." },
  { icon: BadgeCheck, title: "Get approved", text: "Once approved, add your products. Each one is checked before it goes live." },
  { icon: PackageCheck, title: "Ship orders", text: "You see your orders, pack them and ship from your own place." },
  { icon: Wallet, title: "Get paid", text: "Your earnings for delivered orders are paid to your bank account." },
];

export default async function SellPage() {
  const [{ settings, sellGuide: guide, sellBanner: top }, seller] = await Promise.all([readContent(), currentSeller()]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      {top.active && top.image && <SellTopBanner banner={top} />}

      <div className={`max-w-2xl ${top.active && top.image ? "mt-8" : ""}`}>
        <p className="text-sm font-semibold uppercase tracking-wide text-aura-terracotta">For sellers</p>
        <h1 className="mt-1 font-display text-3xl font-bold leading-tight text-aura-ink sm:text-4xl">Sell your products on {brand.name}</h1>
        <p className="mt-3 text-base leading-7 text-aura-muted">
          Reach our shoppers without building your own store. You list your products and ship your orders; we handle the shop, payments and customers.
        </p>
      </div>

      {guide.active && guide.image ? (
        <picture className="mt-8 block">
          {guide.mobileImage && <source media="(max-width: 639px)" srcSet={guide.mobileImage} />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={guide.image} alt={guide.alt} className="h-auto w-full rounded-2xl border border-black/5 bg-white" />
        </picture>
      ) : (
        <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-black/5 bg-white p-4">
              <s.icon className="h-6 w-6 text-aura-emerald" />
              <p className="mt-2 font-semibold text-aura-ink">
                {i + 1}. {s.title}
              </p>
              <p className="mt-1 text-sm leading-6 text-aura-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      )}

      <div id="apply" className="mt-10 scroll-mt-28">
        {seller ? (
          <div className="rounded-xl border border-black/5 bg-white p-6">
            <p className="font-semibold text-aura-ink">You&rsquo;re signed in as {seller.storeName}.</p>
            <Link href="/seller" className="mt-3 inline-flex h-11 items-center rounded-lg bg-aura-emerald px-5 text-sm font-semibold text-white hover:bg-aura-deep">
              Open seller dashboard
            </Link>
          </div>
        ) : settings.sellerSignups ? (
          <>
            <h2 className="mb-4 text-xl font-bold text-aura-ink">Apply to become a seller</h2>
            <SellerSignup brandName={brand.name} commission={settings.sellerCommission} />
          </>
        ) : (
          <p className="rounded-xl bg-white p-6 text-aura-muted">We&rsquo;re not taking new sellers right now. Please check back soon.</p>
        )}
      </div>
    </div>
  );
}

function SellTopBanner({ banner }: { banner: SellBanner }) {
  const pic = (
    <picture className="block">
      {banner.mobileImage && <source media="(max-width: 639px)" srcSet={banner.mobileImage} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.image} alt={banner.alt} className="h-auto w-full rounded-2xl" />
    </picture>
  );
  if (!banner.link) return pic;
  const external = /^https?:/i.test(banner.link);
  return (
    <a href={banner.link} className="block overflow-hidden rounded-2xl transition hover:opacity-95" {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
      {pic}
    </a>
  );
}
