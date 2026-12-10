import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { HERO_PREFIX, ownedHeroStore } from "@/lib/accounts/heroStore";
import { notConfigured } from "@/lib/accounts/http";
import { packsFor } from "@/lib/accounts/packsFor";
import { getAccount } from "@/lib/accounts/session";
import { packProblems, speciesAllowed } from "@/lib/hero/packs";
import { computeHero } from "@/lib/hero/engine";
import { applyEquipment } from "@/lib/hero/applyEquipment";
import { startingLevelProblems } from "@/lib/hero/startingLevels";
import { sanitizeTier0 } from "@/lib/hero/powers";
import { sanitizeHero } from "@/lib/hero/sanitize";
import { characterFromHero } from "@/lib/hero/toCharacter";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const MAX_HEROES = 100;

/** Creates a Hero for the signed-in account: { hero } */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "unauthorised" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { hero?: unknown };
  const clean = sanitizeHero(body.hero);
  const tiered = clean && sanitizeTier0(clean, await getStore().cards());
  const hero = tiered && applyEquipment(tiered);
  const levelProblems = hero ? startingLevelProblems(hero, await getStore().cards()) : [];
  if (levelProblems.length) return NextResponse.json({ error: "incomplete", issues: levelProblems.map((message) => ({ code: "level", message })) }, { status: 400 });
  if (!hero) return NextResponse.json({ error: "invalid_hero" }, { status: 400 });
  if (!speciesAllowed(hero.species.id, await packsFor(account.userId))) return NextResponse.json({ error: "pack_not_enabled", issues: [{ message: "That species comes from a content pack your account doesn’t have yet" }] }, { status: 400 });
  const packIssues = packProblems(hero, await packsFor(account.userId));
  if (packIssues.length) return NextResponse.json({ error: "pack_not_enabled", issues: packIssues.map((message) => ({ message })) }, { status: 400 });
  const issues = computeHero(hero).issues;
  if (!hero.identity.name) issues.push({ code: "missing", message: "Give your Hero a name" });
  if (issues.length) return NextResponse.json({ error: "incomplete", issues }, { status: 400 });

  const mine = ownedHeroStore(account.userId);
  try {
    if ((await mine.list()).length >= MAX_HEROES) return NextResponse.json({ error: "too_many", issues: [{ message: `You can keep up to ${MAX_HEROES} Heroes` }] }, { status: 400 });
    const character = { ...characterFromHero(hero, account.userId, new Set(), 0, ""), id: `${HERO_PREFIX}${randomUUID()}` };
    await mine.createHero(hero, character);
    return NextResponse.json({ id: character.id }, { status: 201 });
  } catch (e) {
    console.error("create hero failed", (e as Error).message);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
