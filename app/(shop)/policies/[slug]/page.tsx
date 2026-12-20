import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { readContent } from "@/lib/content";
import { brand } from "@/data/products";
import { PAGE_LIST, fillPlaceholders, parseBlocks, type PageId } from "@/data/pages";

type Params = { params: Promise<{ slug: string }> };
const isPage = (s: string): s is PageId => PAGE_LIST.some((p) => p.id === s);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  if (!isPage(slug)) return {};
  const { pages } = await readContent();
  return { title: pages[slug].title };
}

/** **bold** inside a line */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-semibold text-aura-ink">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        )
      )}
    </>
  );
}

export default async function PolicyPage({ params }: Params) {
  const { slug } = await params;
  if (!isPage(slug)) notFound();
  const { pages, settings, appearance } = await readContent();
  const page = pages[slug];
  const values = {
    store: appearance.logoText,
    email: brand.supportEmail,
    phone: brand.supportPhone,
    returnDays: settings.returnDays,
    deliveryDays: `${settings.deliveryDaysMin}–${settings.deliveryDaysMax}`,
    freeShippingAbove: settings.freeShippingAbove,
    shippingFee: settings.shippingFee,
    shippingFeeKerala: settings.shippingFeeKerala,
  };
  const blocks = parseBlocks(fillPlaceholders(page.body, values));

  return (
    <main className="mx-auto max-w-[1320px] px-3 pb-24 pt-4 sm:px-4 lg:px-6 lg:pb-12">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-xs text-aura-muted">
        <Link href="/" className="hover:text-aura-emerald">
          Home
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-aura-ink">{page.title}</span>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-[160px] lg:self-start">
          <ul className="flex gap-2 overflow-x-auto no-scrollbar lg:flex-col lg:gap-1 lg:rounded-xl lg:border lg:border-aura-line lg:bg-white lg:p-2">
            {PAGE_LIST.map((p) => (
              <li key={p.id} className="shrink-0">
                <Link
                  href={`/policies/${p.id}`}
                  aria-current={p.id === slug ? "page" : undefined}
                  className={`block rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    p.id === slug ? "bg-aura-emerald text-white" : "bg-white text-aura-ink hover:bg-aura-canvas lg:bg-transparent"
                  }`}
                >
                  {pages[p.id].title}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
        <article className="rounded-xl border border-aura-line bg-white p-5 sm:p-8 lg:p-10">
          <h1 className="text-2xl font-bold text-aura-ink sm:text-3xl">{page.title}</h1>
          {page.updatedAt > 0 && (
            <p className="mt-1 text-sm text-aura-muted">
              Last updated {new Date(page.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          )}
          <div className="mt-6 max-w-3xl space-y-4 text-[15px] leading-7 text-aura-ink/85">
            {blocks.map((b, i) =>
              b.type === "h" ? (
                <h2 key={i} className="pt-3 text-lg font-bold text-aura-ink">
                  {b.text}
                </h2>
              ) : b.type === "ul" ? (
                <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-aura-emerald">
                  {b.items.map((it, j) => (
                    <li key={j}>
                      <Rich text={it} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p key={i}>
                  <Rich text={b.text} />
                </p>
              )
            )}
          </div>
        </article>
      </div>
    </main>
  );
}
