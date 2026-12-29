import { timingSafeEqual } from "crypto";
import { requireAdmin } from "@/lib/require-admin";
import { adminPassword, usingDefaultPassword } from "@/lib/auth";
import { KEY_FIELDS, isKeyName, keyStatus, saveKey } from "@/lib/keys";

/** Which keys are set and where from. Secret values are never sent back, only their last 4 characters. */
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return Response.json({ keys: await keyStatus() });
}

const samePassword = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Save or remove keys. Body: { password, values: { NAME: "new value" | null } }.
 * null removes the saved value, so the hosting panel's value is used again.
 */
export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { password?: unknown; values?: Record<string, unknown> };

  // slows down guessing, like the login page
  await new Promise((r) => setTimeout(r, 400));
  if (usingDefaultPassword())
    return Response.json({ error: "Set your own ADMIN_PASSWORD in Hostinger before saving keys here." }, { status: 403 });
  if (typeof b.password !== "string" || !samePassword(b.password.trim(), adminPassword()))
    return Response.json({ error: "That admin password isn't right." }, { status: 401 });

  const entries = Object.entries(b.values && typeof b.values === "object" ? b.values : {});
  if (!entries.length) return Response.json({ error: "Nothing to save." }, { status: 400 });

  for (const [name, raw] of entries) {
    if (!isKeyName(name)) return Response.json({ error: `Unknown key ${name}.` }, { status: 400 });
    if (raw !== null && typeof raw !== "string") return Response.json({ error: `${name} must be text.` }, { status: 400 });
    const v = typeof raw === "string" ? raw.trim() : null;
    if (v === "") return Response.json({ error: `${name} is empty.` }, { status: 400 });
    if (v && (v.length > 250 || /[\r\n]/.test(v))) return Response.json({ error: `${name} is too long or has line breaks.` }, { status: 400 });
    if (v && name === "RAZORPAY_KEY_ID" && !/^rzp_(live|test)_[A-Za-z0-9]+$/.test(v))
      return Response.json({ error: "The Razorpay Key ID should start with rzp_live_ or rzp_test_." }, { status: 400 });
    if (v && name === "RAZORPAY_WEBHOOK_SECRET" && /^https?:\/\//i.test(v))
      return Response.json({ error: "The webhook secret is the password you typed in Razorpay, not the web address." }, { status: 400 });
    if (v && name === "SMTP_PORT" && !/^\d{2,5}$/.test(v)) return Response.json({ error: "The SMTP port should be a number like 465." }, { status: 400 });
  }
  for (const [name, raw] of entries) await saveKey(name as (typeof KEY_FIELDS)[number]["name"], raw === null ? null : String(raw));
  return Response.json({ keys: await keyStatus() });
}
