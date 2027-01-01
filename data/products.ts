/**
 * AURA — store types, brand settings and shared helpers.
 * ------------------------------------------------------------
 * The catalogue (products, categories, banners, sections, coupons, settings)
 * lives in `content/store.json` and stock lives in `content/inventory.json`.
 * Both are edited from the admin dashboard at /admin. Everything in this file
 * is safe to use on both the server and in the browser.
 */

import { cleanHsn, normalizeSeller, optRate, type SellerInfo } from "@/data/gst";
import { normalizeAppearance, type Appearance } from "./theme";
import { normalizePages, type Pages } from "./pages";
export type { Appearance } from "./theme";

export type CategoryId = string;
export type ProductStatus = "live" | "draft";
export type BannerGroup = "hero" | "mini" | "mid" | "exclusive";

export interface Category {
  id: CategoryId;
  label: string;
  /** Tile image (path or URL). Empty → pastel icon tile */
  image: string;
  /** Tailwind background class for the tile, e.g. "bg-aura-sage" */
  tint: string;
  hidden?: boolean;
  /** Set on a subcategory: the id of its main category (one level deep) */
  parent?: string;
}

export interface OptionValue {
  label: string;
  /** Swatch colour for colour options, e.g. "#184E44" */
  hex?: string;
}

/** Common colour names → swatch colour, used when a colour is added in the admin */
const COLOUR_NAMES: Record<string, string> = {
  black: "#111111", white: "#ffffff", "off white": "#f4f1e8", ivory: "#fffff0", cream: "#f5ecd7", beige: "#e8d8b8", sand: "#d8c3a0",
  khaki: "#c3b091", tan: "#d2b48c", camel: "#c19a6b", brown: "#7b4a2d", chocolate: "#5a3220", coffee: "#6f4e37", rust: "#b7472a",
  grey: "#9ca3af", gray: "#9ca3af", silver: "#c0c0c0", charcoal: "#36454f", ash: "#b2beb5", graphite: "#41424c",
  red: "#d32f2f", maroon: "#800000", wine: "#722f37", burgundy: "#800020", cherry: "#c2185b", coral: "#ff7f50", rose: "#d98aa9",
  pink: "#f48fb1", "baby pink": "#f4c2c2", blush: "#f4c6c6", peach: "#ffcba4", salmon: "#fa8072", magenta: "#c2185b", fuchsia: "#e040fb",
  orange: "#f57c00", tangerine: "#fb9f5c", mustard: "#e1ad01", yellow: "#fbc02d", lemon: "#fff44f", gold: "#d4af37", golden: "#d4af37",
  green: "#2e7d32", olive: "#708238", sage: "#9caf88", mint: "#98d8b0", emerald: "#1f7a5a", "bottle green": "#006a4e", lime: "#cddc39",
  teal: "#008080", turquoise: "#40e0d0", aqua: "#5ce1e6", "sea green": "#2e8b57", forest: "#228b22", "forest green": "#228b22",
  blue: "#1e63c6", navy: "#1b2a4a", "navy blue": "#1b2a4a", "royal blue": "#2b4fc9", "sky blue": "#87ceeb", "baby blue": "#a7c7e7",
  indigo: "#3b4f8c", denim: "#3f5e8c", cobalt: "#0047ab", "powder blue": "#b0e0e6",
  purple: "#6a1b9a", violet: "#8f5cc2", lavender: "#c4a3f7", lilac: "#c8a2c8", mauve: "#b784a7", plum: "#8e4585", orchid: "#e7a8ec",
  copper: "#b87333", bronze: "#cd7f32", wood: "#a0703c", natural: "#e3d5b8", terracotta: "#c8643c", multicolor: "#bdbdbd", multicolour: "#bdbdbd",
};

const mix = (hex: string, to: number, amt: number) =>
  "#" +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amt) + to * amt))
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");

