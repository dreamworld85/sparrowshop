import { ArrowRight } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import SectionHeader from "@/components/SectionHeader";
import { bannerBadgeStyle, bannerBgStyle, bannerImgBoxStyle, bannerImgStyle, type Banner } from "@/data/products";

type Variant = "mini" | "wide" | "exclusive";

const gridCols: Record<Variant, string> = {
  mini: "sm:grid-cols-2 lg:grid-cols-3",
  wide: "md:grid-cols-2",
  exclusive: "md:grid-cols-2",
};

/**
 * One component for every promotional banner strip on the page:
 *  - "mini"      → 3-column compact banners
 *  - "wide"      → 2-column mid-page banners
 *  - "exclusive" → 2-column banners with a section header and image pair
 */
export default function PromoBanners({ banners, variant, title }: { banners: Banner[]; variant: Variant; title?: string }) {
  if (!banners.length) return null;
  return (
    <section aria-label={title ?? "Offers"}>
      {title && <SectionHeader title={title} />}
      <div className={`grid gap-4 lg:gap-5 ${gridCols[variant]}`}>
        {banners.map((b) => (
          <BannerCard key={b.id} banner={b} variant={variant} />
        ))}
      </div>
    </section>
  );
}

function BannerCard({ banner: b, variant }: { banner: Banner; variant: Variant }) {
  const mini = variant === "mini";
  return (
    <a
      href={b.href}
      className={`group relative flex items-center overflow-hidden rounded-xl ${b.bg} ${
        mini ? "min-h-[150px] p-5" : "min-h-[200px] p-6 sm:p-8"
      } transition hover:shadow-xl hover:shadow-black/5`}
      style={bannerBgStyle(b)}
    >
      {!b.bgImage && <span className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/40" />}

      <div className={`relative z-10 ${mini ? "max-w-[56%]" : "max-w-[55%]"}`}>
        {b.badge?.trim() && (
          <span className="mb-2 inline-block rounded-full bg-white/70 px-3 py-1 text-[11px] font-semibold text-aura-emerald" style={bannerBadgeStyle(b)}>
            {b.badge}
          </span>
        )}
        <h3
          className={`font-display font-bold leading-[1.15] text-aura-ink [text-wrap:balance] ${
            mini ? "text-lg sm:text-xl" : "text-xl sm:text-[26px]"
          }`}
        >
          {b.title}
        </h3>
        {b.subtitle && !mini && <p className="mt-2 text-sm text-aura-ink/70">{b.subtitle}</p>}
        <span
          className={`mt-4 inline-flex items-center gap-1.5 rounded-full text-sm font-semibold transition ${
            mini
              ? "bg-white px-4 py-2 text-aura-ink shadow-sm group-hover:bg-aura-ink group-hover:text-white"
              : "bg-white px-5 py-2.5 text-aura-ink shadow-md group-hover:bg-aura-ink group-hover:text-white"
          }`}
        >
          {b.cta} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>

      <div className={`absolute inset-y-0 right-0 flex items-center justify-end gap-2 ${mini ? "w-[44%] p-3" : "w-[44%] p-5"}`} style={bannerImgBoxStyle(b)}>
        {variant === "exclusive" && b.images[1] && (
          <SmartImage
            src={b.images[1]}
            alt=""
            category={b.category}
            className={`hidden h-[55%] w-[44%] self-end rounded-lg sm:block`}
            style={bannerImgStyle(b)}
          />
        )}
        <SmartImage
          src={b.images[0]}
          alt=""
          category={b.category}
          style={bannerImgStyle(b)}
          className={`rounded-lg transition duration-500 group-hover:scale-[1.03] ${
            mini ? "h-[82%] w-full" : variant === "exclusive" ? "h-[80%] w-full sm:w-[56%]" : "h-[82%] w-full"
          }`}
        />
      </div>
    </a>
  );
}
