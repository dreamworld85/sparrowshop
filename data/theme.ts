/**
 * Website look: theme colours and logos, editable in Admin → Appearance.
 *
 * The shop's Tailwind tokens (bg-aura-deep, text-aura-price …) read CSS
 * variables, so the saved colours are applied by printing a small
 * `:root { --color-aura-… }` style block on every page (see themeCss).
 */

export interface ThemeColors {
  topbar: string;
  header: string;
  primary: string;
  offer: string;
  price: string;
  footer: string;
  text: string;
  background: string;
}

export interface Appearance {
  colors: ThemeColors;
  /** Uploaded header logo ("" = the built-in AURA mark) */
  headerLogo: string;
  /** Uploaded footer logo ("" = same as the header logo) */
  footerLogo: string;
  /** Logo heights in pixels */
  headerLogoHeight: number;
  footerLogoHeight: number;
  /** Show the store name as text beside an uploaded logo */
  showName: boolean;
  /** Name shown in the header next to the logo (and in the footer) */
  logoText: string;
  /** Small line under the name in the header */
  logoTagline: string;
  /** Browser tab title for the home page; other pages add their own name in front */
  siteTitle: string;
  /** Short description for Google and link previews */
  siteDescription: string;
  /** Uploaded browser tab icon ("" = the built-in icon) */
  favicon: string;
}

export const TEXT_LIMITS = { logoText: 24, logoTagline: 48, siteTitle: 70, siteDescription: 200 } as const;

export const THEME_FIELDS: { key: keyof ThemeColors; cssVar: string; label: string; hint: string; onWhite?: boolean }[] = [
  { key: "header", cssVar: "deep", label: "Header", hint: "Main header bar, mobile menu and admin header (white text sits on it)" },
  { key: "topbar", cssVar: "night", label: "Top strip", hint: "Thin bar above the header" },
  { key: "primary", cssVar: "emerald", label: "Buttons & links", hint: "Main buttons, links, ratings, selected options", onWhite: true },
  { key: "offer", cssVar: "terracotta", label: "Offers & Buy buttons", hint: "Discount badges, bag count, Buy now, Place order", onWhite: true },
  { key: "price", cssVar: "price", label: "Prices", hint: "Selling prices on cards and product pages", onWhite: true },
  { key: "footer", cssVar: "footer", label: "Footer", hint: "Footer background (white text sits on it)" },
  { key: "text", cssVar: "ink", label: "Text & headings", hint: "Headlines and body text", onWhite: true },
  { key: "background", cssVar: "canvas", label: "Page background", hint: "Behind products and sections" },
];

export const DEFAULT_COLORS: ThemeColors = {
  topbar: "#4a1fb8",
  header: "#5b2bd0",
  primary: "#5226c4",
  offer: "#e53950",
  price: "#e53950",
  footer: "#2a1170",
  text: "#1d1b29",
  background: "#f7f6fb",
};

export const THEME_PRESETS: { name: string; colors: ThemeColors }[] = [
  { name: "Royal Purple", colors: DEFAULT_COLORS },
  {
    name: "Emerald & Terracotta",
    colors: { topbar: "#0e3b31", header: "#14493d", primary: "#1f5c4d", offer: "#c8643b", price: "#1f2421", footer: "#0d2f28", text: "#1f2421", background: "#faf7f2" },
  },
  {
    name: "Ocean Blue",
    colors: { topbar: "#0b4fa8", header: "#1565c0", primary: "#1257b0", offer: "#ff6a00", price: "#1f2937", footer: "#0b2a55", text: "#18202c", background: "#f4f7fb" },
  },
  {
    name: "Midnight & Gold",
    colors: { topbar: "#0b0b12", header: "#17171f", primary: "#1f1f2b", offer: "#c9962b", price: "#17171f", footer: "#0b0b12", text: "#17171f", background: "#f7f5f0" },
  },
  {
    name: "Rose",
    colors: { topbar: "#a3164f", header: "#c2185b", primary: "#b0154f", offer: "#ff5a36", price: "#c2185b", footer: "#4a0a24", text: "#2a1520", background: "#fdf6f8" },
  },
  {
    name: "Fresh Green",
    colors: { topbar: "#0a7d3e", header: "#0c9a4b", primary: "#0a8442", offer: "#f2541b", price: "#1b1f1c", footer: "#063d20", text: "#1b1f1c", background: "#f5f9f6" },
  },
];