/** A starting swatch colour for a colour name: "Navy" → #1b2a4a, "Dark Grey" → darker grey, "#336699" → #336699 */
export function guessHex(name: string): string | undefined {
  const n = name.trim().toLowerCase().replace(/\s+/g, " ");
  const code = n.match(/#[0-9a-f]{6}\b/);
  if (code) return code[0];
  if (COLOUR_NAMES[n]) return COLOUR_NAMES[n];
  const m = n.match(/^(dark|deep|light|pale|pastel)\s+(.+)$/);
  if (m && COLOUR_NAMES[m[2]]) return mix(COLOUR_NAMES[m[2]], m[1] === "dark" || m[1] === "deep" ? 0 : 255, m[1] === "dark" || m[1] === "deep" ? 0.4 : 0.45);
  // "Sage Green", "Wine Red", "Wooden Brown": the first word that is a colour
  for (const w of n.split(" ")) if (COLOUR_NAMES[w]) return COLOUR_NAMES[w];
  return undefined;
}

export interface ProductOption {
  /** e.g. "Colour", "Size", "Pack" */
  name: string;
  values: OptionValue[];
}

export interface Variant {
  /** Globally unique, e.g. "p12--sage-m" */
  id: string;
  /** One value per option, in option order */
  values: string[];
  price: number;
  mrp: number;
  sku?: string;
  /** Optional photo shown when this variant is picked */
  image?: string;
}

export interface Product {
  id: string;
  title: string;
  category: CategoryId;
  /** Used when the product has no variants */
  price: number;
  mrp: number;
  rating: number;
  reviews: number;
  /** Main photo */
  image: string;
  /** Extra photos for the product page */
  gallery: string[];
  /** Short line used on the Featured spotlight card */
  description?: string;
  /** Longer text for the product page */
  details?: string;
  highlights: string[];
  options: ProductOption[];
  variants: Variant[];
  sku?: string;
  status: ProductStatus;
  createdAt?: number;
  /** The same product on other marketplaces ("Buy on Amazon" etc.). Empty = not shown. */
  links?: MarketLinks;
  /** Set on products listed by a marketplace seller (see data/sellers.ts) */
  sellerId?: string;
  /** The seller's store name, shown as "Sold by …" (shop only) */
  soldBy?: string;
  /** Seller products: a category the seller asked for when none fitted ("None of the above") */
  suggestedCategory?: { main: string; sub: string };
  /** This product never adds a delivery charge */
  freeShipping?: boolean;
  /** This product's own delivery charge for Kerala pincodes (₹). Not set = the store's Kerala charge */
  shippingKerala?: number;
  /** This product's own delivery charge outside Kerala (₹). Not set = the store's outside-Kerala charge */
  shippingOutside?: number;
  /** false = Cash on Delivery can't be used for an order with this product */
  codAvailable?: boolean;
  /** false = this product can't be returned */
  returnsAvailable?: boolean;
  /** HSN code for the GST invoice ("" = the store default) */
  hsn?: string;
  /** GST % included in the price (undefined = the store default) */
  gstRate?: number;
  /** Packing details, admin only (never sent to the shop): weight in kg, size in cm */
  packWeight?: number;
  packLength?: number;
  packWidth?: number;
  packHeight?: number;
  /** Your own HTML block shown above "You may also like" (scripts don't run) */
  customHtml?: string;
}

/** A customer testimonial (Admin → Testimonials), shown above the footer on product pages */
export interface Testimonial {
  id: string;
  name: string;
  /** Customer photo */
  photo: string;
  /** City or a short line under the name, e.g. "Kochi" */
  place: string;
  text: string;
  /** 1–5 stars, 0 = no stars shown */
  rating: number;
  /** Photos the customer shared (up to 4) */
  images: string[];
  /** "" = shown on every product page, or one product's id */
  product: string;
  active: boolean;
  /** set only for reviews written by buyers of a delivered order, never by the admin form */
  verified?: boolean;
}

/** Packing fields that stay in the admin and are removed from the shop data */
export const PACK_FIELDS = ["packWeight", "packLength", "packWidth", "packHeight"] as const;

export type Marketplace = "amazon" | "flipkart" | "meesho";
export type MarketLinks = Partial<Record<Marketplace, string>>;
export const MARKETPLACES: { id: Marketplace; label: string; host: RegExp; example: string }[] = [
  { id: "amazon", label: "Amazon", host: /(^|\.)(amazon\.[a-z.]+|amzn\.[a-z.]+|a\.co)$/i, example: "https://www.amazon.in/dp/B0XXXXXXXX" },
  { id: "flipkart", label: "Flipkart", host: /(^|\.)(flipkart\.com|fkrt\.it|fkrt\.cc)$/i, example: "https://www.flipkart.com/…/p/itm…" },
  { id: "meesho", label: "Meesho", host: /(^|\.)(meesho\.com|msho\.in)$/i, example: "https://www.meesho.com/…/p/…" },
];

/** A marketplace link if it is a real https link to that marketplace, else "" */
export function cleanMarketLink(id: Marketplace, v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const m = MARKETPLACES.find((x) => x.id === id)!;
    return u.protocol === "https:" && m.host.test(u.hostname) ? u.href.slice(0, 600) : "";
  } catch {
    return "";
  }
}

export interface Banner {
  id: string;
  title: string;
  subtitle?: string;
  cta: string;
  href: string;
  /** Tailwind background class (pastel) */
  bg: string;
  images: string[];
  /** Category used for the image fallback tile */
  category: CategoryId;
  active?: boolean;
  /** Hero banners: the small tag above the headline. Not set = the default tag, "" = no tag */
  badge?: string;
  /** Picture that fills the whole banner background (the colour shows while it loads) */
  bgImage?: string;
  /** Space inside each picture's frame, in px (0 = picture fills the frame) */
  imgPadding?: number;
  /** Space between the pictures and the banner's edges, in px (not set = the default) */
  imgMargin?: number;
  /** false = no border and no shadow on the pictures (older setting) */
  imgFrame?: boolean;
  /** Border around each picture, in px (not set = 4) */
  frameWidth?: number;
  /** Border colour, #rrggbb (not set = soft white) */
  frameColor?: string;
  /** Shadow under the pictures (default on) */
  imgShadow?: boolean;
  /** Colour behind a picture when it has padding, #rrggbb */
  imgBg?: string;
  /** Colours of the small tag, #rrggbb */
  badgeBg?: string;
  badgeText?: string;
}

export interface Sections {
  bestSellers: string[];
  bestDeals: string[];
  featuredLeft: string[];
  featuredSpotlight: string;
  featuredRight: string[];
}

export interface Coupon {
  code: string;
  description: string;
  type: "percent" | "flat";
  value: number;
  minOrder: number;
  /** Cap for percent coupons (0 = no cap) */
  maxDiscount: number;
  active: boolean;
  /** Shown as an offer on product and cart pages */
  public: boolean;
  /** yyyy-mm-dd, empty = never */
  expiresOn: string;
  /** Total uses allowed (0 = unlimited) */
  usageLimit: number;
}

export interface Settings {
  /** Delivery charge outside Kerala (and when the pincode isn't known yet) */
  shippingFee: number;
  /** Delivery charge for Kerala pincodes (670xxx–695xxx) */
  shippingFeeKerala: number;
  freeShippingAbove: number;
  codEnabled: boolean;
  codFee: number;
  /** COD not offered above this total (0 = no limit) */
  codMaxOrder: number;
  razorpayEnabled: boolean;
  deliveryDaysMin: number;
  deliveryDaysMax: number;
  returnDays: number;
  /** Highest quantity of one item per order */
  maxQtyPerItem: number;
  /** Email customers when their order is placed, confirmed, packed, shipped, delivered or cancelled */
  orderEmails: boolean;
  /** Email a welcome message when someone creates an account */
  welcomeEmails: boolean;
  /** Email the customer each time their account is signed in to */
  signInAlerts: boolean;
  /** Product page: show the "Available offers" box */
  showOffersBox: boolean;
  /** Product page: show the "Delivery" box (pincode check, charge, COD, returns) */
  showDeliveryBox: boolean;
  /** Shop: list main categories that have no live products yet */
  showEmptyCategories: boolean;
  /** Marketplace: default commission % EVERSELL keeps on seller sales */
  sellerCommission: number;
  /** Marketplace: show "Sell on EVERSELL" and accept new seller sign-ups */
  sellerSignups: boolean;
  /** Buyer reviews appear on the product page right away (off = they wait for admin approval) */
  reviewsAutoPublish: boolean;
}

