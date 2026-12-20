/**
 * Store policy pages (Privacy, Returns & refunds, Shipping, Terms).
 * Edited in Admin → Settings & payments → Policy pages. Text uses a tiny
 * format: "## Heading", "- bullet", blank line between paragraphs, **bold**.
 * Words in {curly braces} are filled in from the store settings.
 */

export type PageId = "privacy-policy" | "returns-refunds" | "shipping-policy" | "terms";

export interface PolicyPage {
  title: string;
  body: string;
  updatedAt: number;
}

export type Pages = Record<PageId, PolicyPage>;

export const PAGE_LIST: { id: PageId; label: string }[] = [
  { id: "privacy-policy", label: "Privacy policy" },
  { id: "returns-refunds", label: "Returns & refunds" },
  { id: "shipping-policy", label: "Shipping policy" },
  { id: "terms", label: "Terms of use" },
];

export const PLACEHOLDERS: { key: string; meaning: string }[] = [
  { key: "{store}", meaning: "Store name" },
  { key: "{email}", meaning: "Support email" },
  { key: "{phone}", meaning: "Support phone" },
  { key: "{returnDays}", meaning: "Return window (Settings)" },
  { key: "{deliveryDays}", meaning: "Delivery time, e.g. 3–6" },
  { key: "{freeShippingAbove}", meaning: "Free delivery above (₹)" },
  { key: "{shippingFee}", meaning: "Delivery charge outside Kerala (₹)" },
  { key: "{shippingFeeKerala}", meaning: "Delivery charge in Kerala (₹)" },
];

const PRIVACY = `{store} ("we", "us") runs this online store. This policy explains what personal information we collect when you shop with us, how we use it and the choices you have. We follow India's Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023.

## What we collect
- **Details you give us:** your name, mobile number, email address and delivery addresses when you place an order or create an account.
- **Sign-in details:** if you sign in with Google or Facebook we receive your name, email address and profile photo from them. If you sign in with your mobile number we store the number after you verify it with a one-time password (OTP).
- **Order details:** what you bought, the amount paid, payment method and delivery status.
- **Payments:** online payments are handled by Razorpay. Card, UPI and bank details go directly to Razorpay — we never see or store them.
- **Device information:** your browser keeps your bag and wishlist on your own device. We use a small cookie to keep you signed in.

## How we use it
- To process, deliver and support your orders, and to send order updates by email or SMS.
- To manage your account, saved addresses and order history.
- To prevent fraud and keep our store secure.
- To send offers only if you have subscribed. You can unsubscribe at any time.

## Who we share it with
We share only what is needed to complete your order: delivery partners (name, address, phone), our payment gateway (Razorpay) and our email/SMS providers. We do not sell your personal information.

## How long we keep it
We keep order records for as long as the law requires for tax and accounting. You can ask us to delete your account and the personal details we don't need to keep.

## Your rights
You can ask to see, correct or delete your personal information, or withdraw your consent, by writing to {email}. We will respond within 30 days.

## Contact
Grievance officer, {store} — {email} · {phone}`;

const RETURNS = `We want you to love what you ordered. If something isn't right, here's how returns and refunds work at {store}.

## Return window
You can request a return within **{returnDays} days** of delivery. Items must be unused, in their original packaging, with all tags and freebies.

## Items that can't be returned
- Opened skincare, bath & body and personal-care products (for hygiene reasons), unless they arrived damaged or wrong.
- Items marked "non-returnable" on the product page.
- Gift cards and products bought on clearance.

## Damaged, defective or wrong items
Tell us within **48 hours** of delivery at {email} with your order number and a few photos. We'll send a free replacement or a full refund — your choice.

## How to request a return
- Write to {email} or call {phone} with your order number and the reason.
- We'll arrange a free doorstep pickup within 2–4 working days where available. In areas without pickup, we'll share the address to ship it back and refund the shipping cost.
- Once the item reaches us, we check it within 2 working days.

## Refunds
- **Prepaid orders:** refunded to the original payment method (UPI, card or net banking) within 5–7 working days after the check.
- **Cash on Delivery:** refunded to your bank account or UPI ID within 5–7 working days. We'll ask for the details by email.
- Delivery charges are refunded only when the item was damaged, defective or wrong.

## Exchanges
For size or colour exchanges, place a return and we'll reserve the new item for you, subject to stock.

## Cancellations
You can cancel an order from your order page until it is packed. Prepaid cancellations are refunded in full within 5–7 working days.`;