export const DEFAULT_APPEARANCE: Appearance = {
  colors: DEFAULT_COLORS,
  headerLogo: "",
  footerLogo: "",
  headerLogoHeight: 40,
  footerLogoHeight: 44,
  showName: false,
  logoText: "AURA",
  logoTagline: "Everyday Living, Elevated",
  siteTitle: "AURA — Everyday Living, Elevated",
  siteDescription:
    "Shop AURA's curated skincare, home decor, bags, apparel, floor mats and daily essentials. Free delivery on orders above ₹499.",
  favicon: "",
};

export const LOGO_HEIGHT = { min: 24, max: 72 } as const;

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (v: unknown): v is string => typeof v === "string" && HEX.test(v);

/** Only our own uploads (or plain https images) can be used as logos */
const cleanLogo = (v: unknown) => {
  const s = typeof v === "string" ? v.trim().slice(0, 1000) : "";
  return /^\/api\/media\/[\w.-]+$/.test(s) || /^\/images\/[\w./-]+$/.test(s) || /^https:\/\/[^\s"'<>]+$/.test(s) ? s : "";
};

const height = (v: unknown, fallback: number) => {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? Math.round(Math.min(LOGO_HEIGHT.max, Math.max(LOGO_HEIGHT.min, n))) : fallback;
};

export function normalizeAppearance(raw: unknown): Appearance {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const c = (r.colors && typeof r.colors === "object" ? r.colors : {}) as Record<string, unknown>;
  const colors = Object.fromEntries(
    (Object.keys(DEFAULT_COLORS) as (keyof ThemeColors)[]).map((k) => [k, isHex(c[k]) ? (c[k] as string).toLowerCase() : DEFAULT_COLORS[k]])
  ) as unknown as ThemeColors;
  return {
    colors,
    headerLogo: cleanLogo(r.headerLogo),
    footerLogo: cleanLogo(r.footerLogo),
    headerLogoHeight: height(r.headerLogoHeight, DEFAULT_APPEARANCE.headerLogoHeight),
    footerLogoHeight: height(r.footerLogoHeight, DEFAULT_APPEARANCE.footerLogoHeight),
    showName: !!r.showName,
    logoText: text(r.logoText, TEXT_LIMITS.logoText, DEFAULT_APPEARANCE.logoText),
    // an empty tagline is allowed (hides the line)
    logoTagline: typeof r.logoTagline === "string" ? oneLine(r.logoTagline, TEXT_LIMITS.logoTagline) : DEFAULT_APPEARANCE.logoTagline,
    siteTitle: text(r.siteTitle, TEXT_LIMITS.siteTitle, DEFAULT_APPEARANCE.siteTitle),
    siteDescription: text(r.siteDescription, TEXT_LIMITS.siteDescription, DEFAULT_APPEARANCE.siteDescription),
    favicon: cleanLogo(r.favicon),
  };
}

const oneLine = (v: string, max: number) => v.replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
/** A short line of text; falls back to the default when empty */
const text = (v: unknown, max: number, fallback: string) => (typeof v === "string" && oneLine(v, max)) || fallback;

/* ------------------------------------------------------------------ */
/* Colour helpers                                                      */
/* ------------------------------------------------------------------ */

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");

/** Mix a colour towards another (amount 0–1) */
export const mix = (hex: string, other: string, amount: number) => {
  const a = rgb(hex);
  const b = rgb(other);
  return toHex(a.map((v, i) => v + (b[i] - v) * amount));
};

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio between two colours (1–21) */
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** The CSS that applies a theme. Printed in a <style> tag on shop and admin pages. */
export function themeCss(a: Appearance) {
  const c = a.colors;
  const vars: Record<string, string> = {
    night: c.topbar,
    deep: c.header,
    emerald: c.primary,
    terracotta: c.offer,
    "terracotta-dark": mix(c.offer, "#000000", 0.14),
    price: c.price,
    footer: c.footer,
    ink: c.text,
    muted: c.text === DEFAULT_COLORS.text ? "#6c6880" : mix(c.text, "#ffffff", 0.42),
    canvas: c.background,
    line: c.background === DEFAULT_COLORS.background && c.text === DEFAULT_COLORS.text ? "#ebe8f3" : mix(c.background, c.text, 0.08),
  };
  // html:root beats the plain :root defaults from globals.css, wherever this tag lands
  return `html:root{${Object.entries(vars)
    .map(([k, v]) => `--color-aura-${k}:${v}`)
    .join(";")}}`;
}
