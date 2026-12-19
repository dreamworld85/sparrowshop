import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { tx } from "@/lib/content";
import { siteUrl } from "@/lib/order-email";
import type { Customer } from "@/data/orders";

/* ------------------------------------------------------------------ */
/* Which sign-in options are set up (.env.local)                       */
/* ------------------------------------------------------------------ */

export type Provider = "google" | "facebook";
export type SmsProvider = "msg91" | "twilio" | "fast2sms" | "test" | null;

export function authProviders() {
  const sms: SmsProvider = process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID
    ? "msg91"
    : process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM
      ? "twilio"
      : process.env.FAST2SMS_API_KEY
        ? "fast2sms"
        : process.env.NODE_ENV !== "production"
          ? "test" // while building the shop: the code is shown on screen instead of sent
          : null;
  return {
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    facebook: !!(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
    sms,
  };
}

export const redirectUri = (p: Provider) => `${siteUrl()}/api/auth/${p}/callback`;

/** Only same-site paths are allowed as the place to land after signing in */
export const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?!\/)[\w\-./?=&%#]*$/.test(n) ? n : "/account");

export const OAUTH_COOKIE = "aura_oauth";

export function authorizeUrl(p: Provider, state: string) {
  if (p === "google") {
    const q = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: redirectUri(p),
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
  }
  const q = new URLSearchParams({ client_id: process.env.FACEBOOK_APP_ID!, redirect_uri: redirectUri(p), state, scope: "email,public_profile", response_type: "code" });
  return `https://www.facebook.com/v19.0/dialog/oauth?${q}`;
}

export interface Profile {
  provider: Provider;
  id: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

async function getJson(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) throw new Error(data?.error_description || data?.error?.message || data?.error || `HTTP ${res.status}`);
  return data;
}

/** Swaps the one-time code from Google/Facebook for the person's name and email */
export async function fetchProfile(p: Provider, code: string): Promise<Profile> {
  if (p === "google") {
    const tok = await getJson("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri(p),
        grant_type: "authorization_code",
      }),
    });
    const u = await getJson("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${tok.access_token}` } });
    return { provider: p, id: String(u.sub), email: String(u.email ?? "").toLowerCase(), emailVerified: u.email_verified === true, name: String(u.name ?? "") };
  }
  const q = new URLSearchParams({ client_id: process.env.FACEBOOK_APP_ID!, client_secret: process.env.FACEBOOK_APP_SECRET!, redirect_uri: redirectUri(p), code });
  const tok = await getJson(`https://graph.facebook.com/v19.0/oauth/access_token?${q}`);
  const u = await getJson(`https://graph.facebook.com/me?${new URLSearchParams({ fields: "id,name,email", access_token: tok.access_token })}`);
  // Facebook only shares an email the person has confirmed with them
  return { provider: p, id: String(u.id), email: String(u.email ?? "").toLowerCase(), emailVerified: !!u.email, name: String(u.name ?? "") };
}

/** Finds the customer for a Google/Facebook profile — by that account, then by email — or creates one */
export function customerForProfile(pr: Profile) {
  return tx((db) => {
    let isNew = false;
    let c = db.customers.find((x) => x.providers?.[pr.provider] === pr.id);
    if (!c && pr.email && pr.emailVerified) {
      c = db.customers.find((x) => x.email === pr.email);
      if (c) c.providers = { ...(c.providers ?? {}), [pr.provider]: pr.id };
    }
    if (!c) {
      c = {
        id: "c_" + randomBytes(8).toString("hex"),
        name: pr.name.slice(0, 80) || "Customer",
        email: pr.emailVerified ? pr.email.slice(0, 120) : "",
        phone: "",
        passwordHash: "",
        addresses: [],
        createdAt: Date.now(),
        providers: { [pr.provider]: pr.id },
      } satisfies Customer;
      db.customers.push(c);
      isNew = true;
    }
    return { customer: c, isNew };
  }, ["customers"]);
}