const SHIPPING = `## Where we deliver
{store} delivers across India. Enter your PIN code on any product page to check delivery to your area.

## Delivery time
Most orders arrive in **{deliveryDays} working days**. Remote areas may take a little longer. You'll get an email with tracking details as soon as your order ships.

## Delivery charges
- **Free delivery** on orders above ₹{freeShippingAbove}.
- On smaller orders: ₹{shippingFeeKerala} in Kerala and ₹{shippingFee} outside Kerala.
- Cash on Delivery is available on eligible orders.

## Tracking
Track your order any time from the Track order page or the link in your email.

## Questions
Write to {email} or call {phone}.`;

const TERMS = `By using the {store} website and placing an order, you agree to these terms.

## Orders and prices
- All prices are in Indian Rupees and include GST.
- We may cancel an order if a product is out of stock, a price was shown incorrectly, or we suspect fraud. Any payment made will be refunded in full.

## Product information
We try to show colours and details as accurately as possible, but screens vary and handmade items can differ slightly.

## Your account
Keep your sign-in details private. You are responsible for activity on your account.

## Intellectual property
All content on this site — text, images, logos and designs — belongs to {store} and may not be copied without permission.

## Limitation of liability
Our liability for any order is limited to the amount you paid for it.

## Governing law
These terms are governed by the laws of India. Courts in Kerala have jurisdiction.

## Contact
{email} · {phone}`;

export const DEFAULT_PAGES: Pages = {
  "privacy-policy": { title: "Privacy policy", body: PRIVACY, updatedAt: 0 },
  "returns-refunds": { title: "Returns & refunds", body: RETURNS, updatedAt: 0 },
  "shipping-policy": { title: "Shipping policy", body: SHIPPING, updatedAt: 0 },
  terms: { title: "Terms of use", body: TERMS, updatedAt: 0 },
};

export function normalizePages(raw: unknown): Pages {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, Partial<PolicyPage>>;
  const out = {} as Pages;
  for (const { id } of PAGE_LIST) {
    const p = r[id] ?? {};
    out[id] = {
      title: typeof p.title === "string" && p.title.trim() ? p.title.trim().slice(0, 80) : DEFAULT_PAGES[id].title,
      body: typeof p.body === "string" && p.body.trim() ? p.body.slice(0, 30000) : DEFAULT_PAGES[id].body,
      updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : 0,
    };
  }
  return out;
}

/** Fill {placeholders} from the store's details */
export function fillPlaceholders(text: string, v: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
}

export type Block = { type: "h"; text: string } | { type: "p"; text: string } | { type: "ul"; items: string[] };

/** Splits the simple page format into headings, paragraphs and bullet lists */
export function parseBlocks(body: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of body.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    let para: string[] = [];
    const flush = () => {
      if (para.length) blocks.push({ type: "p", text: para.join(" ") });
      para = [];
    };
    for (const l of lines) {
      if (/^#{1,3}\s/.test(l)) {
        flush();
        blocks.push({ type: "h", text: l.replace(/^#+\s*/, "") });
      } else if (/^[-*•]\s/.test(l)) {
        flush();
        const last = blocks[blocks.length - 1];
        const item = l.replace(/^[-*•]\s*/, "");
        if (last?.type === "ul") last.items.push(item);
        else blocks.push({ type: "ul", items: [item] });
      } else para.push(l);
    }
    flush();
  }
  return blocks;
}
