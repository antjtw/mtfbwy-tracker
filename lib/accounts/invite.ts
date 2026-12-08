/**
 * Closed beta: when BETA_INVITE_CODES is set (comma separated), signing up needs one of those codes. Unset means sign-up is open.
 * Codes are compared ignoring case and surrounding spaces. Take the setting away and anyone can sign up again.
 */
export function inviteCodes(raw: string | undefined = process.env.BETA_INVITE_CODES): string[] {
  return (raw ?? "").split(",").map((c) => c.trim().toLowerCase()).filter(Boolean);
}

export const inviteRequired = (raw?: string) => inviteCodes(raw).length > 0;

export function inviteOk(code: string, raw?: string): boolean {
  const codes = inviteCodes(raw);
  if (!codes.length) return true;
  return codes.includes(code.trim().toLowerCase());
}
