import ShopLayout from "./(shop)/layout";
export { generateViewport } from "./(shop)/layout";
import CategoryStrip from "@/components/CategoryStrip";
import HeroBanners from "@/components/HeroBanners";
import ProductGrid from "@/components/ProductGrid";
import PromoBanners from "@/components/PromoBanners";
import FeaturedSpotlight from "@/components/FeaturedSpotlight";
import { loadShop } from "@/lib/shop";

// Read the store on every request so admin changes show up straight away
export const dynamic = "force-dynamic";

/**
 * Home page. It lives here (not inside the (shop) folder) and wraps itself in
 * the shop layout, so it gets the same header, footer, bag and wishlist.
 */
export default async function Home() {
  const { storefront: sf } = await loadShop();
  return (
    <ShopLayout>
      <main className="mx-auto max-w-[1320px] space-y-10 px-4 pb-4 sm:space-y-12 lg:px-6">
        <CategoryStrip />
        <HeroBanners banners={sf.banners.hero} />
        <ProductGrid id="new-arrivals" title={sf.labels.newArrivals} products={sf.newArrivals} href="/products?sort=new" />
        <ProductGrid id="best-sellers" title={sf.labels.bestSellers} products={sf.bestSellers} href="/products?sort=popular" />
        <PromoBanners variant="mini" banners={sf.banners.mini} />
        <ProductGrid id="best-deals" title={sf.labels.bestDeals} products={sf.bestDeals} href="/products?sort=discount" />
        <PromoBanners variant="wide" banners={sf.banners.mid} />
        <FeaturedSpotlight featured={sf.featured} title={sf.labels.featured} />
        <PromoBanners variant="exclusive" title={sf.labels.exclusive} banners={sf.banners.exclusive} />
      </main>
    </ShopLayout>
  );
}
