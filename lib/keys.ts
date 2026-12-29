import { getStoredSecret, setStoredSecret } from "@/lib/content";

/**
 * Keys the store owner can set in Admin → Settings → Payment & email keys.
 * A value saved there is used first; otherwise the hosting panel's
 * environment variable of the same name is used.
 */
export const KEY_FIELDS = [
  { name: "RAZORPAY_KEY_ID", group: "razorpay", label: "Razorpay Key ID", secret: false, hint: "Starts with rzp_live_ (or rzp_test_ for testing)" },
  { name: "RAZORPAY_KEY_SECRET", group: "razorpay", label: "Razorpay Key Secret", secret: true, hint: "Shown once in Razorpay when you generate the key" },
  { name: "RAZORPAY_WEBHOOK_SECRET", group: "razorpay", label: "Razorpay Webhook Secret", secret: true, hint: "The secret you typed when creating the webhook (not the web address)" },
  { name: "SMTP_HOST", group: "email", label: "SMTP host", secret: false, hint: "e.g. smtp.hostinger.com or smtp.gmail.com" },
  { name: "SMTP_PORT", group: "email", label: "SMTP port", secret: false, hint: "465 (SSL) or 587" },
  { name: "SMTP_USER", group: "email", label: "SMTP user name", secret: false, hint: "Usually the full email address" },
  { name: "SMTP_PASS", group: "email", label: "SMTP password", secret: true, hint: "The mailbox password or app password" },
  { name: "MAIL_FROM", group: "email", label: "Send emails from", secret: false, hint: "e.g. EVERSELL <eversell@greensparrows.com>" },
] as const;

export type KeyName = (typeof KEY_FIELDS)[number]["name"];
const NAMES = new Set<string>(KEY_FIELDS.map((f) => f.name));
export const isKeyName = (n: string): n is KeyName => NAMES.has(n);

const dbName = (n: KeyName) => `cfg_${n}`;
const MAX_LEN = 250;

// read the database at most every few seconds; a save clears this at once
let cache: { at: number; values: Partial<Record<KeyName, string>> } | null = null;
const CACHE_MS = 10_000;

async function saved(): Promise<Partial<Record<KeyName, string>>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.values;
  const values: Partial<Record<KeyName, string>> = {};
  await Promise.all(
    KEY_FIELDS.map(async (f) => {
      const v = await getStoredSecret(dbName(f.name)).catch(() => null);
      if (v) values[f.name] = v;
    })
  );
  cache = { at: Date.now(), values };
  return values;
}

/** The value to use: saved in admin, else the hosting environment variable. */
export async function keyValue(name: KeyName): Promise<string | undefined> {
  const v = (await saved())[name];
  return v || process.env[name] || undefined;
}

export interface KeyStatus {
  name: KeyName;
  /** where the value in use comes from */
  source: "admin" | "hosting" | "none";
  /** full value for non-secret keys, only the last 4 characters for secrets */
  preview: string;
}

export async function keyStatus(): Promise<KeyStatus[]> {
  const db = await saved();
  return KEY_FIELDS.map((f) => {
    const v = db[f.name] || process.env[f.name] || "";
    const source = db[f.name] ? "admin" : process.env[f.name] ? "hosting" : "none";
    const preview = !v ? "" : f.secret ? `••••${v.slice(-4)}` : v;
    return { name: f.name, source, preview };
  });
}

/** Save (value) or remove (null, falls back to hosting) one key. */
export async function saveKey(name: KeyName, value: string | null) {
  const clean = value === null ? null : value.trim();
  if (clean !== null && (!clean || clean.length > MAX_LEN || /[\r\n]/.test(clean))) throw new Error("bad value");
  await setStoredSecret(dbName(name), clean);
  cache = null;
}
