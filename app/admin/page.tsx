import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminApp from "@/components/admin/AdminApp";
import { readContent, readContentRev, readInventory } from "@/lib/content";
import { ADMIN_COOKIE, isAdmin, usingDefaultPassword } from "@/lib/auth";
import { razorpayKeys } from "@/lib/razorpay";
import { mailConfig } from "@/lib/mailer";
import { keyValue } from "@/lib/keys";
import { authProviders } from "@/lib/social-auth";
import { siteUrl } from "@/lib/order-email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  // Check the admin session here (not only in middleware) so a changed password always applies
  if (!(await isAdmin((await cookies()).get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
  const [content, inventory, rev] = await Promise.all([readContent(), readInventory(), readContentRev()]);
  const [keys, mail, webhookSecret] = await Promise.all([razorpayKeys(), mailConfig(), keyValue("RAZORPAY_WEBHOOK_SECRET")]);
  const auth = authProviders();
  return (
    <AdminApp
      initial={content}
      initialRev={rev}
      initialInventory={inventory}
      defaultPassword={usingDefaultPassword()}
      razorpay={{ configured: !!keys, test: !!keys?.test, webhook: !!webhookSecret }}
      services={{
        email: { configured: !!mail, from: mail?.from ?? "", host: mail?.host ?? "" },
        google: auth.google,
        facebook: auth.facebook,
        sms: auth.sms,
        siteUrl: siteUrl(),
      }}
    />
  );
}
