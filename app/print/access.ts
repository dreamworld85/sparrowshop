import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdmin } from "@/lib/auth";

/** true when the visitor is signed in to the store admin */
export async function adminViewer() {
  const store = await cookies();
  return isAdmin(store.get(ADMIN_COOKIE)?.value);
}

/** "A,B,C" → ["A","B","C"] (max 100, no duplicates) */
export const idList = (v?: string) => [...new Set((v ?? "").split(",").map((s) => decodeURIComponent(s.trim())).filter(Boolean))].slice(0, 100);
