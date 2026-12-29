import type { Metadata } from "next";
import CheckoutView from "@/components/shop/CheckoutView";
import { razorpayKeys } from "@/lib/razorpay";
import { readContent } from "@/lib/content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const keys = await razorpayKeys();
  const { settings } = await readContent();
  return <CheckoutView razorpay={{ available: !!keys && settings.razorpayEnabled, test: !!keys?.test }} />;
}
