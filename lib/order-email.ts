import { brand, formatPrice, type Settings } from "@/data/products";
import type { Appearance } from "@/data/theme";
import { ORDER_STEPS, formatAddress, type Order, type OrderStatus } from "@/data/orders";

/** Statuses that send the customer an email */
export const EMAIL_STATUSES = ["placed", "confirmed", "packed", "shipped", "delivered", "cancelled"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];
export const isEmailStatus = (s: OrderStatus): s is EmailStatus => (EMAIL_STATUSES as readonly string[]).includes(s);

/** Public address of the shop, for links and images in emails */
export function siteUrl() {
  const u = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").trim().replace(/\/+$/, "");
  return /^https?:\/\//.test(u) ? u : `https://${u}`;
}

const COPY: Record<EmailStatus, { subject: (id: string, store: string) => string; title: string; line: (o: Order, s: Settings) => string; emoji: string }> = {
  placed: {
    subject: (id, store) => `Order placed: ${id} — thank you for shopping with ${store}`,
    title: "Thank you for your order!",
    line: (o) =>
      o.payment.method === "cod"
        ? "We've received your order and will confirm it shortly. Please keep the amount ready for Cash on Delivery."
        : "We've received your order and your payment. We'll let you know as soon as it's confirmed.",
    emoji: "🛍️",
  },
  confirmed: {
    subject: (id, store) => `Your ${store} order ${id} is confirmed`,
    title: "Your order is confirmed",
    line: () => "Good news — we've confirmed your order and started getting it ready.",
    emoji: "✅",
  },
  packed: {
    subject: (id, store) => `Your order ${id} is packed and ready to ship`,
    title: "Your order is packed",
    line: () => "Your items are carefully packed and will be handed to our delivery partner soon.",
    emoji: "📦",
  },
  shipped: {
    subject: (id, store) => `Your order ${id} is on its way`,
    title: "Your order is on its way",
    line: (_o, s) => `It's with our delivery partner now and should reach you in ${s.deliveryDaysMin}–${s.deliveryDaysMax} days.`,
    emoji: "🚚",
  },
  delivered: {
    subject: (id, store) => `Delivered: your ${store} order ${id}`,
    title: "Your order has been delivered",
    line: (_o, s) => `We hope you love it! If anything isn't right, you can request a return within ${s.returnDays} days.`,
    emoji: "🎉",
  },
  cancelled: {
    subject: (id, store) => `Your order ${id} has been cancelled`,
    title: "Your order has been cancelled",
    line: (o) =>
      o.payment.method === "razorpay" && o.payment.status !== "pending"
        ? "Your order was cancelled. Any amount paid will be refunded to your original payment method within 5–7 working days."
        : "Your order was cancelled. If you didn't ask for this, just reply to this email and we'll help.",
    emoji: "✖️",
  },
};

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Email clients need full links; SVG pictures don't show in Gmail, so those get a tile instead */
export const absImage = (src: string, base: string) => {
  if (!src || /\.svg(\?|$)/i.test(src)) return "";
  return /^https?:\/\//.test(src) ? src : `${base}${src.startsWith("/") ? "" : "/"}${src}`;
};

