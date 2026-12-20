import type { ReactNode } from "react";
import type { Viewport } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import ThemeStyle from "@/components/ThemeStyle";
import { StoreProvider } from "@/context/StoreContext";
import { readContent } from "@/lib/content";
import { loadShop } from "@/lib/shop";

// Read the store on every request so admin changes show up straight away
export const dynamic = "force-dynamic";

/** Phone browser bar follows the header colour from Admin → Appearance */
export async function generateViewport(): Promise<Viewport> {
  const { appearance } = await readContent();
  return { themeColor: appearance.colors.header };
}

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const { storefront } = await loadShop();
  return (
    <StoreProvider storefront={storefront}>
      <ThemeStyle appearance={storefront.appearance} />
      <Navbar />
      {children}
      <Footer />
      <WhatsAppButton />
    </StoreProvider>
  );
}
