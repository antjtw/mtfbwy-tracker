import type { SupabaseClient } from "@supabase/supabase-js";
import { PROVIDERS, isProvider } from "./oauth";

export interface SignInMethod {
  provider: string;
  label: string;
  /** What to show beside it: the address or name the service gave us */
  detail: string;
}

/** The ways the signed-in person can sign in: email and password, and any connected service */
export async function signInMethods(sb: SupabaseClient): Promise<SignInMethod[]> {
  const { data } = await sb.auth.getUserIdentities();
  return (data?.identities ?? []).map((i) => {
    const d = (i.identity_data ?? {}) as Record<string, unknown>;
    const detail = [d.full_name ?? d.name ?? d.user_name, d.email].filter((x): x is string => typeof x === "string" && !!x).join(" · ");
    return { provider: i.provider, label: i.provider === "email" ? "Email and password" : isProvider(i.provider) ? PROVIDERS[i.provider].label : i.provider, detail };
  });
}
