import { authClient } from "@/lib/accounts/clients";
import { json, notConfigured } from "@/lib/accounts/http";

export const dynamic = "force-dynamic";

export async function POST() {
  const off = notConfigured();
  if (off) return off;
  await (await authClient()).auth.signOut();
  return json({ ok: true });
}
