import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SellerLogin from "@/components/seller/SellerLogin";
import ThemeStyle from "@/components/ThemeStyle";
import { readContent } from "@/lib/content";
import { currentSeller } from "@/lib/seller-auth";
import { brand } from "@/data/products";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Seller sign in", robots: { index: false, follow: false } };

export default async function SellerLoginPage() {
  if (await currentSeller()) redirect("/seller");
  const { appearance } = await readContent();
  return (
    <>
      <ThemeStyle appearance={appearance} />
      <SellerLogin logo={appearance} brandName={brand.name} />
    </>
  );
}
