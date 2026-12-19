import { PHONE_RE, cleanPhone } from "@/data/orders";
import { startSession, toPublic } from "@/lib/customer-auth";
import { notifyAccount } from "@/lib/account-email";
import { OtpError, checkOtp, customerForPhone } from "@/lib/social-auth";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { phone?: string; code?: string };
  const phone = cleanPhone(b.phone ?? "");
  if (!PHONE_RE.test(phone) || !/^\d{6}$/.test((b.code ?? "").trim())) return Response.json({ error: "Enter the 6-digit code." }, { status: 400 });
  try {
    checkOtp(phone, b.code!);
  } catch (e) {
    if (e instanceof OtpError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const { customer, isNew } = await customerForPhone(phone);
  await startSession(customer.id);
  // phone-only accounts have no email yet; they get the welcome email once they add one
  if (!isNew) void notifyAccount("signin", customer, "phone", req.headers.get("user-agent"));
  return Response.json({ customer: toPublic(customer), isNew });
}
