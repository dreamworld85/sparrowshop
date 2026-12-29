import { readContent } from "@/lib/content";
import { siteUrl } from "@/lib/order-email";
import { brand } from "@/data/products";

/**
 * Name and logo shown at the top of the Razorpay payment window,
 * taken from Admin → Appearance (store name and header logo).
 */
export async function paymentBrand(): Promise<{ name: string; image?: string }> {
  const { appearance: a } = await readContent();
  const name = (a.logoText || brand.name).trim().slice(0, 40);
  const logo = (a.headerLogo || a.footerLogo || "").trim();
  if (!logo) return { name };
  // Razorpay needs a full https:// link to the picture
  const image = /^https:\/\//.test(logo) ? logo : logo.startsWith("/") && siteUrl().startsWith("https://") ? `${siteUrl()}${logo}` : undefined;
  return image ? { name, image } : { name };
}
