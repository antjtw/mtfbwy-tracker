import { NextResponse } from "next/server";
import { getUser } from "@/lib/accounts/admin";
import { adminClient, anonClient } from "@/lib/accounts/clients";
import { json, notConfigured, THROTTLED } from "@/lib/accounts/http";
import { tooMany } from "@/lib/accounts/rateLimit";
import { requireAdmin } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

/** Admin only: email this person a password reset link, as if they had asked for one themselves */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const off = notConfigured();
  if (off) return off;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (tooMany(`admin-reset:${admin.userId}`, 30)) return json(THROTTLED, 429);
  const { id } = await params;
  const target = await getUser(id);
  if (!target) return json({ error: "not_found" }, 404);
  // The address comes from the account itself, never from the request
  const { data } = await adminClient().auth.admin.getUserById(id);
  const email = data.user?.email;
  if (!email) return json({ error: "not_found" }, 404);
  const { error } = await anonClient().auth.resetPasswordForEmail(email, { redirectTo: `${new URL(req.url).origin}/auth/callback?flow=reset` });
  if (error) {
    console.error("admin reset email failed", error.status, error.message);
    return json({ error: "send_failed", message: "We couldn’t send that email. Try again in a moment." }, 502);
  }
  return json({ ok: true });
}
