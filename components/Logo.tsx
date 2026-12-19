import Link from "next/link";
import { brand } from "@/data/products";
import type { Appearance } from "@/data/theme";

interface LogoProps {
  showTagline?: boolean;
  href?: string;
  /** Uploaded logo image; empty = the built-in AURA mark */
  src?: string;
  /** Height of an uploaded logo, in px */
  height?: number;
  /** Show the store name beside an uploaded logo */
  showName?: boolean;
  /** Text next to the logo (Admin → Appearance) */
  name?: string;
  /** Small line under the name */
  tagline?: string;
}

/** Logo settings for the header or the footer, from Admin → Appearance */
export function logoFor(a: Appearance | undefined, where: "header" | "footer"): Pick<LogoProps, "src" | "height" | "showName" | "name" | "tagline"> {
  if (!a) return {};
  const text = { name: a.logoText, tagline: a.logoTagline };
  return where === "footer"
    ? { src: a.footerLogo || a.headerLogo, height: a.footerLogoHeight, showName: a.showName, ...text }
    : { src: a.headerLogo, height: a.headerLogoHeight, showName: a.showName, ...text };
}

/** The store logo. It always links home: the shop's landing page, or the admin overview inside /admin. */
export default function Logo({
  showTagline = true,
  href = "/",
  src,
  height = 40,
  showName = false,
  name: storeName = brand.name,
  tagline = brand.tagline,
}: LogoProps) {
  // long names get smaller letters and less spacing so they still fit the header
  const long = storeName.length > 10;
  const name = (
    <span className="min-w-0 leading-none">
      <span className={`block truncate font-display font-extrabold ${long ? "text-[17px] tracking-[0.04em] sm:text-[19px]" : "text-[22px] tracking-[0.14em]"}`}>
        {storeName}
      </span>
      {showTagline && tagline && <span className="mt-0.5 hidden truncate text-[10px] font-medium text-white/60 sm:block">{tagline}</span>}
    </span>
  );

  if (src)
    return (
      <Link href={href} className="flex min-w-0 items-center gap-2.5" aria-label={`${storeName} home`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={showName ? "" : storeName}
          style={{ height }}
          className="w-auto max-w-[170px] shrink-0 object-contain sm:max-w-[240px]"
        />
        {showName && name}
      </Link>
    );

  return (
    <Link href={href} className="flex min-w-0 items-center gap-2.5" aria-label={`${storeName} home`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#ffd23f] to-[#ffb000] shadow-inner">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" style={{ stroke: "var(--color-aura-deep)" }} strokeWidth={2} strokeLinecap="round">
          <path d="M5 15a7 7 0 0 1 14 0" />
          <path d="M3 18.5h18" />
          <path d="M12 4.5v1.8M6.2 7.2l1.2 1.2M17.8 7.2l-1.2 1.2" />
        </svg>
      </span>
      {name}
    </Link>
  );
}