export interface StoreContent {
  categories: Category[];
  products: Product[];
  sections: Sections;
  banners: Record<BannerGroup, Banner[]>;
  coupons: Coupon[];
  settings: Settings;
  /** Theme colours and logos (Admin → Appearance) */
  appearance: Appearance;
  /** Privacy, returns, shipping and terms pages */
  pages: Pages;
  /** Names of the homepage sections and the deals links (Admin → Homepage sections) */
  labels: SectionLabels;
  /** Business details for GST invoices and shipping labels (admin only, not sent to the shop) */
  seller: SellerInfo;
  /** Customer testimonials for the product pages */
  testimonials: Testimonial[];
  /** Banner at the top of the marketplace seller dashboard (Admin → Sellers) */
  sellerBanner: SellerBanner;
  /** "How it works" picture on the Sell on EVERSELL page (Admin → Sellers) */
  sellGuide: SellGuide;
  /** Banner at the very top of the Sell on EVERSELL page (Admin → Sellers) */
  sellBanner: SellBanner;
  /** Notice bar at the top of every seller's dashboard (Admin → Sellers) */
  sellerNotice: SellerNotice;
}

export interface SellerNotice {
  active: boolean;
  text: string;
}

export const DEFAULT_SELLER_NOTICE: SellerNotice = {
  active: true,
  text: "Enter all prices including GST. EVERSELL adds its {commission} commission on top of your selling price, so shoppers see a slightly higher price and you are paid the full price you entered. Please check your products and update any price that doesn't include GST.",
};

export interface SellBanner {
  active: boolean;
  /** wide picture for computers and tablets */
  image: string;
  /** picture for phones; empty = use the wide one */
  mobileImage: string;
  /** where a click goes: "#apply" (the form), a page like /products, or a full https:// link; empty = no link */
  link: string;
  /** what the banner says, for screen readers */
  alt: string;
}

export const DEFAULT_SELL_BANNER: SellBanner = {
  active: true,
  image: "/marketplace/sell-top-banner.svg",
  mobileImage: "/marketplace/sell-top-banner-mobile.svg",
  link: "#apply",
  alt: "Start selling on EVERSELL: reach shoppers across India. Apply now.",
};

export interface SellGuide {
  active: boolean;
  /** wide picture for computers and tablets */
  image: string;
  /** tall picture for phones; empty = use the wide one */
  mobileImage: string;
  /** what the picture says, for screen readers */
  alt: string;
}

export const DEFAULT_SELL_GUIDE: SellGuide = {
  active: true,
  image: "/marketplace/sell-how-it-works.svg",
  mobileImage: "/marketplace/sell-how-it-works-mobile.svg",
  alt: "How selling works: you list products, we check and publish them, shoppers order and pay, you pack and ship, and you get paid to your bank.",
};

export interface SellerBanner {
  active: boolean;
  image: string;
  title: string;
  text: string;
  /** button under the text: opens the seller's Add product */
  cta: string;
}

export const DEFAULT_SELLER_BANNER: SellerBanner = {
  active: true,
  image: "/marketplace/seller-banner.svg",
  title: "Grow your business with EVERSELL",
  text: "List your products, reach shoppers across India and get paid for every delivered order.",
  cta: "Add a product",
};

export interface SectionLabels {
  bestSellers: string;
  bestDeals: string;
  newArrivals: string;
  testimonials: string;
  featured: string;
  exclusive: string;
  /** Links under the search bar */
  navDeals: string;
  navBestSellers: string;
  navNew: string;
}
export const DEFAULT_LABELS: SectionLabels = {
  bestSellers: "Best Sellers",
  bestDeals: "Best Deals",
  newArrivals: "New Arrivals",
  testimonials: "What our customers say",
  featured: "Featured Products",
  exclusive: "Exclusive",
  navDeals: "Today's Deals",
  navBestSellers: "Best Sellers",
  navNew: "New Arrivals",
};
export function normalizeLabels(raw: unknown): SectionLabels {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out = { ...DEFAULT_LABELS };
  for (const k of Object.keys(DEFAULT_LABELS) as (keyof SectionLabels)[]) {
    const v = typeof r[k] === "string" ? (r[k] as string).replace(/\s+/g, " ").trim().slice(0, 40) : "";
    if (v) out[k] = v;
  }
  return out;
}

/** Stock per product (no variants) or per variant id */
export type Inventory = Record<string, number>;

/** A product as the shop sees it: with its stock attached */
export type ShopProduct = Product & { stock: Record<string, number> };

/** What the shop renders: only live products, visible categories, active banners */
export interface Storefront {
  categories: Category[];
  products: ShopProduct[];
  bestSellers: ShopProduct[];
  bestDeals: ShopProduct[];
  /** newest live products, filled in automatically */
  newArrivals: ShopProduct[];
  featured: { left: ShopProduct[]; spotlight?: ShopProduct; right: ShopProduct[] };
  banners: Record<BannerGroup, Banner[]>;
  settings: Settings;
  appearance: Appearance;
  labels: SectionLabels;
  offers: Pick<Coupon, "code" | "description">[];
  /** Shown testimonials only */
  testimonials: Testimonial[];
}

/* ------------------------------------------------------------------ */
/* Brand & fixed settings                                              */
/* ------------------------------------------------------------------ */

export const brand = {
  name: "EVERSELL",
  tagline: "Everyday Living, Elevated",
  supportEmail: "eversell@greensparrows.com",
  supportPhone: "+91 94951 26132",
  whatsapp: "+91 94951 26132",
};

export const deliveryLocations = [
  { city: "Kochi", pincode: "682001" },
  { city: "Bengaluru", pincode: "560001" },
  { city: "Mumbai", pincode: "400001" },
  { city: "New Delhi", pincode: "110001" },
  { city: "Chennai", pincode: "600001" },
];

export const DEFAULT_SETTINGS: Settings = {
  shippingFee: 49,
  shippingFeeKerala: 40,
  freeShippingAbove: 499,
  codEnabled: true,
  codFee: 0,
  codMaxOrder: 10000,
  razorpayEnabled: true,
  deliveryDaysMin: 3,
  deliveryDaysMax: 6,
  returnDays: 7,
  maxQtyPerItem: 10,
  orderEmails: true,
  welcomeEmails: true,
  signInAlerts: true,
  showOffersBox: true,
  showDeliveryBox: true,
  showEmptyCategories: false,
  sellerCommission: 2,
  sellerSignups: true,
  reviewsAutoPublish: true,
};

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

/** How many products each homepage section shows (matches the page layout) */
export const SECTION_LIMITS = { bestSellers: 10, bestDeals: 5, featuredLeft: 3, featuredRight: 3 } as const;

/** How many categories appear directly in the sub-nav; the rest go under "More ▼" */
export const SUBNAV_CATEGORY_COUNT = 5;

