import type { Metadata } from "next";
import LoginForm from "@/components/admin/LoginForm";
import ThemeStyle from "@/components/ThemeStyle";
import { readContent } from "@/lib/content";
import { usingDefaultPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default async function LoginPage() {
  const { appearance } = await readContent();
  return (
    <>
      <ThemeStyle appearance={appearance} />
      <LoginForm showDefaultHint={usingDefaultPassword() && process.env.NODE_ENV !== "production"} logo={appearance} />
    </>
  );
}
