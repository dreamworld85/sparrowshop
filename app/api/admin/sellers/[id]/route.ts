import { randomBytes } from "crypto";
import { tx } from "@/lib/content";
import { requireAdmin } from "@/lib/require-admin";
import { hashPassword } from "@/lib/customer-auth";
import { sellerSelf, type SellerStatus } from "@/data/sellers";

const STATUSES: SellerStatus[] = ["pending", "approved", "rejected", "suspended"];

/**
 * Admin actions on a seller:
 *   { status, note }            approve / reject / suspend (note is shown to the seller)
 *   { commission: 12 | null }   this seller's commission % (null = store default)
 *   { payout: { amount, reference, note } }  record money paid to the seller
 *   { removePayout: id }
 *   { resetPassword: true }     returns a new temporary password to give the seller
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as {
    status?: SellerStatus;
    note?: string;
    commission?: number | null;
    payout?: { amount?: number; reference?: string; note?: string };
    removePayout?: string;
    resetPassword?: boolean;
  };
  let tempPassword: string | undefined;
  const hash = b.resetPassword ? await hashPassword((tempPassword = randomBytes(6).toString("base64url"))) : undefined;
  const res = await tx((db) => {
    const s = db.sellers.find((x) => x.id === id);
    if (!s) return { error: "Seller not found.", status: 404 };
    if (b.status) {
      if (!STATUSES.includes(b.status)) return { error: "Unknown status.", status: 400 };
      s.status = b.status;
      s.statusNote = String(b.note ?? "").trim().slice(0, 500) || undefined;
      if (b.status === "approved" && !s.approvedAt) s.approvedAt = Date.now();
    }
    if (b.commission !== undefined) {
      if (b.commission === null) delete s.commission;
      else {
        const c = Number(b.commission);
        if (!Number.isFinite(c) || c < 0 || c > 90) return { error: "Commission must be between 0 and 90 %.", status: 400 };
        s.commission = Math.round(c * 10) / 10;
      }
    }
    if (b.payout) {
      const amount = Math.round(Number(b.payout.amount) * 100) / 100;
      if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter the amount paid.", status: 400 };
      s.payouts.unshift({
        id: "po_" + randomBytes(5).toString("hex"),
        amount,
        at: Date.now(),
        reference: String(b.payout.reference ?? "").trim().slice(0, 80),
        note: String(b.payout.note ?? "").trim().slice(0, 200) || undefined,
      });
    }
    if (b.removePayout) s.payouts = s.payouts.filter((p) => p.id !== b.removePayout);
    if (hash) s.passwordHash = hash;
    return { seller: sellerSelf(s) };
  }, ["sellers"]);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  return Response.json({ ...res, tempPassword });
}
