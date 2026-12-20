import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { readContent } from "@/lib/content";
import { DEFAULT_APPEARANCE } from "@/data/theme";
import "./globals.css";

/* The font is loaded by the browser from Google Fonts (not downloaded during the build,
   so a slow connection on the build server can't make the deploy fail). */
const FONT_URL = "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";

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
    <html lang="en-IN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={FONT_URL} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
