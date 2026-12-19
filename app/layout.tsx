import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { readContent } from "@/lib/content";
import { DEFAULT_APPEARANCE } from "@/data/theme";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", weight: ["500", "600"] });

/** Site title, description and browser-tab icon come from Admin → Appearance → Site identity */
export async function generateMetadata(): Promise<Metadata> {
  const a = await readContent()
    .then((c) => c.appearance)
    .catch(() => DEFAULT_APPEARANCE);
  return {
    // pages set their own short title ("Checkout"); the store name is added after it
    title: { default: a.siteTitle, template: `%s · ${a.logoText}` },
    description: a.siteDescription,
    applicationName: a.logoText,
    openGraph: { siteName: a.logoText, title: a.siteTitle, description: a.siteDescription },
    icons: a.favicon ? { icon: a.favicon, shortcut: a.favicon, apple: a.favicon } : undefined,
  };
}

export const viewport: Viewport = {
  themeColor: "#5b2bd0",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
