import type { Metadata } from "next";
import ProductListing, { type ListingParams } from "@/components/shop/ProductListing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shop all products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[])[0] : (sp[k] as string | undefined));
  const initial: ListingParams = {
    q: one("q"),
    category: one("category"),
    sort: one("sort"),
    price: one("price"),
    rating: one("rating"),
    discount: one("discount"),
    colour: one("colour"),
    size: one("size"),
    instock: one("instock"),
  };
  // remount when the URL changes (e.g. a new search from the header)
  return <ProductListing key={JSON.stringify(initial)} initial={initial} />;
}
