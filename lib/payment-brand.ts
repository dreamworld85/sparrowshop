import { createHash } from "crypto";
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
  // An uploaded logo is sent on a square of the header colour, so Razorpay's white logo box blends in.
  // ?v= changes when the logo or colour changes, so Razorpay doesn't keep an old copy.
  if (logo.startsWith("/api/media/") && siteUrl().startsWith("https://")) {
    const v = createHash("sha1").update(`${logo}|${a.colors.header}`).digest("hex").slice(0, 10);
    return { name, image: `${siteUrl()}/api/payment-logo?v=${v}` };
  }
  // Razorpay needs a full https:// link to the picture
  return /^https:\/\//.test(logo) ? { name, image: logo } : { name };
}
