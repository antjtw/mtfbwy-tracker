import { NextResponse } from "next/server";
import { authClient, accountsConfigured } from "@/lib/accounts/clients";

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
  const fail = NextResponse.redirect(new URL(flow === "reset" ? "/forgot-password?expired=1" : "/log-in?link=invalid", url.origin));
  if (!accountsConfigured() || !code) return fail;
  const sb = await authClient();
  const { error } = await sb.auth.exchangeCodeForSession(code);
  if (error) return fail;
  if (flow === "reset") return NextResponse.redirect(new URL("/new-password", url.origin));
  await sb.auth.signOut();
  return NextResponse.redirect(new URL("/log-in?verified=1", url.origin));
}
