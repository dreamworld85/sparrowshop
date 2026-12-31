import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SellerApp from "@/components/seller/SellerApp";
import ThemeStyle from "@/components/ThemeStyle";
import { readContent } from "@/lib/content";
import { currentSeller } from "@/lib/seller-auth";
import { sellerDashboard } from "@/lib/seller-data";
import { brand } from "@/data/products";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Seller dashboard", robots: { index: false, follow: false } };

export default async function SellerPage() {
  const seller = await currentSeller();
  if (!seller) redirect("/seller/login");
  const [{ appearance }, data] = await Promise.all([readContent(), sellerDashboard(seller)]);
  return (
    <>
      <ThemeStyle appearance={appearance} />
      <SellerApp initial={data} appearance={appearance} brandName={brand.name} />
    </>
  );
}