/** Pastel grounds the admin can pick for category tiles and banners */
export const TINTS = [
  { cls: "bg-aura-sand", name: "Sunshine", hex: "#ffd23f" },
  { cls: "bg-aura-sage", name: "Lavender", hex: "#c4a3f7" },
  { cls: "bg-aura-blush", name: "Pink", hex: "#f8b3cf" },
  { cls: "bg-aura-peach", name: "Tangerine", hex: "#fb9f5c" },
  { cls: "bg-aura-cream", name: "Mango", hex: "#ffd84d" },
  { cls: "bg-aura-mint", name: "Lime", hex: "#d4e65a" },
  { cls: "bg-aura-olive", name: "Pistachio", hex: "#c9de6b" },
  { cls: "bg-aura-apricot", name: "Apricot", hex: "#f9a45f" },
  { cls: "bg-aura-lavender", name: "Orchid", hex: "#e7a8ec" },
  { cls: "bg-aura-champagne", name: "Marigold", hex: "#ffcb3d" },
  { cls: "bg-white", name: "White", hex: "#ffffff" },
  { cls: "bg-[#ebe2fb]", name: "Lilac mist", hex: "#ebe2fb" },
] as const;

export const BANNER_GROUPS: { id: BannerGroup; label: string; slots: number; size: string; hint: string }[] = [
  { id: "hero", label: "Hero", slots: 2, size: "1000 × 800 px", hint: "Two large banners under the categories" },
  { id: "mini", label: "Mini", slots: 1, size: "600 × 600 px", hint: "Three small banners after Best Sellers" },
  { id: "mid", label: "Mid-page", slots: 1, size: "800 × 600 px", hint: "Two banners after Best Deals" },
  { id: "exclusive", label: "Exclusive", slots: 2, size: "800 × 600 px", hint: "Two banners at the bottom" },
];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export const discountPercent = (p: { price: number; mrp: number }) =>
  p.mrp > 0 ? Math.max(0, Math.round((1 - p.price / p.mrp) * 100)) : 0;

export const formatPrice = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export const formatReviews = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n);

export const categoryLabel = (categories: Category[], id: string) =>
  id === "all" ? "All" : categories.find((c) => c.id === id)?.label ?? id;

/* Categories & subcategories (one level: a subcategory has a parent) */
export const topCategories = <C extends Category>(cats: C[]) => cats.filter((c) => !c.parent);
export const subcategoriesOf = <C extends Category>(cats: C[], id: string) => cats.filter((c) => c.parent === id);
export const parentCategory = <C extends Category>(cats: C[], id: string) => {
  const c = cats.find((x) => x.id === id);
  return c?.parent ? cats.find((x) => x.id === c.parent) : undefined;
};
/** The main category a category belongs to (itself for a main category) */
export const rootCategoryId = (cats: Category[], id: string) => parentCategory(cats, id)?.id ?? id;
/** A category and all its subcategories */
export const categoryFamily = (cats: Category[], id: string) => new Set([id, ...subcategoriesOf(cats, id).map((c) => c.id)]);
/** "Skincare › Face Serums" */
export const categoryPath = (cats: Category[], id: string) => {
  const parent = parentCategory(cats, id);
  return parent ? `${parent.label} › ${categoryLabel(cats, id)}` : categoryLabel(cats, id);
};
/** Categories switched off in the admin, including subcategories of a hidden main category */
export const hiddenCategoryIds = (cats: Category[]) => {
  const off = new Set(cats.filter((c) => c.hidden).map((c) => c.id));
  for (const c of cats) if (c.parent && off.has(c.parent)) off.add(c.id);
  return off;
};

/** Main categories, each followed by its subcategories — the order used in lists and menus */
export function categoryTree<C extends Category>(cats: C[]): { cat: C; subs: C[] }[] {
  return topCategories(cats).map((cat) => ({ cat, subs: subcategoriesOf(cats, cat.id) }));
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "item";

export const productUrl = (p: { id: string }) => `/products/${encodeURIComponent(p.id)}`;

export const isColourOption = (o: ProductOption) => /colou?r|shade/i.test(o.name);

export const variantLabel = (p: Product, v?: Variant) =>
  v ? p.options.map((o, i) => `${o.name}: ${v.values[i]}`).join(", ") : "";

/** Stock key: the variant id, or the product id when there are no variants */
export const stockKey = (p: Product, v?: Variant) => (v ? v.id : p.id);

export const stockOf = (p: ShopProduct, v?: Variant) => p.stock[stockKey(p, v)] ?? 0;

export const hasVariants = (p: Product) => p.options.length > 0 && p.variants.length > 0;

export const totalStock = (p: ShopProduct) =>
  hasVariants(p) ? p.variants.reduce((s, v) => s + (p.stock[v.id] ?? 0), 0) : p.stock[p.id] ?? 0;

/** Price shown on cards: the cheapest in-stock variant (or cheapest overall) */
export function offerFor(p: ShopProduct): { price: number; mrp: number; from: boolean; variant?: Variant } {
  if (!hasVariants(p)) return { price: p.price, mrp: p.mrp, from: false };
  const pool = p.variants.filter((v) => (p.stock[v.id] ?? 0) > 0);
  const list = pool.length ? pool : p.variants;
  const best = list.reduce((a, b) => (b.price < a.price ? b : a));
  const from = new Set(p.variants.map((v) => v.price)).size > 1;
  return { price: best.price, mrp: best.mrp, from, variant: best };
}

export const findVariant = (p: Product, values: string[]) =>
  p.variants.find((v) => v.values.length === values.length && v.values.every((x, i) => x === values[i]));

export const variantId = (productId: string, values: string[]) => `${productId}--${slugify(values.join(" "))}`;

/** Builds every combination of the option values, keeping prices/stock of variants that already exist. */
export function buildVariants(p: Pick<Product, "id" | "price" | "mrp" | "options" | "variants">): Variant[] {
  const opts = p.options.filter((o) => o.values.length);
  if (!opts.length) return [];
  let combos: string[][] = [[]];
  for (const o of opts) combos = combos.flatMap((c) => o.values.map((v) => [...c, v.label]));
  return combos.map((values) => {
    const old = findVariant(p as Product, values);
    return old ?? { id: variantId(p.id, values), values, price: p.price, mrp: p.mrp, sku: "", image: "" };
  });
}

export function searchProducts<T extends Product>(products: T[], categories: Category[], query: string, limit = 6): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/);
  return products
    .map((p) => {
      const hay = `${p.title} ${categoryPath(categories, p.category)} ${p.options.flatMap((o) => o.values.map((v) => v.label)).join(" ")}`.toLowerCase();
      const score = terms.reduce((s, t) => (hay.includes(t) ? s + (p.title.toLowerCase().startsWith(t) ? 2 : 1) : s), 0);
      return { p, score, all: terms.every((t) => hay.includes(t)) };
    })
    .filter((r) => r.all)
    .sort((a, b) => b.score - a.score || b.p.reviews - a.p.reviews)
    .slice(0, limit)
    .map((r) => r.p);
}

