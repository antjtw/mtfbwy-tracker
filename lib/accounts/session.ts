import { accountsConfigured, authClient } from "./clients";
import { profileFor, type Profile } from "./db";

export interface Account {
  userId: string;
  email: string;
  profile: Profile | null;
}

/** The signed-in account, checked with Supabase (not just read from the cookie), or null */
export async function getAccount(): Promise<Account | null> {
  if (!accountsConfigured()) return null;
  const sb = await authClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  return { userId: data.user.id, email: data.user.email ?? "", profile: await profileFor(data.user.id) };
}
