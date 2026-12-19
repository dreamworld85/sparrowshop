import type { Metadata } from "next";
import AccountView from "@/components/shop/AccountView";
import { authProviders } from "@/lib/social-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  // only allow going back to a page on this site
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "";
  const p = authProviders();
  return (
    <AccountView
      next={safeNext}
      signIn={{ google: p.google, facebook: p.facebook, phone: !!p.sms, phoneTest: p.sms === "test" }}
      error={typeof error === "string" ? error.slice(0, 200) : ""}
    />
  );
}
