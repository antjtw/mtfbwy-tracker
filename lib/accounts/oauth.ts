/**
 * Sign in with another service. Each provider is switched on in Supabase (Authentication, Providers) and then listed in the
 * OAUTH_PROVIDERS setting here, e.g. "google,discord". A provider that isn't listed shows no button, so nothing half-working is ever shown.
 */
export const PROVIDERS = {
  google: { label: "Google", scopes: undefined },
  // Identity and email only: guilds and bots are a separate, later "Connect a Discord server" step
  discord: { label: "Discord", scopes: "identify email" },
} as const;

export type Provider = keyof typeof PROVIDERS;

export const isProvider = (v: unknown): v is Provider => typeof v === "string" && v in PROVIDERS;

export function enabledProviders(raw: string | undefined = process.env.OAUTH_PROVIDERS): Provider[] {
  return (raw ?? "")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(isProvider);
}
