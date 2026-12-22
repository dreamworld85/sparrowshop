import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE } from "@/lib/auth";

/** The store's main address, e.g. "eversell.in" (from SITE_URL) */
function mainHost() {
  try {
    return new URL(process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").host.toLowerCase();
  } catch {
    return "";
  }
}

/** The address the visitor typed (Hostinger's proxy passes it on in x-forwarded-host) */
function requestHost(req: NextRequest) {
  return (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim().toLowerCase();
}

/**
 * Old addresses (store.greensparrows.com) and www.eversell.in send visitors to the
 * main address with a permanent (301) redirect, keeping the page they asked for.
 * /api/* is never redirected, so payment webhooks and sign-in callbacks that still
 * use an old address keep working.
 */
function redirectToMain(req: NextRequest) {
  const main = mainHost();
  const host = requestHost(req);
  if (!main || !host || host === main) return null;
  const old = host.endsWith("greensparrows.com") || host === `www.${main}`;
  if (!old) return null; // localhost, the temporary hostingersite.com address, etc.
  const { pathname, search } = req.nextUrl;
  return NextResponse.redirect(`https://${main}${pathname}${search}`, 301);
}

/**
 * Quick first gate for /admin: no admin cookie → go to the login page.
 * The real password check happens in app/admin/page.tsx and in every
 * /api/admin route (lib/require-admin.ts), which always read the current
 * ADMIN_PASSWORD — so changing it takes effect without surprises.
 */
function adminGate(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login" || pathname === "/api/admin/login") return NextResponse.next();
  if (req.cookies.get(ADMIN_COOKIE)?.value) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith("/api/")) {
    const moved = redirectToMain(req);
    if (moved) return moved;
  }
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) return adminGate(req);
  return NextResponse.next();
}

export const config = {
  // every page and the admin API; not Next's own files, uploads or other APIs
  matcher: ["/((?!_next/|api/(?!admin)|favicon|icon|apple-icon|robots.txt|sitemap.xml).*)"],
};
