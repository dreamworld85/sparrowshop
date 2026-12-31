import { tx } from "@/lib/content";
import { checkPassword, hashPassword } from "@/lib/customer-auth";
import { requireSeller } from "@/lib/seller-auth";
import { PHONE_RE, PIN_RE, cleanPhone } from "@/data/orders";
import { GSTIN_RE, IFSC_RE, PAN_RE, cleanSellerAddress, cleanSellerBank, sellerSelf } from "@/data/sellers";

/** The seller edits their own contact, pickup address, bank details or password */
export async function PATCH(req: Request) {
  const r = await requireSeller();
  if ("denied" in r) return r.denied;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const bad = (error: string) => Response.json({ error }, { status: 400 });

  const patch: Record<string, unknown> = {};
  if (b.name !== undefined) {
    if (!str(b.name, 80)) return bad("Enter the contact person's name.");
    patch.name = str(b.name, 80);
  }
  if (b.phone !== undefined) {
    const phone = cleanPhone(str(b.phone, 20));
    if (!PHONE_RE.test(phone)) return bad("Enter a valid 10-digit mobile number.");
    patch.phone = phone;
  }
  if (b.about !== undefined) patch.about = str(b.about, 1000);
  if (b.gstin !== undefined) {
    const g = str(b.gstin, 15).toUpperCase();
    if (g && !GSTIN_RE.test(g)) return bad("That GSTIN doesn't look right.");
    patch.gstin = g;
  }
  if (b.pan !== undefined) {
    const p = str(b.pan, 10).toUpperCase();
    if (p && !PAN_RE.test(p)) return bad("That PAN doesn't look right.");
    patch.pan = p;
  }
  if (b.address !== undefined) {
    const a = cleanSellerAddress(b.address);
    if (!a.line1 || !a.city || !a.state || !PIN_RE.test(a.pincode)) return bad("Enter the full pickup address with a 6-digit pincode.");
    patch.address = a;
  }
  if (b.bank !== undefined) {
    const k = cleanSellerBank(b.bank);
    if (!k.holder || !/^\d{6,18}$/.test(k.account) || !IFSC_RE.test(k.ifsc)) return bad("Enter the account holder, account number and IFSC.");
    patch.bank = k;
  }
  if (b.newPassword !== undefined) {
    const np = String(b.newPassword);
    if (np.length < 8) return bad("Use at least 8 characters for the new password.");
    if (!(await checkPassword(String(b.currentPassword ?? ""), r.seller.passwordHash))) return bad("Your current password is wrong.");
    patch.passwordHash = await hashPassword(np);
  }

  const saved = await tx((db) => {
    const s = db.sellers.find((x) => x.id === r.seller.id);
    if (!s) return null;
    Object.assign(s, patch);
    return s;
  }, ["sellers"]);
  if (!saved) return Response.json({ error: "Seller not found." }, { status: 404 });
  return Response.json({ seller: sellerSelf(saved) });
}
