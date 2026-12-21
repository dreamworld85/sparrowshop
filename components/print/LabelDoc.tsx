import Barcode from "@/components/print/Barcode";
import type { SellerInfo } from "@/data/gst";
import type { Order } from "@/data/orders";
export { parcelOf } from "@/data/orders";

const inr = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

/** One 4×6 inch shipping label (fits thermal label printers; prints on A4 too) */
export default function LabelDoc({
  order: o,
  seller,
  storeName,
  parcel,
}: {
  order: Order;
  seller: SellerInfo;
  storeName: string;
  parcel: { weight?: number; length?: number; width?: number; height?: number };
}) {
  const cod = o.payment.method === "cod" && o.payment.status !== "paid";
  const a = o.address;
  const awb = o.tracking?.number?.trim();
  const items = o.items.map((i) => `${i.qty} × ${i.title}${i.variantLabel ? ` (${i.variantLabel})` : ""}`);
  const count = o.items.reduce((t, i) => t + i.qty, 0);
  const size = parcel.length || parcel.width || parcel.height ? `${parcel.length ?? "–"} × ${parcel.width ?? "–"} × ${parcel.height ?? "–"} cm` : "—";

  return (
    <article className="label-page">
      <div className="lb-top">
        <div>
          <p className="lb-courier">{o.tracking?.courier || "Courier: ________"}</p>
          <p className="lb-small">Order date {new Date(o.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</p>
        </div>
        <div className={`lb-pay ${cod ? "cod" : ""}`}>
          {cod ? (
            <>
              <span>COD</span>
              <b>Collect ₹{inr(o.total)}</b>
            </>
          ) : (
            <>
              <span>PREPAID</span>
              <b>Do not collect cash</b>
            </>
          )}
        </div>
      </div>

      <div className="lb-barcode">
        {awb ? <Barcode value={awb} height={56} /> : <div className="lb-awb-empty">AWB / tracking number: ______________________</div>}
      </div>

      <div className="lb-to">
        <p className="lb-label">Deliver to</p>
        <p className="lb-name">{a.name}</p>
        <p>
          {a.line1}
          {a.line2 ? `, ${a.line2}` : ""}
        </p>
        {a.landmark && <p>Landmark: {a.landmark}</p>}
        <p>
          {a.city}, {a.state}
        </p>
        <p className="lb-pin">PIN {a.pincode}</p>
        <p>Phone: {a.phone}</p>
      </div>

      <div className="lb-grid">
        <div>
          <p className="lb-label">Order ID</p>
          <Barcode value={o.id} height={34} module={1.4} />
        </div>
        <div className="lb-facts">
          <p>
            <b>Weight:</b> {parcel.weight ? `${parcel.weight} kg` : "—"}
          </p>
          <p>
            <b>Size:</b> {size}
          </p>
          {o.invoice && (
            <p>
              <b>Invoice:</b> {o.invoice.number}
            </p>
          )}
          <p>
            <b>Value:</b> ₹{inr(o.total)}
          </p>
        </div>
      </div>

      <div className="lb-items">
        <p className="lb-label">
          Contents ({count} item{count === 1 ? "" : "s"})
        </p>
        {items.slice(0, 4).map((t, i) => (
          <p key={i} className="lb-item">
            {t}
          </p>
        ))}
        {items.length > 4 && <p className="lb-item">+ {items.length - 4} more</p>}
      </div>

      <div className="lb-from">
        <p className="lb-label">If undelivered, return to</p>
        <p className="b">{seller.legalName || storeName}</p>
        <p>{[seller.address.replace(/\n+/g, ", "), seller.city, seller.state, seller.pincode].filter(Boolean).join(", ") || "Set your address in Admin → Settings → Seller & GST"}</p>
        {seller.phone && <p>Phone: {seller.phone}</p>}
        {seller.gstin && <p>GSTIN: {seller.gstin}</p>}
      </div>
    </article>
  );
}
