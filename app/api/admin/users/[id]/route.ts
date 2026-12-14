import { NextResponse } from "next/server";
import { adminClient } from "@/lib/accounts/clients";
import { getUser, updateProfile, type ProfilePatch } from "@/lib/accounts/admin";
import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { emailProblem, usernameProblem } from "@/lib/accounts/rules";
import { isEnvAdmin } from "@/lib/accounts/roles";
import { requireAdmin } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Admin only: change someone's username, email, status or admin flag: { username?, email?, status?, isAdmin? } */
export async function PATCH(req: Request, { params }: Ctx) {
  const off = notConfigured();
  if (off) return off;
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await params;
  const target = await getUser(id);
  if (!target) return json({ error: "not_found" }, 404);
  const body = await readBody(req);

  const patch: ProfilePatch = {};
  const fields: Record<string, string> = {};

  if (typeof body.username === "string" && body.username.trim() !== (target.username ?? "")) {
    const problem = usernameProblem(body.username);
    if (problem) fields.username = problem;
    else patch.username = body.username.trim();
  }
  if (body.status === "active" || body.status === "suspended") {
    if (body.status === "suspended" && id === admin.userId) fields.status = "You can’t suspend your own account";
    else patch.status = body.status;
  }
  if (typeof body.isAdmin === "boolean") {
    if (!body.isAdmin && id === admin.userId) fields.isAdmin = "You can’t remove your own admin access";
    else if (!body.isAdmin && isEnvAdmin(target.email)) fields.isAdmin = "This person is an admin through the server settings, so it can’t be removed here";
    else patch.is_admin = body.isAdmin;
  }
  let newEmail: string | null = null;
  if (typeof body.email === "string" && body.email.trim().toLowerCase() !== target.email.toLowerCase()) {
    const problem = emailProblem(body.email);
    if (problem) fields.email = problem;
    else newEmail = body.email.trim();
  }
  if (Object.keys(fields).length) return json({ error: "validation", fields }, 400);

  if (newEmail) {
    const { error } = await adminClient().auth.admin.updateUserById(id, { email: newEmail, email_confirm: true });
    if (error) {
      console.error("admin email change failed", error.status, error.message);
      return json({ error: "validation", fields: { email: /already|registered|exists/i.test(error.message) ? "Another account already uses that email" : "We couldn’t change that email" } }, 400);
    }
  }
  if (Object.keys(patch).length) {
    const result = await updateProfile(id, patch);
    if (result === "username_taken") return json({ error: "validation", fields: { username: "This username is already in use" } }, 400);
    if (result === "no_user") return json({ error: "not_found" }, 404);
  }
  return json({ ok: true, user: await getUser(id) });
}
