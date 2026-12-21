import { amountInWords, billingOf, GST_STATE_CODES, taxBreakdown, type SellerInfo, type TaxLine } from "@/data/gst";
import { formatAddress, type Order } from "@/data/orders";

const inr = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (ms: number) => new Date(ms).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const stateLine = (state: string) => `${state}${GST_STATE_CODES[state] ? ` (Code ${GST_STATE_CODES[state]})` : ""}`;

/** One A4 GST tax invoice. Prices include GST; the table shows the taxable value and tax split. */
export default function InvoiceDoc({ order: o, seller: sellerNow, logo, storeName }: { order: Order; seller: SellerInfo; logo: string; storeName: string }) {
  const seller = o.invoice?.seller ?? sellerNow;
  const t = taxBreakdown(o, seller);
  const bill = billingOf(o);
  const prepaid = o.payment.method === "razorpay";
  const intra = t.intraState;
  const rows: (TaxLine & { charge?: boolean })[] = [...t.lines, ...t.charges.map((c) => ({ ...c, charge: true }))];

  return (
    <article className="invoice-page">
      <header className="inv-head">
        <div className="inv-brand">
          {logo ? <img src={logo} alt={storeName} className="inv-logo" /> : <p className="inv-storename">{storeName}</p>}
          <div className="inv-seller">
            <p className="b">{seller.legalName || storeName}</p>
            {seller.address && <p className="pre">{seller.address}</p>}
            <p>
              {[seller.city, seller.state, seller.pincode].filter(Boolean).join(", ")}
            </p>
            {(seller.phone || seller.email) && <p>{[seller.phone, seller.email].filter(Boolean).join(" · ")}</p>}
            <p>
              <span className="b">GSTIN:</span> {seller.gstin || "—"}
            </p>
          </div>
        </div>
        <div className="inv-title">
          <h1>Tax Invoice</h1>
          <p className="muted">Original for recipient</p>
          <table className="kv">
            <tbody>
              <tr>
                <th>Invoice no.</th>
                <td className="b">{o.invoice?.number ?? "—"}</td>
              </tr>
              <tr>
                <th>Invoice date</th>
                <td>{o.invoice ? day(o.invoice.at) : "—"}</td>
              </tr>
              <tr>
                <th>Order ID</th>
                <td>{o.id}</td>
              </tr>
              <tr>
                <th>Order date</th>
                <td>{day(o.createdAt)}</td>
              </tr>
              <tr>
                <th>Place of supply</th>
                <td>{stateLine(t.placeOfSupply)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </header>

      <section className="inv-parties">
        <div>
          <p className="label">Bill to</p>
          <p className="b">{bill.name}</p>
          <p>{formatAddress(bill)}</p>
          <p>Phone: {bill.phone}</p>
          {o.buyerGstin && (
            <p>
              <span className="b">GSTIN:</span> {o.buyerGstin}
            </p>
          )}
        </div>
        <div>
          <p className="label">Ship to</p>
          <p className="b">{o.address.name}</p>
          <p>{formatAddress(o.address)}</p>
          <p>Phone: {o.address.phone}</p>
        </div>
      </section>

      <table className="inv-items">
        <thead>
          <tr>
            <th className="l">#</th>
            <th className="l">Product</th>
            <th>HSN/SAC</th>
            <th>Qty</th>
            <th>Price (incl. GST)</th>
            <th>Discount</th>
            <th>Taxable value</th>
            {intra ? (
              <>
                <th>CGST</th>
                <th>SGST</th>
              </>
            ) : (
              <th>IGST</th>
            )}
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l, i) => (
            <tr key={i}>
              <td className="l">{i + 1}</td>
              <td className="l">
                <span className="b">{l.title}</span>
                {l.detail && <span className="muted"> · {l.detail}</span>}
                {l.sku && <span className="muted block">SKU: {l.sku}</span>}
              </td>
              <td>{l.hsn || "—"}</td>
              <td>{l.qty}</td>
              <td>{inr(l.unitPrice)}</td>
              <td>{l.discount ? `−${inr(l.discount)}` : "—"}</td>
              <td>{inr(l.taxable)}</td>
              {intra ? (
                <>
                  <td>
                    {inr(l.cgst)}
                    <span className="rate">{l.rate / 2}%</span>
                  </td>
                  <td>
                    {inr(l.sgst)}
                    <span className="rate">{l.rate / 2}%</span>
                  </td>
                </>
              ) : (
                <td>
                  {inr(l.igst)}
                  <span className="rate">{l.rate}%</span>
                </td>
              )}
              <td className="b">{inr(l.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={6} className="l b">
              Total
            </td>
            <td className="b">{inr(t.taxable)}</td>
            {intra ? (
              <>
                <td className="b">{inr(t.cgst)}</td>
                <td className="b">{inr(t.sgst)}</td>
              </>
            ) : (
              <td className="b">{inr(t.igst)}</td>
            )}
            <td className="b">₹{inr(t.total)}</td>
          </tr>
        </tfoot>
      </table>

      <section className="inv-bottom">
        <div className="inv-left">
          <p className="label">Amount in words</p>
          <p className="b">{amountInWords(t.total)}</p>

          <table className="inv-rates">
            <thead>
              <tr>
                <th className="l">GST rate</th>
                <th>Taxable value</th>
                {intra ? (
                  <>
                    <th>CGST</th>
                    <th>SGST</th>
                  </>
                ) : (
                  <th>IGST</th>
                )}
              </tr>
            </thead>
            <tbody>
              {t.byRate.map((r) => (
                <tr key={r.rate}>
                  <td className="l">{r.rate}%</td>
                  <td>{inr(r.taxable)}</td>
                  {intra ? (
                    <>
                      <td>{inr(r.cgst)}</td>
                      <td>{inr(r.sgst)}</td>
                    </>
                  ) : (
                    <td>{inr(r.igst)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt">
            <span className="b">Payment:</span> {prepaid ? "Prepaid (online)" : "Cash on Delivery"} ·{" "}
            {o.payment.status === "paid" ? "Paid" : o.payment.status === "refunded" ? "Refunded" : prepaid ? "Pending" : "To be collected on delivery"}
          </p>
          {o.payment.razorpayPaymentId && (
            <p>
              <span className="b">Transaction ID:</span> {o.payment.razorpayPaymentId}
            </p>
          )}
          {o.couponCode && (
            <p>
              <span className="b">Coupon:</span> {o.couponCode}
            </p>
          )}
          <p className="muted small">Prices include GST. Tax payable on reverse charge: No.</p>
        </div>

        <div className="inv-right">
          <table className="kv sum">
            <tbody>
              <tr>
                <th>Taxable value</th>
                <td>₹{inr(t.taxable)}</td>
              </tr>
              {intra ? (
                <>
                  <tr>
                    <th>CGST</th>
                    <td>₹{inr(t.cgst)}</td>
                  </tr>
                  <tr>
                    <th>SGST</th>
                    <td>₹{inr(t.sgst)}</td>
                  </tr>
                </>
              ) : (
                <tr>
                  <th>IGST</th>
                  <td>₹{inr(t.igst)}</td>
                </tr>
              )}
              <tr className="grand">
                <th>Grand total</th>
                <td>₹{inr(t.total)}</td>
              </tr>
            </tbody>
          </table>
          <div className="sign">
            <p>For {seller.legalName || storeName}</p>
            {seller.signature ? <img src={seller.signature} alt="Signature" /> : <div className="sign-space" />}
            <p className="b">Authorised signatory</p>
          </div>
        </div>
      </section>

      <footer className="inv-foot">This is a computer-generated invoice.</footer>
    </article>
  );
}
