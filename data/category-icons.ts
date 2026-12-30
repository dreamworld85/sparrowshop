/**
 * EVERSELL's own minimal category icons (public/category-icons/*.svg).
 * Applied from Admin → Categories → "Apply icon set": matching main categories
 * get the icon, missing ones can be created. Nothing is deleted or renamed.
 */

import { slugify, type Category } from "./products";

export interface IconPreset {
  id: string;
  label: string;
  icon: string;
  /** Existing main category names that should use this icon */
  match: RegExp;
}

export const CATEGORY_ICONS: IconPreset[] = [
  { id: "kitchen-dining", label: "Kitchen & Dining", icon: "/category-icons/kitchen-dining.svg", match: /kitchen|dining|cook|utensil|cutlery/i },
  { id: "home-decor", label: "Home Decor", icon: "/category-icons/home-decor.svg", match: /decor|planter|candle|lamp/i },
  { id: "home-organization", label: "Home Organization", icon: "/category-icons/home-organization.svg", match: /^(?!.*travel).*(organi[sz]|storage|rack|holder)/i },
  { id: "travel", label: "Travel", icon: "/category-icons/travel.svg", match: /travel|luggage|suitcase/i },
  { id: "kids-toys", label: "Kids & Toys", icon: "/category-icons/kids-toys.svg", match: /\bkids?\b|toys?|games?|baby/i },
  { id: "books-stationery", label: "Books & Stationery", icon: "/category-icons/books-stationery.svg", match: /book|stationery|copybook|notebook/i },
  { id: "gifts", label: "Gifts", icon: "/category-icons/gifts.svg", match: /gift|hamper/i },
  { id: "home-living", label: "Home & Living", icon: "/category-icons/home-living.svg", match: /home ?(and|&) ?living|daily essential|household/i },
  { id: "skincare", label: "Skincare", icon: "/category-icons/skincare.svg", match: /skin|face|serum|beauty|cosmetic|moisturi/i },
  { id: "bags", label: "Bags", icon: "/category-icons/bags.svg", match: /\bbags?\b|tote|handbag|wallet|purse/i },
  { id: "apparel", label: "Fashion", icon: "/category-icons/apparel.svg", match: /dress|apparel|clothing|fashion|wear\b/i },
  { id: "floor-mats-rugs", label: "Rugs & Mats", icon: "/category-icons/floor-mats-rugs.svg", match: /\brugs?\b|\bmats?\b|carpet|doormat/i },
  { id: "bath-body", label: "Bath & Body", icon: "/category-icons/bath-body.svg", match: /bath|body|soap|shower/i },
  { id: "wall-art-vases", label: "Wall Art", icon: "/category-icons/wall-art-vases.svg", match: /wall art|vase|frame|painting|poster/i },
  { id: "bedding-linen", label: "Bedding & Linen", icon: "/category-icons/bedding-linen.svg", match: /bed|linen|pillow|cushion|blanket/i },
  { id: "jewellery", label: "Jewellery", icon: "/category-icons/jewellery.svg", match: /jewel|earring|necklace|bracelet|\bring\b|accessor/i },
];

export const isIconSetImage = (src: string) => src.startsWith("/category-icons/");

export interface IconPlanItem {
  preset: IconPreset;
  /** Existing main categories that get the icon */
  matches: Category[];
  /** Matches skipped because they already have their own photo */
  keptPhoto: Category[];
}

/** Which existing main categories each icon goes to (each category gets at most one icon, first match wins) */
export function planIcons(categories: Category[], replacePhotos: boolean): IconPlanItem[] {
  const tops = categories.filter((c) => !c.parent);
  const taken = new Set<string>();
  return CATEGORY_ICONS.map((preset) => {
    const hits = tops.filter((c) => !taken.has(c.id) && (c.id === preset.id || preset.match.test(c.label)));
    hits.forEach((c) => taken.add(c.id));
    const keep = (c: Category) => !replacePhotos && !!c.image && !isIconSetImage(c.image);
    return { preset, matches: hits.filter((c) => !keep(c)), keptPhoto: hits.filter(keep) };
  });
}

/** Applies the plan in place: icons on matches, and new categories for the ticked missing ones */
export function applyIcons(categories: Category[], plan: IconPlanItem[], create: Set<string>, tint: string): Category[] {
  const next = categories.map((c) => ({ ...c }));
  for (const item of plan) {
    for (const m of item.matches) {
      const c = next.find((x) => x.id === m.id);
      if (c) Object.assign(c, { image: item.preset.icon, tint });
    }
    if (!item.matches.length && !item.keptPhoto.length && create.has(item.preset.id)) {
      let id = slugify(item.preset.label) || item.preset.id;
      for (let n = 2; next.some((c) => c.id === id); n++) id = `${slugify(item.preset.label)}-${n}`;
      next.push({ id, label: item.preset.label, image: item.preset.icon, tint, hidden: false });
    }
  }
  return next;
}
