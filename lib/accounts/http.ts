import { NextResponse } from "next/server";
import { accountsConfigured } from "./clients";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

/** Returns a response when accounts aren't switched on for this deployment, otherwise null */
export function notConfigured() {
  return accountsConfigured() ? null : json({ error: "not_configured", message: "Accounts aren’t switched on for this deployment yet." }, 503);
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const b = await req.json().catch(() => null);
  return b && typeof b === "object" ? (b as Record<string, unknown>) : {};
}

export const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");

export const THROTTLED = { error: "throttled", message: "Too many tries. Wait a few minutes and try again." };
export const BAD_LOGIN = { error: "invalid_login", message: "The username or password you entered is incorrect. Please try again or reset your password." };
