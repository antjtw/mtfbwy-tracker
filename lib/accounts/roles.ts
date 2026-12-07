/** Emails that are always admins, set in the server settings (ADMIN_EMAILS, comma separated). This is also how the first admin exists. */
export function adminEmails(raw: string | undefined = process.env.ADMIN_EMAILS): string[] {
  return (raw ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

export function isEnvAdmin(email: string, raw?: string): boolean {
  return adminEmails(raw).includes(email.trim().toLowerCase());
}

/** An admin by flag on their profile, or by being on the server's list */
export function isAdmin(profile: { is_admin?: boolean } | null, email: string, raw?: string): boolean {
  return !!profile?.is_admin || isEnvAdmin(email, raw);
}
