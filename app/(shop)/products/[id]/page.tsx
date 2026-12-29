import { approvedReviews } from "@/lib/reviews";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductDetail from "@/components/shop/ProductDetail";
import { loadShop } from "@/lib/shop";
import { offerFor } from "@/data/products";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ variant?: string }> };

async function find(id: string) {
  const { storefront } = await loadShop();
  return storefront.products.find((p) => p.id === decodeURIComponent(id));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await find((await params).id);
  if (!p) return { title: "Product not found" };
  const offer = offerFor(p);
  return {
    title: p.title,
    description: (p.description || p.details || "").slice(0, 160) || `Buy ${p.title} at ₹${offer.price} from AURA.`,
    openGraph: { title: p.title, images: p.image && !p.image.startsWith("/api/") ? [p.image] : undefined },
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const id = decodeURIComponent((await params).id);
  const { storefront, content } = await loadShop();
  const p = storefront.products.find((x) => x.id === id);
  if (!p) notFound();
  const { variant } = await searchParams;
  const customHtml = content.products.find((x) => x.id === p.id)?.customHtml ?? "";
  const reviews = (await approvedReviews().catch(() => [])).filter((r) => r.product === p.id).slice(0, 30);
  return <ProductDetail key={p.id} product={p} initialVariant={variant} customHtml={customHtml} reviews={reviews} />;
}
