import { adminClient } from "./clients";
import { userIdForUsername } from "./db";
import { identifierKind } from "./rules";

/** Turns what someone typed (a username or an email) into the email Supabase signs in with, or null */
export async function emailFor(identifier: string): Promise<string | null> {
  const kind = identifierKind(identifier);
  if (kind === "empty") return null;
  if (kind === "email") return identifier.trim();
  const id = await userIdForUsername(identifier.trim());
  if (!id) return null;
  const { data } = await adminClient().auth.admin.getUserById(id);
  return data.user?.email ?? null;
}
