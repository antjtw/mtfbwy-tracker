import { NextResponse } from "next/server";
import { accountsConfigured, authClient } from "@/lib/accounts/clients";
import { enabledProviders, isProvider, PROVIDERS } from "@/lib/accounts/oauth";
import { clientKey, tooMany } from "@/lib/accounts/rateLimit";
import { safeNext } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/**
 * Starts signing in (or, with ?link=1, connecting another service to the signed-in account) and sends the browser to the provider.
 * The provider sends them back to /auth/callback, which finishes the job.
 */
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const url = new URL(req.url);
  const { provider } = await params;
  const linking = url.searchParams.get("link") === "1";
  const back = (to: string) => NextResponse.redirect(new URL(to, url.origin));
  const failTo = linking ? "/account?link=failed" : "/log-in?social=failed";
  if (!accountsConfigured() || !isProvider(provider) || !enabledProviders().includes(provider)) return back(failTo);
  if (tooMany(clientKey(req, "oauth"), 20)) return back(failTo);

  const next = safeNext(url.searchParams.get("next"), "");
  const redirectTo = `${url.origin}/auth/callback?flow=${linking ? "link" : "oauth"}${next ? `&next=${encodeURIComponent(next)}` : ""}`;
  const options = { redirectTo, scopes: PROVIDERS[provider].scopes };
  const sb = await authClient();
  if (linking) {
    // Connecting needs a signed-in account to attach to
    const { data: me } = await sb.auth.getUser();
    if (!me.user) return back(`/log-in?next=${encodeURIComponent("/account")}`);
    const { data, error } = await sb.auth.linkIdentity({ provider, options });
    if (error || !data?.url) return back(failTo);
    return NextResponse.redirect(data.url);
  }
  const { data, error } = await sb.auth.signInWithOAuth({ provider, options });
  if (error || !data?.url) return back(failTo);
  return NextResponse.redirect(data.url);
}
