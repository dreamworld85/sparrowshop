import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminApp from "@/components/admin/AdminApp";
import { readContent, readInventory } from "@/lib/content";
import { ADMIN_COOKIE, isAdmin, usingDefaultPassword } from "@/lib/auth";
import { razorpayKeys } from "@/lib/razorpay";
import { mailConfig } from "@/lib/mailer";
import { authProviders } from "@/lib/social-auth";
import { siteUrl } from "@/lib/order-email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  // Check the admin session here (not only in middleware) so a changed password always applies
  if (!(await isAdmin((await cookies()).get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
  const [content, inventory] = await Promise.all([readContent(), readInventory()]);
  const keys = razorpayKeys();
  const mail = mailConfig();
  const auth = authProviders();
  return (
    <AdminApp
      initial={content}
      initialInventory={inventory}
      defaultPassword={usingDefaultPassword()}
      razorpay={{ configured: !!keys, test: !!keys?.test, webhook: !!process.env.RAZORPAY_WEBHOOK_SECRET }}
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
