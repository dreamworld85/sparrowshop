import { randomBytes } from "crypto";
import { readContent, tx } from "@/lib/content";
import { hashPassword } from "@/lib/customer-auth";
import { startSellerSession } from "@/lib/seller-auth";
import { EMAIL_RE, PHONE_RE, PIN_RE, cleanPhone } from "@/data/orders";
import { GSTIN_RE, IFSC_RE, PAN_RE, cleanSellerAddress, cleanSellerBank, sellerSelf, type Seller } from "@/data/sellers";

/** "Sell on EVERSELL" form: creates a seller account that waits for admin approval */
export async function POST(req: Request) {
  const { settings } = await readContent();
  if (!settings.sellerSignups) return Response.json({ error: "We're not taking new sellers right now." }, { status: 403 });

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = str(b.name, 80);
  const email = str(b.email, 120).toLowerCase();
  const phone = cleanPhone(str(b.phone, 20));
  const password = typeof b.password === "string" ? b.password : "";
  const storeName = str(b.storeName, 60);
  const about = str(b.about, 1000);
  const gstin = str(b.gstin, 15).toUpperCase();
  const pan = str(b.pan, 10).toUpperCase();
  const address = cleanSellerAddress(b.address);
  const bank = cleanSellerBank(b.bank);

  const bad = (error: string) => Response.json({ error }, { status: 400 });
  if (!storeName) return bad("Enter your store or brand name.");
  if (!name) return bad("Enter the contact person's name.");
  if (!EMAIL_RE.test(email)) return bad("Enter a valid email address.");
  if (!PHONE_RE.test(phone)) return bad("Enter a valid 10-digit mobile number.");
  if (password.length < 8) return bad("Use at least 8 characters for the password.");
  if (!about) return bad("Tell us what you sell.");
  if (!address.line1 || !address.city || !address.state || !PIN_RE.test(address.pincode)) return bad("Enter your full pickup address with a 6-digit pincode.");
  if (gstin && !GSTIN_RE.test(gstin)) return bad("That GSTIN doesn't look right (15 characters, e.g. 32ABCDE1234F1Z5).");
  if (pan && !PAN_RE.test(pan)) return bad("That PAN doesn't look right (10 characters, e.g. ABCDE1234F).");
  if (!bank.holder || !/^\d{6,18}$/.test(bank.account) || !IFSC_RE.test(bank.ifsc)) return bad("Enter the bank account holder, account number and IFSC for payouts.");
  if (b.agree !== true) return bad("Please accept the seller terms.");

  const passwordHash = await hashPassword(password);
  const created = await tx((db) => {
    if (db.sellers.some((s) => s.email === email)) return null;
    const s: Seller = {
      id: "s_" + randomBytes(8).toString("hex"),
      email,
      passwordHash,
      name,
      phone,
      storeName,
      about,
      gstin,
      pan,
      address,
      bank,
      status: "pending",
      payouts: [],
      createdAt: Date.now(),
    };
    db.sellers.push(s);
    return s;
  }, ["sellers"]);
  if (!created) return Response.json({ error: "A seller account with this email already exists. Sign in instead." }, { status: 409 });
  await startSellerSession(created.id);
  return Response.json({ seller: sellerSelf(created) });
}
