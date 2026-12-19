import { currentCustomer, toPublic } from "@/lib/customer-auth";
import { tx } from "@/lib/content";
import { notifyAccount } from "@/lib/account-email";
import { EMAIL_RE } from "@/data/orders";

/** Lets a signed-in shopper set their name and email (e.g. after signing in with a mobile number) */
export async function PATCH(req: Request) {
  const me = await currentCustomer();
  if (!me) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { name?: string; email?: string };
  const name = b.name === undefined ? undefined : String(b.name).trim().slice(0, 80);
  const email = b.email === undefined ? undefined : String(b.email).trim().toLowerCase().slice(0, 120);
  if (name !== undefined && !name) return Response.json({ error: "Enter your name." }, { status: 400 });
  if (email && !EMAIL_RE.test(email)) return Response.json({ error: "Enter a valid email address." }, { status: 400 });

  let firstEmail = false;
  const res = await tx((db) => {
    const c = db.customers.find((x) => x.id === me.id);
    if (!c) return { error: "Account not found.", status: 404 };
    if (email !== undefined && email !== c.email) {
      // an email that already belongs to another account can't be taken over
      if (email && db.customers.some((x) => x.id !== c.id && x.email === email))
        return { error: "That email is already used by another account. Sign in with it instead.", status: 409 };
      // password accounts sign in with their email, so they must keep one
      if (!email && c.passwordHash) return { error: "Your account signs in with this email, so it can't be removed.", status: 400 };
      firstEmail = !c.email && !!email;
      c.email = email;
    }
    if (name !== undefined) c.name = name;
    return { customer: c };
  }, ["customers"]);
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  // first email added to a mobile-number account: send the welcome email now
  if (firstEmail) void notifyAccount("welcome", res.customer, "phone");
  return Response.json({ customer: toPublic(res.customer) });
}
