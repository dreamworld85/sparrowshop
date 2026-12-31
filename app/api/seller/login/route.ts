import { readSellers } from "@/lib/content";
import { checkPassword } from "@/lib/customer-auth";
import { clearTries, startSellerSession, tooManyTries } from "@/lib/seller-auth";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
  const password = String(b.password ?? "");
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const key = `${email}|${ip}`;
  if (tooManyTries(key)) return Response.json({ error: "Too many tries. Wait 10 minutes and try again." }, { status: 429 });
  const seller = (await readSellers()).find((s) => s.email === email);
  if (!seller || !(await checkPassword(password, seller.passwordHash))) {
    return Response.json({ error: "Wrong email or password." }, { status: 401 });
  }
  clearTries(key);
  await startSellerSession(seller.id);
  return Response.json({ ok: true, status: seller.status });
}
