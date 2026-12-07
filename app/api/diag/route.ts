import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/*
 * Temporary diagnostic for the v2 previews: which environment and commit is this, and which settings does it have?
 * It reports only yes or no for each variable (never a value). Remove it once previews are working.
 */
export function GET() {
  const set = (k: string) => Boolean(process.env[k]?.trim());
  const codes = (k: string) => (process.env[k] ?? "").split(",").map((s) => s.trim()).filter(Boolean).length;
  return NextResponse.json(
    {
      vercelEnv: process.env.VERCEL_ENV ?? "not on Vercel",
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      has: {
        GM_CODE: set("GM_CODE"),
        PLAYER_CODES: set("PLAYER_CODES"),
        SESSION_SECRET: set("SESSION_SECRET"),
        SUPABASE_URL: set("SUPABASE_URL"),
        SUPABASE_SERVICE_ROLE_KEY: set("SUPABASE_SERVICE_ROLE_KEY"),
        DATABASE_URL: set("DATABASE_URL"),
        NEXT_PUBLIC_CONTACT_EMAIL: set("NEXT_PUBLIC_CONTACT_EMAIL"),
      },
      gmCodes: codes("GM_CODE"),
      playerCodes: codes("PLAYER_CODES"),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
