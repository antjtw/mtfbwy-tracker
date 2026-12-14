import { usernameBlocked } from "./usernameFilter";

/** Field rules for accounts. The same checks run in the browser (for helpful messages) and on the server (for real). */

export const PASSWORD_RULES = ["At least 8 characters", "At least one number", "At least one uppercase letter"] as const;

export function passwordProblems(password: string): string[] {
  const out: string[] = [];
  if (password.length < 8) out.push(PASSWORD_RULES[0]);
  if (!/[0-9]/.test(password)) out.push(PASSWORD_RULES[1]);
  if (!/[A-Z]/.test(password)) out.push(PASSWORD_RULES[2]);
  return out;
}

/** The password message: empty says to create one; a weak one restates the whole rule, as designed */
export function passwordMessage(password: string): string | null {
  if (!password) return "You must create a password";
  if (!passwordProblems(password).length) return null;
  return "Use at least 8 characters, including one number and one uppercase letter.";
}

export const USERNAME_HINT = "3 to 20 characters: letters, numbers, dots, hyphens and underscores";

export function normaliseUsername(raw: string): string {
  return raw.trim();
}

export function usernameProblem(raw: string): string | null {
  const u = normaliseUsername(raw);
  if (!u) return "You must choose a username";
  // Dots and hyphens are allowed, but not at either end
  if (!/^(?![.-])[A-Za-z0-9_.-]{3,20}(?<![.-])$/.test(u)) return `Use ${USERNAME_HINT}, and don’t start or end with a dot or hyphen`;
  // Said the same way for a reserved and an offensive name, so the reason isn't a guide to getting round it
  if (usernameBlocked(u)) return "This username isn’t available";
  return null;
}

export function emailProblem(raw: string): string | null {
  const e = raw.trim();
  if (!e) return "You must enter an email address";
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return "You must enter a valid email address";
  return null;
}

/** Log in and reset accept a username or an email, so the identifier is never held to email-only rules */
export function identifierKind(raw: string): "email" | "username" | "empty" {
  const v = raw.trim();
  if (!v) return "empty";
  return v.includes("@") ? "email" : "username";
}

/** Wording version recorded with the update-emails opt-in, so we know what someone agreed to */
export const EMAIL_UPDATES_VERSION = "2026-12-v1";
export const EMAIL_UPDATES_WORDING = "Email me occasional updates about MTFBWY. I can unsubscribe at any time.";

/** Only same-site relative paths, so a login link can't send someone off to another site */
export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  return raw;
}

/** kk*****el@gmail.com: enough to recognise, not enough to give the address away */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "";
  if (name.length < 5) return `${name[0]}${"*".repeat(Math.max(2, name.length - 1))}@${domain}`;
  return `${name.slice(0, 2)}${"*".repeat(Math.min(name.length - 4, 8))}${name.slice(-2)}@${domain}`;
}
