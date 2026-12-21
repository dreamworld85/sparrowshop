import type { Metadata } from "next";
import InvoiceDoc from "@/components/print/InvoiceDoc";
import PrintBar from "@/components/print/PrintBar";
import { BAR_CSS, INVOICE_CSS } from "@/components/print/styles";
import { readContent, readOrders } from "@/lib/content";
import { ensureInvoice, ensureInvoices } from "@/lib/invoice";
import { sessionCustomerId } from "@/lib/customer-auth";
import { ORDER_STATUS_LABEL, type Order } from "@/data/orders";
import { adminViewer, idList } from "../access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "GST invoice", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ ids?: string; key?: string; print?: string }> };

/**
 * GST tax invoice, ready to print or save as PDF.
 * Admin: /print/invoice?ids=A,B,C (bulk). Customer: /print/invoice?ids=A&key=<order link key>.
 */
export default async function InvoicePage({ searchParams }: Props) {
  const { ids: raw, key, print } = await searchParams;
  const ids = idList(raw);
  const admin = await adminViewer();

  let orders: Order[] = [];
  if (admin) orders = await ensureInvoices(ids);
  else if (ids.length === 1) {
    const found = (await readOrders()).find((o) => o.id === ids[0]);
    const me = await sessionCustomerId();
    if (found && ((key && key === found.accessKey) || (me && found.customerId === me))) {
      const o = await ensureInvoice(found.id);
      if (o) orders = [o];
    }
  }

  const content = await readContent();
  const ready = orders.filter((o) => o.invoice);
  const waiting = orders.filter((o) => !o.invoice);
  const logo = content.appearance.headerLogo;
  const storeName = content.appearance.logoText;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: INVOICE_CSS + BAR_CSS }} />
      <PrintBar title={ready.length > 1 ? `${ready.length} invoices` : ready[0]?.invoice?.number ?? "Invoice"} autoPrint={print === "1" && ready.length > 0} />
      {!orders.length && <div className="print-note">Invoice not found. Open it from your order page, or sign in to the admin.</div>}
      {admin && !content.seller.gstin && ready.length > 0 && (
        <div className="print-note">
          Your GSTIN and business address aren&apos;t set yet. Add them in Admin → Settings &amp; payments → Seller &amp; GST, then open this again. Invoices
          already issued keep the details they were issued with.
        </div>
      )}
      {waiting.map((o) => (
        <div key={o.id} className="print-note">
          Order {o.id} ({ORDER_STATUS_LABEL[o.status]}): the GST invoice is issued once the order is confirmed or paid online.
        </div>
      ))}
      <main className="print-wrap">
        {ready.map((o) => (
          <InvoiceDoc key={o.id} order={o} seller={content.seller} logo={logo} storeName={storeName} />
        ))}
      </main>
    </>
  );
}
