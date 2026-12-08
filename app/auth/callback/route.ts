import { NextResponse } from "next/server";
import { authClient, accountsConfigured } from "@/lib/accounts/clients";
import { safeNext } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";

/**
 * Where emailed links land. Supabase adds ?code=...; we trade it for a session, then:
 * - flow=verify: sign out again and go to Log in with a "verified" banner (the design's flow)
 * - flow=reset: stay signed in briefly and go to the new-password form
 * Anything wrong (expired, already used) goes back to the relevant form with a flag the page words kindly.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const flow = url.searchParams.get("flow") === "reset" ? "reset" : "verify";
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const fail = NextResponse.redirect(new URL(flow === "reset" ? "/forgot-password?expired=1" : "/log-in?link=invalid", url.origin));
  if (!accountsConfigured() || (!code && !tokenHash)) return fail;
  const sb = await authClient();
  // The email link carries a token hash (works from any browser or device, and for resets an admin starts), or the older ?code= form
  const { error } = tokenHash
    ? await sb.auth.verifyOtp({ token_hash: tokenHash, type: flow === "reset" ? "recovery" : "signup" })
    : await sb.auth.exchangeCodeForSession(code!);
  if (error) return fail;
  if (flow === "reset") return NextResponse.redirect(new URL("/new-password", url.origin));
  await sb.auth.signOut();
  const next = safeNext(url.searchParams.get("next"), "");
  return NextResponse.redirect(new URL(`/log-in?verified=1${next ? `&next=${encodeURIComponent(next)}` : ""}`, url.origin));
}
