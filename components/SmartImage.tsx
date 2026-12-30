"use client";

import { useState, type CSSProperties } from "react";
import {
  Bath,
  Droplets,
  Flame,
  Frame,
  Layers,
  Lamp,
  LayoutGrid,
  Luggage,
  Package,
  Shirt,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import type { CategoryId } from "@/data/products";

const fallbackStyle: Record<string, { icon: LucideIcon; tone: string }> = {
  skincare: { icon: Droplets, tone: "from-[#FBE1CC] to-[#F6C9A8] text-[#B95F24]" },
  "home-decor": { icon: Lamp, tone: "from-[#DDE8DC] to-[#BFD4C2] text-[#184E44]" },
  bags: { icon: ShoppingBag, tone: "from-[#F3E6CF] to-[#E6CFA6] text-[#8A5A2B]" },
  apparel: { icon: Shirt, tone: "from-[#F7DEDA] to-[#EFC2BB] text-[#A24B45]" },
  mats: { icon: Layers, tone: "from-[#FAF1DE] to-[#EEDDB8] text-[#7A6232]" },
  essentials: { icon: Package, tone: "from-[#DCEFE6] to-[#B9DDCB] text-[#184E44]" },
  candles: { icon: Flame, tone: "from-[#F8D9C0] to-[#F0BB93] text-[#B95F24]" },
  travel: { icon: Luggage, tone: "from-[#E3E6CC] to-[#C9CFA4] text-[#535A26]" },
  "bath-body": { icon: Bath, tone: "from-[#ECE3F1] to-[#D6C6E2] text-[#634A78]" },
  "wall-art": { icon: Frame, tone: "from-[#F5E9D3] to-[#E7D2AC] text-[#7A5A2A]" },
  more: { icon: LayoutGrid, tone: "from-white to-[#F1F1EE] text-[#184E44]" },
};

interface SmartImageProps {
  src?: string;
  alt: string;
  category: CategoryId;
  className?: string;
  /** Size of the fallback icon */
  iconClassName?: string;
  eager?: boolean;
  /** "cover" fills the box and may crop; "contain" shows the whole picture */
  fit?: "cover" | "contain";
  style?: CSSProperties;
}

/**
 * <img> with a graceful, on-brand fallback: if the photo is missing or fails
 * to load, a pastel gradient tile with a category icon is shown instead.
 * Swap to `next/image` if you move photos to your own CDN / add domains.
 */
export default function SmartImage({ src, alt, category, className = "", iconClassName = "h-1/3 w-1/3", eager, fit = "cover", style }: SmartImageProps) {
  const [failed, setFailed] = useState(!src);
  const [lastSrc, setLastSrc] = useState(src);
  if (src !== lastSrc) {
    // a new image was chosen (e.g. in the admin) — try loading it again
    setLastSrc(src);
    setFailed(!src);
  }
  const fb = fallbackStyle[category] ?? fallbackStyle.more;

  if (failed) {
    const Icon = fb.icon;
    return (
      <div
        role="img"
        aria-label={alt}
        className={`grid place-items-center bg-gradient-to-br ${fb.tone} ${className}`}
        style={style}
      >
        <Icon className={`${iconClassName} opacity-80`} strokeWidth={1.4} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      style={style}
      className={`${fit === "contain" ? "object-contain" : "object-cover"} ${className}`}
    />
  );
}