export function orderEmail(order: Order, status: EmailStatus, ctx: { appearance: Appearance; settings: Settings }) {
  const base = siteUrl();
  const c = ctx.appearance.colors;
  const store = ctx.appearance.logoText || brand.name;
  const storeHtml = esc(store);
  const copy = COPY[status];
  const orderUrl = `${base}/orders/${order.id}?key=${order.accessKey}`;
  const firstName = esc(order.customer.name.split(" ")[0] || order.customer.name);
  const date = new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const logo = absImage(ctx.appearance.headerLogo, base);
  const font = "font-family:'Plus Jakarta Sans',Segoe UI,Helvetica,Arial,sans-serif";

  // progress tracker
  const stepIdx = status === "cancelled" ? -1 : ORDER_STEPS.indexOf(status);
  const labels: Record<string, string> = { placed: "Placed", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped", delivered: "Delivered" };
  const tracker =
    status === "cancelled"
      ? ""
      : `<tr><td style="padding:8px 28px 4px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
  ${ORDER_STEPS.map((s, i) => {
    const done = i <= stepIdx;
    return `<td align="center" width="20%" style="${font};font-size:11px;color:${done ? c.primary : "#9b97ad"};font-weight:${i === stepIdx ? 700 : 500}">
      <div style="width:26px;height:26px;line-height:26px;border-radius:13px;margin:0 auto 6px;background:${done ? c.primary : "#e9e6f2"};color:#fff;font-size:13px;font-weight:700">${done ? "✓" : i + 1}</div>${labels[s]}</td>`;
  }).join("")}
  </tr></table></td></tr>`;

  // items
  const items = order.items
    .map((it) => {
      const img = absImage(it.image, base);
      const pic = img
        ? `<img src="${esc(img)}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;border-radius:10px;object-fit:cover;border:1px solid #eeeaf5">`
        : `<div style="width:64px;height:64px;line-height:64px;border-radius:10px;background:${c.background};border:1px solid #eeeaf5;text-align:center;${font};font-size:22px;font-weight:800;color:${c.primary}">${esc(it.title.slice(0, 1))}</div>`;
      return `<tr>
      <td width="76" valign="top" style="padding:12px 0">${pic}</td>
      <td valign="top" style="padding:12px 8px;${font}">
        <div style="font-size:14px;font-weight:600;color:${c.text};line-height:20px">${esc(it.title)}</div>
        ${it.variantLabel ? `<div style="font-size:12px;color:#6c6880;margin-top:2px">${esc(it.variantLabel)}</div>` : ""}
        <div style="font-size:12px;color:#6c6880;margin-top:2px">Qty ${it.qty}</div>
      </td>
      <td valign="top" align="right" style="padding:12px 0;${font};white-space:nowrap">
        <div style="font-size:14px;font-weight:700;color:${c.text}">${formatPrice(it.price * it.qty)}</div>
        ${it.mrp > it.price ? `<div style="font-size:12px;color:#9b97ad;text-decoration:line-through">${formatPrice(it.mrp * it.qty)}</div>` : ""}
      </td></tr>`;
    })
    .join(`<tr><td colspan="3" style="border-top:1px solid #eeeaf5;font-size:0;line-height:0">&nbsp;</td></tr>`);

  // totals
  const row = (label: string, value: string, strong = false, colour = c.text) =>
    `<tr><td style="${font};font-size:${strong ? 15 : 13}px;color:${strong ? c.text : "#6c6880"};font-weight:${strong ? 700 : 400};padding:4px 0">${label}</td>
     <td align="right" style="${font};font-size:${strong ? 16 : 13}px;color:${colour};font-weight:${strong ? 800 : 600};padding:4px 0">${value}</td></tr>`;
  const productDiscount = order.mrpTotal - order.subtotal;
  const totals = [
    row(`Price (${((n) => `${n} item${n === 1 ? "" : "s"}`)(order.items.reduce((s, i) => s + i.qty, 0))})`, formatPrice(order.mrpTotal)),
    productDiscount > 0 ? row("Discount", `− ${formatPrice(productDiscount)}`, false, "#1f9d55") : "",
    order.couponDiscount > 0 ? row(`Coupon ${esc(order.couponCode ?? "")}`, `− ${formatPrice(order.couponDiscount)}`, false, "#1f9d55") : "",
    row("Delivery", order.shipping > 0 ? formatPrice(order.shipping) : "FREE", false, order.shipping > 0 ? c.text : "#1f9d55"),
    order.codFee > 0 ? row("Cash on Delivery fee", formatPrice(order.codFee)) : "",
    `<tr><td colspan="2" style="border-top:1px dashed #ddd8ea;font-size:0;line-height:0;padding-top:6px">&nbsp;</td></tr>`,
    row(order.payment.method === "cod" && order.payment.status !== "paid" ? "Amount to pay on delivery" : "Total paid", formatPrice(order.total), true, c.price),
  ].join("");
  const saved = productDiscount + order.couponDiscount;

  const tracking =
    status === "shipped" && order.tracking?.number
      ? `<tr><td style="padding:4px 28px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.background};border-radius:12px"><tr>
        <td style="padding:14px 16px;${font}"><div style="font-size:12px;color:#6c6880">Courier</div><div style="font-size:14px;font-weight:700;color:${c.text}">${esc(order.tracking.courier || "Delivery partner")}</div>
        <div style="font-size:12px;color:#6c6880;margin-top:6px">Tracking number</div><div style="font-size:14px;font-weight:700;color:${c.text}">${esc(order.tracking.number)}</div></td>
        ${order.tracking.url ? `<td align="right" style="padding:14px 16px"><a href="${esc(order.tracking.url)}" style="${font};display:inline-block;background:${c.primary};color:#fff;text-decoration:none;font-size:13px;font-weight:700;padding:10px 16px;border-radius:8px">Track package</a></td>` : ""}
      </tr></table></td></tr>`
      : "";

  const payLabel = order.payment.method === "cod" ? "Cash on Delivery" : order.payment.status === "paid" ? "Paid online (Razorpay)" : "Online payment";
  const eta =
    status === "delivered" || status === "cancelled"
      ? ""
      : (() => {
          const from = new Date(order.createdAt + ctx.settings.deliveryDaysMin * 86400000);
          const to = new Date(order.createdAt + ctx.settings.deliveryDaysMax * 86400000);
          const f = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
          return `${f(from)} – ${f(to)}`;
        })();

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(copy.title)}</title></head>
<body style="margin:0;padding:0;background:#f1eff7">
<div style="display:none;max-height:0;overflow:hidden">${esc(copy.line(order, ctx.settings))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1eff7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:${c.header};padding:18px 28px">
    ${
      logo
        ? `<img src="${esc(logo)}" height="36" alt="${storeHtml}" style="display:block;height:36px">`
        : `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="width:34px;height:34px;border-radius:9px;background:#ffd23f;text-align:center;${font};font-weight:800;color:${c.header};font-size:16px">${esc(store.slice(0, 1))}</td><td style="padding-left:10px;${font};font-size:20px;font-weight:800;letter-spacing:3px;color:#ffffff">${storeHtml}</td></tr></table>`
    }
  </td></tr>
  <tr><td style="padding:30px 28px 8px;${font}">
    <div style="font-size:34px;line-height:40px">${copy.emoji}</div>
    <h1 style="margin:10px 0 6px;font-size:22px;line-height:30px;color:${c.text}">${esc(copy.title)}</h1>
    <p style="margin:0;font-size:14px;line-height:22px;color:#4c4860">Hi ${firstName}! ${esc(copy.line(order, ctx.settings))}</p>
    <p style="margin:14px 0 0;font-size:13px;color:#6c6880">Order <b style="color:${c.text}">${esc(order.id)}</b> · placed ${date}${eta ? ` · arriving <b style="color:${c.text}">${eta}</b>` : ""}</p>
  </td></tr>
  ${tracker}
  ${tracking}
  <tr><td style="padding:12px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items}</table></td></tr>
  <tr><td style="padding:8px 28px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9fd;border-radius:12px"><tr><td style="padding:12px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${totals}</table>
    ${saved > 0 ? `<div style="${font};font-size:12px;color:#1f9d55;font-weight:700;margin-top:6px">You saved ${formatPrice(saved)} on this order</div>` : ""}
  </td></tr></table></td></tr>
  <tr><td style="padding:16px 28px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="top" width="58%" style="${font};padding-right:12px">
      <div style="font-size:11px;font-weight:700;letter-spacing:1px;color:#9b97ad;text-transform:uppercase">Delivery address</div>
      <div style="font-size:14px;font-weight:700;color:${c.text};margin-top:6px">${esc(order.address.name)}</div>
      <div style="font-size:13px;line-height:20px;color:#4c4860">${esc(formatAddress(order.address))}</div>
      <div style="font-size:13px;color:#4c4860;margin-top:2px">📞 ${esc(order.address.phone)}</div>
    </td>
    <td valign="top" style="${font}">
      <div style="font-size:11px;font-weight:700;letter-spacing:1px;color:#9b97ad;text-transform:uppercase">Payment</div>
      <div style="font-size:14px;font-weight:600;color:${c.text};margin-top:6px">${payLabel}</div>
    </td></tr></table></td></tr>
  <tr><td align="center" style="padding:24px 28px 30px">
    <a href="${esc(orderUrl)}" style="${font};display:inline-block;background:${c.offer};color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:14px 28px;border-radius:10px">View your order</a>
  </td></tr>
  <tr><td style="background:${c.footer};padding:20px 28px;${font};font-size:12px;line-height:19px;color:rgba(255,255,255,.75)">
    Questions? Reply to this email, write to <a href="mailto:${brand.supportEmail}" style="color:#ffffff">${brand.supportEmail}</a> or call ${brand.supportPhone}.<br>
    <a href="${base}/policies/returns-refunds" style="color:#ffffff">Returns &amp; refunds</a> · <a href="${base}/policies/shipping-policy" style="color:#ffffff">Shipping</a> · <a href="${base}/policies/privacy-policy" style="color:#ffffff">Privacy</a><br>
    © ${new Date().getFullYear()} ${storeHtml}${ctx.appearance.logoTagline ? ` · ${esc(ctx.appearance.logoTagline)}` : ""}
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `${copy.title}`,
    "",
    `Hi ${order.customer.name.split(" ")[0]}! ${copy.line(order, ctx.settings)}`,
    "",
    `Order ${order.id} (placed ${date})`,
    ...order.items.map((i) => `- ${i.title}${i.variantLabel ? ` (${i.variantLabel})` : ""} × ${i.qty}: ${formatPrice(i.price * i.qty)}`),
    `Total: ${formatPrice(order.total)} — ${payLabel}`,
    order.tracking?.number && status === "shipped" ? `Tracking: ${order.tracking.courier} ${order.tracking.number} ${order.tracking.url}` : "",
    "",
    `Delivery to: ${order.address.name}, ${formatAddress(order.address)}`,
    "",
    `View your order: ${orderUrl}`,
    "",
    `${store} · ${brand.supportEmail} · ${brand.supportPhone}`,
  ]
    .filter((l) => l !== "")
    .join("\n");

  return { subject: copy.subject(order.id, store), html, text };
}
