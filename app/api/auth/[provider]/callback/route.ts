import { cookies } from "next/headers";
import { startSession } from "@/lib/customer-auth";
import { OAUTH_COOKIE, customerForProfile, fetchProfile, safeNext, type Provider } from "@/lib/social-auth";
import { notifyAccount } from "@/lib/account-email";
import { siteUrl } from "@/lib/order-email";

/** Google / Facebook send the shopper back here after they approve */
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const url = new URL(req.url);
  const jar = await cookies();
  const saved = (() => {
    try {
      return JSON.parse(jar.get(OAUTH_COOKIE)?.value ?? "") as { state: string; next: string; provider: string };
    } catch {
      return null;
    }
  })();
  jar.delete(OAUTH_COOKIE);
  const fail = (msg: string) => Response.redirect(`${siteUrl()}/account?error=${encodeURIComponent(msg)}`, 302);

  if (url.searchParams.get("error")) return fail("Sign-in was cancelled.");
  const code = url.searchParams.get("code");
  if (!saved || saved.provider !== provider || !code || url.searchParams.get("state") !== saved.state)
    return fail("That sign-in link has expired. Please try again.");

  try {
    const profile = await fetchProfile(provider as Provider, code);
    const { customer, isNew } = await customerForProfile(profile);
    await startSession(customer.id);
    void notifyAccount(isNew ? "welcome" : "signin", customer, provider as Provider, req.headers.get("user-agent"));
    return Response.redirect(`${siteUrl()}${safeNext(saved.next)}`, 302);
  } catch (e) {
    console.error(`[sign-in] ${provider} failed`, e);
    return fail("We couldn't sign you in. Please try again.");
  }
}
