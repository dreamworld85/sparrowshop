import type { Metadata } from "next";
import LabelDoc, { parcelOf } from "@/components/print/LabelDoc";
import PrintBar from "@/components/print/PrintBar";
import { BAR_CSS, LABEL_CSS } from "@/components/print/styles";
import { readContent, readOrders } from "@/lib/content";
import { adminViewer, idList } from "../access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shipping labels", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ ids?: string; print?: string; size?: string }> };

/** 4×6 inch shipping labels for the admin: /print/label?ids=A,B,C (add &size=a4 for one label per A4 sheet) */
export default async function LabelPage({ searchParams }: Props) {
  const { ids: raw, print, size } = await searchParams;
  if (!(await adminViewer()))
    return (
      <>
        <style dangerouslySetInnerHTML={{ __html: BAR_CSS }} />
        <div className="print-note">Please sign in to the admin to print shipping labels.</div>
      </>
    );
  const ids = idList(raw);
  const [content, all] = await Promise.all([readContent(), readOrders()]);
  const orders = ids.map((id) => all.find((o) => o.id === id)).filter((o) => !!o);
  const packs = new Map(content.products.map((p) => [p.id, p]));
  const a4 = size === "a4";
  const here = `/print/label?ids=${encodeURIComponent(ids.join(","))}`;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: (a4 ? LABEL_CSS.replace("@page { size: 4in 6in; margin: 0; }", "@page { size: A4; margin: 12mm; }") : LABEL_CSS) + BAR_CSS }} />
      <PrintBar
        title={`${orders.length} label${orders.length === 1 ? "" : "s"} · ${a4 ? "A4 paper" : "4×6 in thermal"}`}
        autoPrint={print === "1" && orders.length > 0}
        links={[a4 ? { label: "Switch to 4×6 thermal", href: here } : { label: "Switch to A4 paper", href: `${here}&size=a4` }]}
      />
      {!orders.length && <div className="print-note">No orders selected.</div>}
      <main className={`print-wrap ${a4 ? "a4" : ""}`}>
        {orders.map((o) => (
          <LabelDoc key={o.id} order={o} seller={content.seller} storeName={content.appearance.logoText} parcel={parcelOf(o, packs)} />
        ))}
      </main>
    </>
  );
}
