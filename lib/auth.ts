/**
 * Minimal password protection for /admin.
 * Set ADMIN_PASSWORD in .env.local — the fallback below is only for first runs.
 */
export const ADMIN_COOKIE = "aura_admin";
export const DEFAULT_PASSWORD = "aura-admin";

// spaces or a line break copied into the hosting panel by mistake are ignored
const envPassword = () => (process.env.ADMIN_PASSWORD ?? "").trim();
export const adminPassword = () => envPassword() || DEFAULT_PASSWORD;
export const usingDefaultPassword = () => !envPassword();

/** Session token = SHA-256 of the password (+ optional secret). Changing the password logs everyone out. */
export async function adminToken(): Promise<string> {
  const data = new TextEncoder().encode(`aura-admin-v1:${process.env.ADMIN_SECRET ?? ""}:${adminPassword()}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isAdmin(cookieValue: string | undefined): Promise<boolean> {
  if (!cookieValue) return false;
  const expected = await adminToken();
  if (cookieValue.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= cookieValue.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
