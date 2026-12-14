import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { accountsConfigured, authClient } from "./clients";
import { profileFor, type Profile } from "./db";
import { isAdmin } from "./roles";

export interface Account {
  userId: string;
  email: string;
  profile: Profile | null;
  /** Signed in, and we could read their profile, and there is none: they still have to choose a username */
  needsUsername: boolean;
  isAdmin: boolean;
}

/** The signed-in account, checked with Supabase (not just read from the cookie), or null */
// Cached for the length of a request: the header, the layout and the page all ask
export const getAccount = cache(async (): Promise<Account | null> => {
  if (!accountsConfigured()) return null;
  try {
    const sb = await authClient();
    // Checks the token's signature and expiry here, without asking Supabase Auth over the network on every page.
    // A suspended account is still caught below, by the profile's status.
    const { data: claims } = await sb.auth.getClaims();
    const userId = claims?.claims.sub;
    if (!userId) return null;
    // A profile that can't be read (database trouble) shouldn't sign someone out or break the page
    let readable = true;
    const profile = await profileFor(userId).catch((e) => {
      console.error("profile lookup failed", (e as Error).message);
      readable = false;
      return null;
    });
    // A suspended account is treated as signed out everywhere, straight away
    if (profile?.status === "suspended") return null;
    const email = (claims?.claims.email as string | undefined) ?? "";
    return { userId, email, profile, needsUsername: readable && !profile, isAdmin: isAdmin(profile, email) };
  } catch (e) {
    unstable_rethrow(e); // Next uses thrown signals (e.g. "this page reads cookies"); those must not be swallowed
    console.error("account lookup failed", (e as Error).message);
    return null;
  }
});

/** The signed-in account if it is an admin, otherwise null */
export async function requireAdmin(): Promise<Account | null> {
  const account = await getAccount();
  return account?.isAdmin ? account : null;
}