/**
 * "About this item" bullets from the product's long text: one point per line
 * (leading -, •, * or numbers are removed). A single long paragraph is split into sentences.
 */
export function aboutItemPoints(text?: string): string[] {
  const t = (text ?? "").trim();
  if (!t) return [];
  let lines = t
    .split(/\r?\n+/)
    .map((l) => l.replace(/^\s*(?:[-•*·▪►✓✔]+|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
  if (lines.length === 1 && lines[0].length > 160) lines = lines[0].split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map((x) => x.trim()).filter(Boolean);
  return lines.slice(0, 30);
}

/* ---------------- automatic SKU numbers ---------------- */

export const SKU_PREFIX = "GSKL-";
const SKU_NUM = /^GSKL-(\d+)$/i;

/** Highest GSKL number already used by any product or variant */
export function lastSkuNumber(products: Pick<Product, "sku" | "variants">[]) {
  let max = 0;
  for (const p of products)
    for (const s of [p.sku, ...p.variants.map((v) => v.sku)]) {
      const m = (s ?? "").trim().match(SKU_NUM);
      if (m) max = Math.max(max, Number(m[1]));
    }
  return max;
}
/** The next free SKU: GSKL-1, GSKL-2, … */
export const nextSku = (products: Pick<Product, "sku" | "variants">[]) => `${SKU_PREFIX}${lastSkuNumber(products) + 1}`;

/* ---------------- delivery charges by pincode ---------------- */

export type ShipRegion = "kerala" | "other";
export const PINCODE_RE = /^[1-9]\d{5}$/;

/** Kerala pincodes run from 670001 to 695615 */
export function regionForPincode(pin?: string | null): ShipRegion | null {
  const p = (pin ?? "").replace(/\D/g, "");
  if (!PINCODE_RE.test(p)) return null;
  const n = Number(p);
  return n >= 670000 && n <= 695999 ? "kerala" : "other";
}
export const regionName = (r: ShipRegion | null) => (r === "kerala" ? "Kerala" : r === "other" ? "outside Kerala" : "");

/** The normal delivery charge for a region (outside-Kerala charge while the pincode is unknown) */
export const regionFee = (s: Settings, r: ShipRegion | null) => (r === "kerala" ? s.shippingFeeKerala : s.shippingFee);

/**
 * Delivery charge for a set of items:
 * - items marked "free delivery" never add anything;
 * - the normal charge (Kerala / outside Kerala) applies once, unless the order reaches the free-delivery amount;
 * - each product's own extra charge is added per unit.
 */
/** A product's own delivery charge for a region, or undefined when it uses the store's charge */
export function ownFee(p: Pick<Product, "shippingKerala" | "shippingOutside"> | undefined, region: ShipRegion | null) {
  return region === "kerala" ? p?.shippingKerala : p?.shippingOutside;
}

/** The delivery charge shown for one product (its own charge, or the store's) */
export function productFee(s: Settings, p: Pick<Product, "shippingKerala" | "shippingOutside"> | undefined, region: ShipRegion | null) {
  return ownFee(p, region) ?? regionFee(s, region);
}

/**
 * Delivery charge for an order. The bag ships as one parcel, so the highest charge
 * among its items is used:
 * - free-delivery products add nothing (a bag of only those pays 0);
 * - products with their own Kerala / outside-Kerala charge always pay it;
 * - other products pay the store's charge, which is waived above "Free delivery above".
 */
export function deliveryCharge(
  s: Settings,
  items: { product?: Pick<Product, "freeShipping" | "shippingKerala" | "shippingOutside">; qty: number }[],
  amount: number,
  region: ShipRegion | null
) {
  const paying = items.filter((i) => i.qty > 0 && !i.product?.freeShipping);
  if (!paying.length || amount <= 0) return 0;
  // "free delivery above" set to 0 means the store's charge is never added
  const storeFree = s.freeShippingAbove <= 0 || amount >= s.freeShippingAbove;
  let fee = 0;
  for (const i of paying) {
    const own = ownFee(i.product, region);
    fee = Math.max(fee, own ?? (storeFree ? 0 : regionFee(s, region)));
  }
  return fee;
}

export function deliveryWindow(s: Settings, from = new Date()) {
  const fmt = (d: number) => {
    const x = new Date(from);
    x.setDate(x.getDate() + d);
    return x.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  };
  return s.deliveryDaysMin === s.deliveryDaysMax ? fmt(s.deliveryDaysMin) : `${fmt(s.deliveryDaysMin)} – ${fmt(s.deliveryDaysMax)}`;
}

export function toStorefront(c: StoreContent, inventory: Inventory): Storefront {
  const byId = new Map(c.categories.map((x) => [x.id, x]));
  // a subcategory is shown only while its main category is shown too
  const shown = c.categories.filter((x) => !x.hidden && (!x.parent || byId.get(x.parent)?.hidden === false));
  const visibleCats = new Set(shown.map((x) => x.id));
  const products: ShopProduct[] = c.products
    .filter((p) => p.status === "live" && visibleCats.has(p.category))
    .map((p) => {
      const keys = hasVariants(p) ? p.variants.map((v) => v.id) : [p.id];
      // packing details are for the admin only, so they are left out of the shop data
      const shop: Product = { ...p };
      for (const f of PACK_FIELDS) delete shop[f];
      // the custom HTML block is sent only with its own product page
      delete shop.customHtml;
      return { ...shop, stock: Object.fromEntries(keys.map((k) => [k, Math.max(0, inventory[k] ?? 0)])) };
    });
  // empty categories stay off the shop until they have products, unless the admin chose to list empty main categories
  const used = new Set(products.map((p) => p.category));
  const categories = shown.filter(
    (x) => used.has(x.id) || shown.some((s) => s.parent === x.id && used.has(s.id)) || (c.settings.showEmptyCategories && !x.parent)
  );
  const productById = new Map(products.map((p) => [p.id, p]));
  const pick = (ids: string[]) => ids.map((id) => productById.get(id)).filter((p): p is ShopProduct => !!p);
  const banners = Object.fromEntries(
    (Object.keys(c.banners) as BannerGroup[]).map((g) => [g, c.banners[g].filter((b) => b.active !== false)])
  ) as Record<BannerGroup, Banner[]>;
  const today = new Date().toISOString().slice(0, 10);
  return {
    categories,
    products,
    bestSellers: pick(c.sections.bestSellers).slice(0, SECTION_LIMITS.bestSellers),
    bestDeals: pick(c.sections.bestDeals).slice(0, SECTION_LIMITS.bestDeals),
    // newest first; products without a date keep their list order (new products are added at the top)
    newArrivals: products
      .map((p, i) => ({ p, i }))
      .sort((a, b) => (b.p.createdAt ?? 0) - (a.p.createdAt ?? 0) || a.i - b.i)
      .slice(0, 10)
      .map((x) => x.p),
    featured: {
      left: pick(c.sections.featuredLeft).slice(0, SECTION_LIMITS.featuredLeft),
      spotlight: productById.get(c.sections.featuredSpotlight),
      right: pick(c.sections.featuredRight).slice(0, SECTION_LIMITS.featuredRight),
    },
    banners,
    settings: c.settings,
    appearance: c.appearance,
    labels: c.labels,
    offers: c.coupons
      .filter((x) => x.active && x.public && (!x.expiresOn || x.expiresOn >= today))
      .map(({ code, description }) => ({ code, description })),
    testimonials: c.testimonials.filter((t) => t.active && (t.text.trim() || t.images.length)),
  };
}

/* ------------------------------------------------------------------ */
/* Validation — used by the API before anything is saved               */
/* ------------------------------------------------------------------ */

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
export const num = (v: unknown, min = 0, max = 10_000_000) => {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};
/** An optional size / weight: empty stays undefined, otherwise up to 2 decimals */
const optDim = (v: unknown) => {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(Math.min(n, 100000) * 100) / 100 : undefined;
};
/** An optional ₹ charge: empty / missing stays "not set" (undefined), 0 is a real "free" */
const optFee = (v: unknown) => (v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? undefined : Math.round(num(v, 0, 100000)));
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const hexRe = /^#[0-9a-f]{6}$/i;

function normalizeProduct(p: any): Product {
  const id = str(p?.id, 60) || slugify(str(p?.title, 60));
  const options: ProductOption[] = (Array.isArray(p?.options) ? p.options : [])
    .slice(0, 3)
    .map((o: any) => ({
      name: str(o?.name, 30).trim() || "Option",
      values: (Array.isArray(o?.values) ? o.values : [])
        .map((v: any) => {
          const label = str(typeof v === "string" ? v : v?.label, 40).trim();
          const hex = hexRe.test(str(v?.hex, 7)) ? str(v?.hex, 7) : undefined;
          // colours saved with the old default grey get the colour their name suggests ("black" → black)
          return { label, hex: hex && hex.toLowerCase() === "#cccccc" ? guessHex(label) ?? hex : hex };
        })
        .filter((v: OptionValue, i: number, a: OptionValue[]) => v.label && a.findIndex((x) => x.label === v.label) === i)
        .slice(0, 20),
    }))
    .filter((o: ProductOption) => o.values.length);
  const base = { id, price: num(p?.price), mrp: num(p?.mrp), options, variants: [] as Variant[] };
  const given: Variant[] = (Array.isArray(p?.variants) ? p.variants : []).map((v: any) => ({
    id: str(v?.id, 140),
    values: ids(v?.values).map((x) => x.slice(0, 40)),
    price: num(v?.price),
    mrp: num(v?.mrp),
    sku: str(v?.sku, 60),
    image: str(v?.image, 1000),
  }));
  // keep only variants that match the current options, fill in missing combinations
  const variants = buildVariants({ ...base, variants: given }).map((v) => ({ ...v, id: variantId(id, v.values), mrp: Math.max(v.mrp, v.price) }));
  return {
    id,
    title: str(p?.title, 160).trim() || "Untitled product",
    category: str(p?.category, 60),
    price: num(p?.price),
    mrp: Math.max(num(p?.mrp), num(p?.price)),
    rating: Math.round(num(p?.rating, 0, 5) * 10) / 10,
    reviews: Math.round(num(p?.reviews)),
    image: str(p?.image, 1000),
    gallery: ids(p?.gallery).filter(Boolean).slice(0, 8),
    description: str(p?.description, 600),
    details: str(p?.details, 5000),
    highlights: ids(p?.highlights).map((h) => h.slice(0, 160)).filter((h) => h.trim()).slice(0, 10),
    options,
    variants,
    sku: str(p?.sku, 60),
    status: p?.status === "draft" ? "draft" : "live",
    createdAt: num(p?.createdAt) || undefined,
    links: Object.fromEntries(
      MARKETPLACES.map((m) => [m.id, cleanMarketLink(m.id, p?.links?.[m.id])]).filter(([, v]) => v)
    ) as MarketLinks,
    freeShipping: p?.freeShipping === true,
    shippingKerala: optFee(p?.shippingKerala),
    shippingOutside: optFee(p?.shippingOutside),
    codAvailable: p?.codAvailable !== false,
    returnsAvailable: p?.returnsAvailable !== false,
    hsn: cleanHsn(p?.hsn) || undefined,
    gstRate: optRate(p?.gstRate),
    packWeight: optDim(p?.packWeight),
    packLength: optDim(p?.packLength),
    packWidth: optDim(p?.packWidth),
    packHeight: optDim(p?.packHeight),
    customHtml: str(p?.customHtml, 40000).trim() || undefined,
  };
}

export function normalizeContent(raw: unknown): StoreContent {
  const r = (raw ?? {}) as Record<string, any>;
  const categories: Category[] = (Array.isArray(r.categories) ? r.categories : [])
    .map((c: any) => ({
      id: slugify(str(c?.id, 60) || str(c?.label, 60)),
      label: str(c?.label, 60) || "Untitled",
      image: str(c?.image, 1000),
      tint: str(c?.tint, 40) || "bg-aura-sand",
      hidden: !!c?.hidden,
      parent: str(c?.parent, 60).trim() ? slugify(str(c?.parent, 60)) : undefined,
    }))
    .filter((c: Category, i: number, a: Category[]) => a.findIndex((x) => x.id === c.id) === i);
  // only one level: a parent must exist and be a main category itself
  const mains = new Set(categories.filter((c) => !c.parent).map((c) => c.id));
  for (const c of categories) if (!c.parent || c.parent === c.id || !mains.has(c.parent)) delete c.parent;

  const products: Product[] = (Array.isArray(r.products) ? r.products : [])
    .map(normalizeProduct)
    .filter((p: Product, i: number, a: Product[]) => a.findIndex((x) => x.id === p.id) === i);

  const s = (r.sections ?? {}) as Record<string, unknown>;
  const known = new Set(products.map((p) => p.id));
  const keep = (v: unknown) => [...new Set(ids(v))].filter((id) => known.has(id));
  const sections: Sections = {
    bestSellers: keep(s.bestSellers),
    bestDeals: keep(s.bestDeals),
    featuredLeft: keep(s.featuredLeft),
    featuredSpotlight: known.has(str(s.featuredSpotlight)) ? str(s.featuredSpotlight) : "",
    featuredRight: keep(s.featuredRight),
  };

  const b = (r.banners ?? {}) as Record<string, unknown>;
  const banner = (x: any): Banner => ({
    id: str(x?.id, 60) || `b-${Math.random().toString(36).slice(2, 8)}`,
    title: str(x?.title, 160),
    subtitle: str(x?.subtitle, 240),
    cta: str(x?.cta, 40) || "Shop Now",
    href: str(x?.href, 300) || "/products",
    bg: str(x?.bg, 40) || "bg-aura-sand",
    images: ids(x?.images).slice(0, 2),
    category: str(x?.category, 60),
    active: x?.active !== false,
    ...(typeof x?.badge === "string" ? { badge: str(x.badge, 40) } : {}),
    ...(/^(\/|https:\/\/)/.test(str(x?.bgImage, 300)) ? { bgImage: str(x.bgImage, 300).replace(/["()\\\s]/g, "") } : {}),
    ...(typeof x?.imgPadding === "number" ? { imgPadding: Math.round(num(x.imgPadding, 0, BANNER_PAD_MAX)) } : {}),
    ...(typeof x?.imgMargin === "number" ? { imgMargin: Math.round(num(x.imgMargin, 0, BANNER_MARGIN_MAX)) } : {}),
    ...(x?.imgFrame === false ? { imgFrame: false } : {}),
    ...(typeof x?.frameWidth === "number" ? { frameWidth: Math.round(num(x.frameWidth, 0, BANNER_FRAME_MAX)) } : {}),
    ...(x?.imgShadow === false ? { imgShadow: false } : {}),
    ...Object.fromEntries((["frameColor", "imgBg", "badgeBg", "badgeText"] as const).filter((k) => HEX_COLOUR.test(str(x?.[k], 7))).map((k) => [k, str(x[k], 7)])),
  });
  const group = (g: BannerGroup) => (Array.isArray(b[g]) ? (b[g] as unknown[]).map(banner) : []);

  const coupons: Coupon[] = (Array.isArray(r.coupons) ? r.coupons : [])
    .map((c: any) => ({
      code: str(c?.code, 24).toUpperCase().replace(/[^A-Z0-9]/g, ""),
      description: str(c?.description, 160),
      type: (c?.type === "flat" ? "flat" : "percent") as Coupon["type"],
      value: num(c?.value, 0, c?.type === "flat" ? 1_000_000 : 90),
      minOrder: num(c?.minOrder),
      maxDiscount: num(c?.maxDiscount),
      active: c?.active !== false,
      public: !!c?.public,
      expiresOn: /^\d{4}-\d{2}-\d{2}$/.test(str(c?.expiresOn, 10)) ? str(c?.expiresOn, 10) : "",
      usageLimit: Math.round(num(c?.usageLimit)),
    }))
    .filter((c: Coupon, i: number, a: Coupon[]) => c.code && a.findIndex((x) => x.code === c.code) === i);

  const st = { ...DEFAULT_SETTINGS, ...(r.settings ?? {}) } as Record<string, unknown>;
  const settings: Settings = {
    shippingFee: num(st.shippingFee, 0, 10000),
    // stores saved before the Kerala charge existed start with the same charge everywhere
    shippingFeeKerala: (r.settings as Record<string, unknown> | undefined)?.shippingFeeKerala === undefined ? num(st.shippingFee, 0, 10000) : num(st.shippingFeeKerala, 0, 10000),
    freeShippingAbove: num(st.freeShippingAbove, 0, 1_000_000),
    codEnabled: st.codEnabled !== false,
    codFee: num(st.codFee, 0, 10000),
    codMaxOrder: num(st.codMaxOrder, 0, 10_000_000),
    razorpayEnabled: st.razorpayEnabled !== false,
    deliveryDaysMin: Math.round(num(st.deliveryDaysMin, 0, 60)),
    deliveryDaysMax: Math.round(Math.max(num(st.deliveryDaysMax, 0, 60), num(st.deliveryDaysMin, 0, 60))),
    returnDays: Math.round(num(st.returnDays, 0, 90)),
    maxQtyPerItem: Math.round(num(st.maxQtyPerItem, 1, 99)) || 10,
    orderEmails: st.orderEmails !== false,
    welcomeEmails: st.welcomeEmails !== false,
    signInAlerts: st.signInAlerts !== false,
    showOffersBox: st.showOffersBox !== false,
    showDeliveryBox: st.showDeliveryBox !== false,
    showEmptyCategories: st.showEmptyCategories === true,
    sellerCommission: st.sellerCommission === undefined ? 2 : Math.round(num(st.sellerCommission, 0, 90) * 10) / 10,
    sellerSignups: st.sellerSignups !== false,
    reviewsAutoPublish: st.reviewsAutoPublish !== false,
  };

  return {
    categories,
    products,
    sections,
    banners: { hero: group("hero"), mini: group("mini"), mid: group("mid"), exclusive: group("exclusive") },
    coupons,
    settings,
    appearance: normalizeAppearance(r.appearance),
    pages: normalizePages(r.pages),
    labels: normalizeLabels(r.labels),
    seller: normalizeSeller(r.seller),
    testimonials: normalizeTestimonials(r.testimonials, new Set(products.map((p) => p.id))),
    sellerBanner: normalizeSellerBanner(r.sellerBanner),
    sellGuide: normalizeSellGuide(r.sellGuide),
    sellBanner: normalizeSellBanner(r.sellBanner),
    sellerNotice: normalizeSellerNotice(r.sellerNotice),
  };
}

function normalizeTestimonials(raw: unknown, productIds: Set<string>): Testimonial[] {
  return (Array.isArray(raw) ? raw : [])
    .slice(0, 100)
    .map((t: any) => ({
      id: str(t?.id, 60) || `t-${Math.random().toString(36).slice(2, 8)}`,
      name: str(t?.name, 60),
      photo: str(t?.photo, 1000),
      place: str(t?.place, 60),
      text: str(t?.text, 1200),
      rating: Math.round(num(t?.rating, 0, 5)),
      images: ids(t?.images).filter(Boolean).slice(0, 4),
      // a deleted product's testimonial goes back to showing everywhere
      product: productIds.has(str(t?.product, 60)) ? str(t?.product, 60) : "",
      active: t?.active !== false,
    }))
    .filter((t: Testimonial, i: number, a: Testimonial[]) => a.findIndex((x) => x.id === t.id) === i);
}

export function normalizeInventory(raw: unknown): Inventory {
  const out: Inventory = {};
  if (raw && typeof raw === "object")
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (k.length <= 140) out[k] = Math.round(num(v, 0, 1_000_000));
  return out;
}

/** The small tag on a hero banner: the admin's text, or the default for its position */
export const heroBadge = (b: Banner, i: number) => (b.badge !== undefined ? b.badge : i === 0 ? "New season edit" : `Only at ${brand.name}`);

/** The small tag for any banner group (only hero banners have a default) */
export const bannerBadge = (b: Banner, i: number, group: BannerGroup) => (group === "hero" ? heroBadge(b, i) : b.badge ?? "");

export const BANNER_PAD_MAX = 40;
export const BANNER_FRAME_MAX = 12;
const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
export const BANNER_MARGIN_MAX = 60;

/** Inline styles for a banner's background picture */
export const bannerBgStyle = (b: Banner): { backgroundImage?: string; backgroundSize?: string; backgroundPosition?: string } =>
  b.bgImage ? { backgroundImage: `url("${b.bgImage}")`, backgroundSize: "cover", backgroundPosition: "center" } : {};

/** Inline styles for the box that holds a banner's pictures (space from the banner's edges) */
export const bannerImgBoxStyle = (b: Banner): { padding?: string } => (b.imgMargin !== undefined ? { padding: `${b.imgMargin}px` } : {});

/** Inline styles for one banner picture: space inside it, its border and its shadow */
export const bannerImgStyle = (b: Banner): { padding?: string; background?: string; boxShadow: string } => {
  const off = b.imgFrame === false;
  const w = off ? 0 : b.frameWidth ?? 4;
  const shadow = off || b.imgShadow === false ? "" : "0 18px 30px -12px rgba(0,0,0,.28)";
  const ring = w ? `0 0 0 ${w}px ${b.frameColor ?? "rgba(255,255,255,.7)"}` : "";
  return {
    ...(b.imgPadding ? { padding: `${b.imgPadding}px`, background: b.imgBg ?? "rgba(255,255,255,.75)" } : {}),
    boxShadow: [ring, shadow].filter(Boolean).join(", ") || "none",
  };
};

/** Inline colours for the small tag (empty = the default look) */
export const bannerBadgeStyle = (b: Banner): { background?: string; color?: string } => ({
  ...(b.badgeBg ? { background: b.badgeBg } : {}),
  ...(b.badgeText ? { color: b.badgeText } : {}),
});


/** The product cleaner, for seller products (data/sellers.ts) */
export const normalizeProductInput = (p: unknown): Product => normalizeProduct(p);

function normalizeSellerBanner(raw: unknown): SellerBanner {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SELLER_BANNER };
  const b = raw as Record<string, unknown>;
  const t = (v: unknown, max: number, d: string) => (typeof v === "string" ? v.trim().slice(0, max) : d);
  return {
    active: b.active !== false,
    image: t(b.image, 300, DEFAULT_SELLER_BANNER.image),
    title: t(b.title, 80, DEFAULT_SELLER_BANNER.title),
    text: t(b.text, 240, DEFAULT_SELLER_BANNER.text),
    cta: t(b.cta, 30, DEFAULT_SELLER_BANNER.cta),
  };
}

function normalizeSellGuide(raw: unknown): SellGuide {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SELL_GUIDE };
  const b = raw as Record<string, unknown>;
  const t = (v: unknown, max: number, d: string) => (typeof v === "string" ? v.trim().slice(0, max) : d);
  return {
    active: b.active !== false,
    image: t(b.image, 300, DEFAULT_SELL_GUIDE.image),
    mobileImage: t(b.mobileImage, 300, DEFAULT_SELL_GUIDE.mobileImage),
    alt: t(b.alt, 300, DEFAULT_SELL_GUIDE.alt),
  };
}

function normalizeSellBanner(raw: unknown): SellBanner {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SELL_BANNER };
  const b = raw as Record<string, unknown>;
  const t = (v: unknown, max: number, d: string) => (typeof v === "string" ? v.trim().slice(0, max) : d);
  let link = t(b.link, 300, DEFAULT_SELL_BANNER.link);
  // only in-page anchors, site pages and http(s) links; never javascript: and the like
  if (link && !/^(#[\w-]+|\/(?!\/)\S*|https?:\/\/\S+)$/i.test(link)) link = "";
  return {
    active: b.active !== false,
    image: t(b.image, 300, DEFAULT_SELL_BANNER.image),
    mobileImage: t(b.mobileImage, 300, DEFAULT_SELL_BANNER.mobileImage),
    link,
    alt: t(b.alt, 300, DEFAULT_SELL_BANNER.alt),
  };
}

const OLD_SELLER_NOTICE =
  "All prices must include GST. Shoppers pay exactly the price you enter, and no GST is added at checkout. Please check your products and update any price that doesn't include GST.";

function normalizeSellerNotice(raw: unknown): SellerNotice {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SELLER_NOTICE };
  const b = raw as Record<string, unknown>;
  let text = typeof b.text === "string" ? b.text.trim().slice(0, 400) : DEFAULT_SELLER_NOTICE.text;
  // the first version of this notice said no commission is added; move it to the current wording
  if (text === OLD_SELLER_NOTICE) text = DEFAULT_SELLER_NOTICE.text;
  return { active: b.active !== false, text };
}
