import { randomBytes } from "crypto";
import { tx } from "@/lib/content";
import { hashPassword, startSession, toPublic } from "@/lib/customer-auth";
import { notifyAccount } from "@/lib/account-email";
import { EMAIL_RE, PHONE_RE, cleanPhone, type Customer } from "@/data/orders";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { name?: string; email?: string; phone?: string; password?: string };
  const name = (b.name ?? "").trim().slice(0, 80);
  const email = (b.email ?? "").trim().toLowerCase().slice(0, 120);
  const phone = cleanPhone(b.phone ?? "");
  const password = b.password ?? "";
  if (!name) return Response.json({ error: "Enter your name." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  if (phone && !PHONE_RE.test(phone)) return Response.json({ error: "Enter a valid 10-digit mobile number." }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Use at least 8 characters for the password." }, { status: 400 });

  const passwordHash = await hashPassword(password);
  const created = await tx((db) => {
    if (db.customers.some((c) => c.email === email)) return null;
    const c: Customer = { id: "c_" + randomBytes(8).toString("hex"), name, email, phone, passwordHash, addresses: [], createdAt: Date.now() };
    db.customers.push(c);
    return c;
  }, ["customers"]);
  if (!created) return Response.json({ error: "An account with this email already exists. Try signing in." }, { status: 409 });
  await startSession(created.id);
  void notifyAccount("welcome", created, "email");
  return Response.json({ customer: toPublic(created) });
}
