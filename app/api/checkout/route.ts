import { notifyOrder } from "@/lib/order-notify";
import { randomBytes } from "crypto";
import { tx, readListings, readOrders, readSellers } from "@/lib/content";
import { commissionOf, sellerUnitPrice } from "@/data/sellers";
import type { Product } from "@/data/products";
import { deductStock, expireUnpaid, newOrderId, quoteFor } from "@/lib/shop";
import { currentCustomer } from "@/lib/customer-auth";
import { createRazorpayOrder, razorpayKeys } from "@/lib/razorpay";
import { paymentBrand } from "@/lib/payment-brand";
import { gstinProblem } from "@/data/gst";
import {
  EMAIL_RE,
  PHONE_RE,
  addressErrors,
  cleanAddress,
  cleanPhone,
  type Address,
  type CartLine,
  type Order,
  type PaymentMethod,
} from "@/data/orders";

export const dynamic = "force-dynamic";

interface Body {
  lines?: CartLine[];
  coupon?: string;
  payment?: PaymentMethod;
  contact?: { name?: string; phone?: string; email?: string };
  address?: Partial<Address>;
  /** Billing address, only when different from the delivery address */
  billing?: Partial<Address>;
  /** Business GSTIN for a GST invoice in the company's name */
  gstin?: string;
  saveAddress?: boolean;
}

