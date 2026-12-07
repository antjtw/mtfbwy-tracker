/** Field rules for accounts. The same checks run in the browser (for helpful messages) and on the server (for real). */

export const PASSWORD_RULES = ["At least 8 characters", "At least one number", "At least one uppercase letter"] as const;

export function passwordProblems(password: string): string[] {
  const out: string[] = [];
  if (password.length < 8) out.push(PASSWORD_RULES[0]);
  if (!/[0-9]/.test(password)) out.push(PASSWORD_RULES[1]);
  if (!/[A-Z]/.test(password)) out.push(PASSWORD_RULES[2]);
  return out;
}

/** One sentence naming only what is missing: "You must enter a password with at least 8 characters and one number" */
export function passwordMessage(password: string): string | null {
  const parts: string[] = [];
  if (password.length < 8) parts.push("at least 8 characters");
  if (!/[0-9]/.test(password)) parts.push("one number");
  if (!/[A-Z]/.test(password)) parts.push("one uppercase letter");
  if (!parts.length) return null;
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `You must enter a password with ${list}`;
}

export const USERNAME_HINT = "3 to 20 characters: letters, numbers and underscores";

export function normaliseUsername(raw: string): string {
  return raw.trim();
}

export function usernameProblem(raw: string): string | null {
  const u = normaliseUsername(raw);
  if (!u) return "Enter a username";
  if (!/^[A-Za-z0-9_]{3,20}$/.test(u)) return `Use ${USERNAME_HINT}`;
  return null;
}

export function emailProblem(raw: string): string | null {
  const e = raw.trim();
  if (!e) return "Enter your email address";
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return "Enter a valid email address";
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
