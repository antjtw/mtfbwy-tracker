import { NextResponse } from "next/server";
import { authClient, accountsConfigured } from "@/lib/accounts/clients";
import { profileFor } from "@/lib/accounts/db";
import { safeNext } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/**
 * Where emailed links land. Supabase adds ?code=...; we trade it for a session, then:
 * - flow=verify: sign out again and go to Log in with a "verified" banner (the design's flow)
 * - flow=reset: stay signed in briefly and go to the new-password form
 * - flow=oauth: signed in with another service. Someone with no profile yet finishes joining (a username) first
 * - flow=link: another service was connected to the signed-in account; back to the account page
 * Anything wrong (expired, already used) goes back to the relevant form with a flag the page words kindly.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const asked = url.searchParams.get("flow");
  const flow = asked === "reset" || asked === "oauth" || asked === "link" ? asked : "verify";
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const fail = NextResponse.redirect(new URL(flow === "reset" ? "/forgot-password?expired=1" : flow === "oauth" ? "/log-in?social=failed" : flow === "link" ? "/account?link=failed" : "/log-in?link=invalid", url.origin));
  // The service said no: they pressed Cancel, or turned the request down, or it had no email address to give us
  if (url.searchParams.get("error")) {
    const why = `${url.searchParams.get("error_description") ?? ""} ${url.searchParams.get("error_code") ?? ""}`;
    if ((flow === "oauth" || flow === "link") && /email/i.test(why)) return NextResponse.redirect(new URL(flow === "link" ? "/account?link=noemail" : "/log-in?social=noemail", url.origin));
    return fail;
  }
  if (!accountsConfigured() || (!code && !tokenHash)) return fail;
  const sb = await authClient();
  // The email link carries a token hash (works from any browser or device, and for resets an admin starts), or the older ?code= form
  const { error } = tokenHash
    ? await sb.auth.verifyOtp({ token_hash: tokenHash, type: flow === "reset" ? "recovery" : "signup" })
    : await sb.auth.exchangeCodeForSession(code!);
  if (error) {
    // An email link that has run out (or was already used) goes to a page that can send a new one
    if (flow === "verify" && (error.code === "otp_expired" || /expired|invalid/i.test(error.message))) return NextResponse.redirect(new URL("/confirm-email?expired=1", url.origin));
    return fail;
  }
  if (flow === "link") return NextResponse.redirect(new URL("/account?linked=1", url.origin));
  if (flow === "oauth") {
    const next = safeNext(url.searchParams.get("next"), "");
    const { data } = await sb.auth.getUser();
    const profile = data.user ? await profileFor(data.user.id).catch(() => null) : null;
    if (profile?.status === "suspended") {
      await sb.auth.signOut();
      return NextResponse.redirect(new URL("/log-in?suspended=1", url.origin));
    }
    // A first sign-in with a service has no profile yet: choose a username before going on
    if (!profile) return NextResponse.redirect(new URL(`/welcome${next ? `?next=${encodeURIComponent(next)}` : ""}`, url.origin));
    return NextResponse.redirect(new URL(next || "/", url.origin));
  }
  if (flow === "reset") return NextResponse.redirect(new URL("/new-password", url.origin));
  await sb.auth.signOut();
  const next = safeNext(url.searchParams.get("next"), "");
  return NextResponse.redirect(new URL(`/log-in?verified=1${next ? `&next=${encodeURIComponent(next)}` : ""}`, url.origin));
}
