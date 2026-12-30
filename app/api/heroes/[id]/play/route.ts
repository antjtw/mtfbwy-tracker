import { NextResponse } from "next/server";
import { accessFor } from "@/lib/accounts/heroAccess";
import { buildSheet, keysToClear } from "@/lib/hero/sheet";
import { logHeroEvent, portraitOf } from "@/lib/groups/feed";

export const dynamic = "force-dynamic";

/** Spends or restores a once-per ability or a use: { key, value }, or clears a rest's worth: { rest: "short" | "full" } */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const store = access.store;
  const hero = await store.hero(id);
  if (!hero) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const sheet = buildSheet(hero, await store.cards());
  const body = (await req.json().catch(() => ({}))) as { key?: unknown; value?: unknown; rest?: unknown; quiet?: unknown };
  const before = { ...(hero.play?.used ?? {}) };
  const used = { ...before };

  if (body.rest === "short" || body.rest === "full") {
    for (const k of keysToClear(sheet, body.rest)) delete used[k];
    for (const k of Object.keys(used)) if (k.startsWith("state:")) delete used[k]; // a rest ends Fury and every other state
  } else if (typeof body.key === "string" && /^state:[a-z]+(?:[:-][a-z]+)*$/.test(body.key) && (body.value === 0 || body.value === 1)) {
    // A state the Hero is in right now, such as Fury: on or off, and only the player ends it
    if (body.value === 0) delete used[body.key];
    else used[body.key] = 1;
  } else if (typeof body.key === "string" && Number.isInteger(body.value)) {
    const ability = sheet.abilities.find((a) => `ability:${a.key}` === body.key && a.per);
    const resource = sheet.resources.find((r) => r.key === body.key && r.spendable);
    const max = ability ? (ability.uses ?? 1) : resource ? resource.count : 0;
    if (!ability && !resource) return NextResponse.json({ error: "unknown_key" }, { status: 400 });
    const v = Math.max(0, Math.min(max, body.value as number));
    if (v === 0) delete used[body.key];
    else used[body.key] = v;
  } else return NextResponse.json({ error: "invalid" }, { status: 400 });

  try {
    await store.saveHero(id, { ...hero, play: { ...(hero.play ?? {}), used } });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  // Tell the adventure's feed: Fury beginning or ending, and a limited feature used. A use that belongs to a roll is sent quiet.
  if (access.userId) {
    const ch = await store.character(id).catch(() => null);
    if (ch) {
      const who = { heroId: id, owner: access.userId, name: ch.name, avatar: portraitOf(hero.identity?.portrait) };
      const key = typeof body.key === "string" ? body.key : "";
      if (body.rest && before["state:fury"]) await logHeroEvent(who, { kind: "fury_ends", why: "rest" });
      else if (key === "state:fury" && body.value === 1 && !before[key]) await logHeroEvent(who, { kind: "fury_begins" });
      else if (key === "state:fury" && body.value === 0 && before[key]) await logHeroEvent(who, { kind: "fury_ends", why: "chose" });
      else if (key.startsWith("ability:") && body.quiet !== true && (used[key] ?? 0) > (before[key] ?? 0)) {
        const ability = sheet.abilities.find((a) => `ability:${a.key}` === key && a.per);
        if (ability) await logHeroEvent(who, { kind: "feature_used", feature: ability.name, left: Math.max(0, (ability.uses ?? 1) - (used[key] ?? 0)) });
      }
    }
  }
  return NextResponse.json({ used });
}

