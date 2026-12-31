import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import { readSellers, sessionSecret } from "@/lib/content";
import type { Seller } from "@/data/sellers";

/**
 * Seller sign-in. A separate cookie from customer accounts, and the signed
 * payload says "seller", so a customer session can never act as a seller.
 */
export const SELLER_COOKIE = "eversell_seller";
const DAYS = 14;

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(`seller:${payload}`).digest("base64url");

export async function startSellerSession(sellerId: string) {
  const exp = Date.now() + DAYS * 86400000;
  const payload = Buffer.from(JSON.stringify({ kind: "seller", id: sellerId, exp })).toString("base64url");
  (await cookies()).set(SELLER_COOKIE, `${payload}.${sign(payload, await sessionSecret())}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.ADMIN_INSECURE_COOKIE !== "1",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function endSellerSession() {
  (await cookies()).set(SELLER_COOKIE, "", { path: "/", maxAge: 0 });
}

async function sessionSellerId(): Promise<string | null> {
  const token = (await cookies()).get(SELLER_COOKIE)?.value;
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload, await sessionSecret());
  if (expected.length !== sig.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    const { kind, id, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { kind: string; id: string; exp: number };
    return kind === "seller" && exp > Date.now() ? id : null;
  } catch {
    return null;
  }
}

/** The signed-in seller (any status), or null */
export async function currentSeller(): Promise<Seller | null> {
  const id = await sessionSellerId();
  if (!id) return null;
  return (await readSellers()).find((s) => s.id === id) ?? null;
}

/**
 * For seller API routes. `approved: true` also requires the seller to be approved
 * (listing products, stock, orders); profile and status pages work for any signed-in seller.
 */
export async function requireSeller(opts: { approved?: boolean } = {}): Promise<{ seller: Seller } | { denied: Response }> {
  const seller = await currentSeller();
  if (!seller) return { denied: Response.json({ error: "Please sign in to your seller account." }, { status: 401 }) };
  if (opts.approved && seller.status !== "approved") {
    const msg =
      seller.status === "pending"
        ? "Your seller account is still being reviewed."
        : seller.status === "suspended"
          ? "Your seller account is suspended. Contact EVERSELL."
          : "Your seller application wasn't approved.";
    return { denied: Response.json({ error: msg }, { status: 403 }) };
  }
  return { seller };
}

/* simple sign-in rate limit: 8 tries per 10 minutes per email + address */
const tries = new Map<string, { n: number; until: number }>();
export function tooManyTries(key: string) {
  const now = Date.now();
  const t = tries.get(key);
  if (!t || t.until < now) {
    tries.set(key, { n: 1, until: now + 10 * 60000 });
    return false;
  }
  t.n++;
  return t.n > 8;
}
export const clearTries = (key: string) => tries.delete(key);