/* ------------------------------------------------------------------ */
/* Mobile number one-time passwords                                    */
/* ------------------------------------------------------------------ */

interface Otp {
  hash: string;
  exp: number;
  tries: number;
  sentAt: number[];
}
const g = globalThis as unknown as { __auraOtp?: Map<string, Otp> };
const otps: Map<string, Otp> = (g.__auraOtp ??= new Map<string, Otp>());
const hashCode = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}`).digest("hex");

export class OtpError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Creates a code for the number and sends it. Returns the code only in test mode. */
export async function sendOtp(phone: string): Promise<{ testCode?: string }> {
  const sms = authProviders().sms;
  if (!sms) throw new OtpError("Mobile sign-in isn't set up yet.", 503);
  const now = Date.now();
  const prev = otps.get(phone);
  const recent = (prev?.sentAt ?? []).filter((t) => now - t < 3600_000);
  if (recent.length && now - recent[recent.length - 1] < 30_000) throw new OtpError("Please wait 30 seconds before asking for another code.", 429);
  if (recent.length >= 5) throw new OtpError("Too many codes for this number. Try again in an hour.", 429);

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  otps.set(phone, { hash: hashCode(phone, code), exp: now + 5 * 60_000, tries: 0, sentAt: [...recent, now] });
  const msg = `${code} is your sign-in code for ${process.env.SMS_BRAND || "AURA"}. It expires in 5 minutes. Don't share it with anyone.`;

  if (sms === "test") {
    console.info(`[sign-in] Test mode: the code for ${phone} is ${code}`);
    return { testCode: code };
  }
  try {
    if (sms === "msg91") {
      const q = new URLSearchParams({ template_id: process.env.MSG91_TEMPLATE_ID!, mobile: `91${phone}`, otp: code });
      await getJson(`https://control.msg91.com/api/v5/otp?${q}`, { method: "POST", headers: { authkey: process.env.MSG91_AUTH_KEY!, "content-type": "application/json" }, body: "{}" });
    } else if (sms === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID!;
      await getJson(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: { authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ To: `+91${phone}`, From: process.env.TWILIO_FROM!, Body: msg }),
      });
    } else if (sms === "fast2sms") {
      await getJson("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: { authorization: process.env.FAST2SMS_API_KEY!, "content-type": "application/json" },
        body: JSON.stringify({ route: "otp", variables_values: code, numbers: phone }),
      });
    }
  } catch (e) {
    otps.delete(phone);
    console.error("[sign-in] SMS failed", e);
    throw new OtpError("Couldn't send the code. Please try again in a moment.", 502);
  }
  return {};
}

/** Checks a code; true once, then it's used up */
export function checkOtp(phone: string, code: string) {
  const o = otps.get(phone);
  if (!o || o.exp < Date.now()) throw new OtpError("That code has expired. Ask for a new one.");
  if (o.tries >= 5) throw new OtpError("Too many wrong tries. Ask for a new code.", 429);
  o.tries++;
  const a = Buffer.from(hashCode(phone, code.trim()));
  const b = Buffer.from(o.hash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new OtpError("That code isn't right. Check the SMS and try again.");
  otps.set(phone, { ...o, exp: 0 });
  return true;
}

/** The customer for a verified mobile number, created if new */
export function customerForPhone(phone: string) {
  return tx((db) => {
    let c = db.customers.find((x) => x.phone === phone && x.phoneVerified) ?? db.customers.find((x) => x.phone === phone);
    let isNew = false;
    if (c) c.phoneVerified = true;
    else {
      isNew = true;
      c = { id: "c_" + randomBytes(8).toString("hex"), name: "", email: "", phone, passwordHash: "", addresses: [], createdAt: Date.now(), phoneVerified: true } satisfies Customer;
      db.customers.push(c);
    }
    return { customer: c, isNew };
  }, ["customers"]);
}