const bad = (error: string, status = 400, extra: object = {}) => Response.json({ error, ...extra }, { status });

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body;
  const payment: PaymentMethod = body.payment === "razorpay" ? "razorpay" : "cod";
  const customer = await currentCustomer();

  // contact + address
  const address = cleanAddress(body.address ?? {});
  const aErr = addressErrors(address);
  if (Object.keys(aErr).length) return bad("Please check the delivery address.", 400, { fields: aErr });
  let billing: Address | undefined;
  if (body.billing) {
    billing = cleanAddress(body.billing);
    if (Object.keys(addressErrors(billing)).length) return bad("Please check the billing address.");
  }
  const buyerGstin = String(body.gstin ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
  if (buyerGstin) {
    const problem = gstinProblem(buyerGstin, (billing ?? address).state);
    if (problem) return bad(`GSTIN: ${problem}`);
  }
  const contact = {
    name: (body.contact?.name || address.name).trim().slice(0, 80),
    phone: cleanPhone(body.contact?.phone || address.phone),
    email: (body.contact?.email || customer?.email || "").trim().toLowerCase().slice(0, 120),
  };
  if (!PHONE_RE.test(contact.phone)) return bad("Enter a valid 10-digit mobile number.");
  if (contact.email && !EMAIL_RE.test(contact.email)) return bad("Enter a valid email address.");

  // prices come from the server, never from the browser
  // delivery charge depends on the address pincode (Kerala / outside Kerala)
  const { quote, content } = await quoteFor(body.lines ?? [], body.coupon, payment, address.pincode);
  if (!quote.ok || !quote.lines.length) return bad("Some items in your bag changed. Please review your bag.", 409, { quote });
  if (body.coupon && quote.couponError) return bad(quote.couponError, 400, { quote });

  if (payment === "cod" && !quote.codAvailable) return bad("Cash on Delivery isn't available for this order.");
  const keys = await razorpayKeys();
  if (payment === "razorpay" && (!keys || !content.settings.razorpayEnabled)) return bad("Online payment isn't available right now.");

  // marketplace items keep the commission rate that applied when the order was placed
  const sellerIds = new Set(quote.lines.map((l) => l.sellerId).filter((x): x is string => !!x));
  const rates = new Map<string, number>();
  // the seller's own price of each item (the shop price has EVERSELL's commission added on top)
  const ownPrice = new Map<string, Product>();
  if (sellerIds.size) {
    const [sellers, listings] = await Promise.all([readSellers(), readListings()]);
    for (const s of sellers) if (sellerIds.has(s.id)) rates.set(s.id, commissionOf(s, content.settings.sellerCommission));
    for (const l of listings) if (l.live && sellerIds.has(l.sellerId)) ownPrice.set(l.id, l.live);
  }
  const sellerPriceOf = (productId: string, variantId?: string) => {
    const p = ownPrice.get(productId);
    return p ? sellerUnitPrice(p, variantId) : undefined;
  };

  const now = Date.now();
  const result = await tx(
    (db) => {
      expireUnpaid(db.orders, db.inventory, now);
      const order: Order = {
        id: newOrderId(new Set(db.orders.map((o) => o.id))),
        accessKey: randomBytes(12).toString("hex"),
        createdAt: now,
        customerId: customer?.id,
        customer: contact,
        address,
        ...(billing ? { billing } : {}),
        ...(buyerGstin ? { buyerGstin } : {}),
        items: quote.lines.map(({ key: _k, available: _a, problem: _p, ...it }) =>
          it.sellerId
            ? (() => {
                const own = sellerPriceOf(it.productId, it.variantId);
                return {
                  ...it,
                  commissionRate: rates.get(it.sellerId) ?? content.settings.sellerCommission,
                  ...(typeof own === "number" && own > 0 ? { sellerPrice: Math.min(own, it.price) } : {}),
                };
              })()
            : it
        ),
        mrpTotal: quote.mrpTotal,
        subtotal: quote.subtotal,
        couponCode: quote.coupon?.code,
        couponDiscount: quote.coupon?.discount ?? 0,
        shipping: quote.shipping,
        codFee: quote.codFee,
        total: quote.total,
        payment: { method: payment, status: "pending" },
        status: payment === "cod" ? "placed" : "pending_payment",
        history: [{ status: payment === "cod" ? "placed" : "pending_payment", at: now }],
        stockDeducted: false,
      };
      const short = deductStock(order, db.inventory);
      if (short) return { error: `“${short}” just sold out. Please review your bag.` };
      db.orders.unshift(order);
      if (customer && body.saveAddress) {
        const c = db.customers.find((x) => x.id === customer.id);
        if (c && !c.addresses.some((a) => a.line1 === address.line1 && a.pincode === address.pincode)) c.addresses.unshift(address);
        if (c && c.addresses.length > 5) c.addresses.length = 5;
      }
      return { order };
    },
    ["inventory", "orders", "customers"]
  );

  if ("error" in result) return bad(result.error!, 409);
  const order = result.order!;
  const link = `/orders/${order.id}?key=${order.accessKey}`;

  if (payment === "cod") {
    void notifyOrder(order.id, "placed");
    return Response.json({ orderId: order.id, url: link });
  }

  try {
    const rzpId = await createRazorpayOrder(order.total, order.id, { aura_order: order.id });
    await tx((db) => {
      const o = db.orders.find((x) => x.id === order.id);
      if (o) o.payment.razorpayOrderId = rzpId;
    }, ["orders"]);
    return Response.json({
      orderId: order.id,
      url: link,
      razorpay: {
        key: keys!.id,
        orderId: rzpId,
        amount: Math.round(order.total * 100),
        ...(await paymentBrand()),
        description: `Order ${order.id}`,
        prefill: { name: contact.name, email: contact.email, contact: contact.phone },
      },
    });
  } catch (e) {
    console.error("[checkout] razorpay order failed", e);
    // give the stock back so it isn't stuck on an order that can't be paid
    await tx((db) => {
      const o = db.orders.find((x) => x.id === order.id);
      if (o && o.stockDeducted) {
        for (const it of o.items) db.inventory[it.variantId || it.productId] = (db.inventory[it.variantId || it.productId] ?? 0) + it.qty;
        o.stockDeducted = false;
        o.status = "cancelled";
        o.payment.status = "failed";
        o.history.push({ status: "cancelled", at: Date.now(), note: "Payment gateway error" });
      }
    }, ["orders", "inventory"]);
    return bad("Couldn't start the online payment. Please try again or choose Cash on Delivery.", 502);
  }
}

/** Used by the order page to see whether a payment is still pending */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  const o = (await readOrders()).find((x) => x.id === id);
  return Response.json({ status: o?.status ?? null });
}
