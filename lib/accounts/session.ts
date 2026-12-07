import { unstable_rethrow } from "next/navigation";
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
  try {
    const sb = await authClient();
    const { data } = await sb.auth.getUser();
    if (!data.user) return null;
    // A profile that can't be read (database trouble) shouldn't sign someone out or break the page
    const profile = await profileFor(data.user.id).catch((e) => {
      console.error("profile lookup failed", (e as Error).message);
      return null;
    });
    return { userId: data.user.id, email: data.user.email ?? "", profile };
  } catch (e) {
    unstable_rethrow(e); // Next uses thrown signals (e.g. "this page reads cookies"); those must not be swallowed
    console.error("account lookup failed", (e as Error).message);
    return null;
  }
}
