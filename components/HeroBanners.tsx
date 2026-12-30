import { ArrowRight } from "lucide-react";
import SmartImage from "@/components/SmartImage";
import { bannerBgStyle, bannerImgBoxStyle, bannerImgStyle, bannerBadgeStyle, heroBadge, type Banner } from "@/data/products";

export default function HeroBanners({ banners: heroBanners }: { banners: Banner[] }) {
  if (!heroBanners.length) return null;
  return (
    <section aria-label="Featured collections" className="grid gap-4 md:grid-cols-2 lg:gap-5">
      {heroBanners.map((b, i) => (
        <article
          key={b.id}
          className={`group relative flex min-h-[240px] items-center overflow-hidden rounded-xl ${b.bg} p-6 sm:min-h-[280px] sm:p-8`}
          style={bannerBgStyle(b)}
        >
          {/* soft decorative circles, only on plain colour backgrounds */}
          {!b.bgImage && (
            <>
              <span className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/35" />
              <span className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/25" />
            </>
          )}

          <div className="relative z-10 max-w-[58%] sm:max-w-[52%]">
            {heroBadge(b, i).trim() && (
              <span className="mb-3 inline-block rounded-full bg-white/70 px-3 py-1 text-[11px] font-semibold text-aura-emerald" style={bannerBadgeStyle(b)}>
                {heroBadge(b, i)}
              </span>
            )}
            <h2 className="font-display text-2xl font-bold leading-[1.1] text-aura-ink [text-wrap:balance] sm:text-[32px]">
              {b.title}
            </h2>
            <p className="mt-2 text-sm text-aura-ink/70 sm:text-[15px]">{b.subtitle}</p>
            <a
              href={b.href}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-aura-emerald px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-aura-emerald/20 transition hover:bg-aura-deep"
            >
              {b.cta} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </a>
          </div>

          <div className="absolute bottom-0 right-0 top-0 flex w-[46%] items-end justify-end gap-2 p-4 sm:w-[48%] sm:p-6" style={bannerImgBoxStyle(b)}>
            <SmartImage
              src={b.images[1]}
              alt=""
              category={b.category}
              className={`mb-6 hidden h-[58%] w-[42%] rounded-lg sm:block`}
              style={bannerImgStyle(b)}
            />
            <SmartImage
              src={b.images[0]}
              alt={b.title}
              category={b.category}
              eager
              className={`h-[78%] w-full rounded-lg transition duration-500 group-hover:-translate-y-1 sm:w-[54%]`}
              style={bannerImgStyle(b)}
            />
          </div>
        </article>
      ))}
    </section>
  );
}
