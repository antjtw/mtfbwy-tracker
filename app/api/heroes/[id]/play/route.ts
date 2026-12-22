import { NextResponse } from "next/server";
import { accessFor, changeHero } from "@/lib/accounts/heroAccess";
import { FOCUS_KEY, MAX_COUNTDOWN, isCountdownKey } from "@/lib/hero/focus";
import { MAX_SHOTS, isAmmoKey } from "@/lib/hero/ammo";
import { MAX_CHARGES, isChargeKey } from "@/lib/hero/charges";
import { MAX_TS, isTargetKey } from "@/lib/hero/targetScore";
import { buildSheet, keysToClear } from "@/lib/hero/sheet";
import type { Hero } from "@/lib/hero/types";

export const dynamic = "force-dynamic";

/** Spends or restores a once-per ability or a use: { key, value }, or clears a rest's worth: { rest: "short" | "full" } */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await accessFor(id);
  if (!access) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const store = access.store;
  const cards = await store.cards();
  const body = (await req.json().catch(() => ({}))) as { key?: unknown; value?: unknown; rest?: unknown };

  const change = (hero: Hero) => {
  const sheet = buildSheet(hero, cards);
  const used = { ...(hero.play?.used ?? {}) };

  if (body.rest === "short" || body.rest === "full") {
    for (const k of keysToClear(sheet, body.rest)) delete used[k];
    for (const k of Object.keys(used)) if (k.startsWith("state:") || isCountdownKey(k) || k.startsWith("timed:") || (body.rest === "full" && isChargeKey(k))) delete used[k]; // charges expire at the next full rest // a rest ends Fury, every other state and every Countdown
  } else if (body.key === FOCUS_KEY && (body.value === 0 || body.value === 1)) {
    // Who holds the Focus: present means the GM does
    if (body.value === 0) delete used[FOCUS_KEY];
    else used[FOCUS_KEY] = 1;
  } else if (typeof body.key === "string" && isCountdownKey(body.key) && Number.isInteger(body.value) && (body.value as number) >= 0 && (body.value as number) <= MAX_COUNTDOWN) {
    if (body.value === 0) delete used[body.key];
    else used[body.key] = body.value as number;
  } else if (typeof body.key === "string" && isChargeKey(body.key) && Number.isInteger(body.value) && (body.value as number) >= 0 && (body.value as number) <= MAX_CHARGES) {
    // Charges, grenades, stims or snares prepared and not yet used
    if (body.value === 0) delete used[body.key];
    else used[body.key] = body.value as number;
  } else if (typeof body.key === "string" && isTargetKey(body.key) && Number.isInteger(body.value) && (body.value as number) >= 0 && (body.value as number) <= MAX_TS) {
    // The Target Score being worked on: its Target, Difficulty and the progress so far
    if (body.value === 0) delete used[body.key];
    else used[body.key] = body.value as number;
  } else if (typeof body.key === "string" && /^timed:[a-z]+$/.test(body.key) && (body.value === 0 || body.value === 1)) {
    // A condition that ends when its own Countdown does
    if (body.value === 0) delete used[body.key];
    else used[body.key] = 1;
  } else if (body.key === "over:paid" && Number.isInteger(body.value) && (body.value as number) >= 0 && (body.value as number) <= 40) {
    // Slots over capacity already paid for in Willpower, or waved through
    if (body.value === 0) delete used[body.key];
    else used[body.key] = body.value as number;
  } else if (typeof body.key === "string" && isAmmoKey(body.key) && Number.isInteger(body.value) && (body.value as number) >= 0 && (body.value as number) <= MAX_SHOTS) {
    // Shots marked on a weapon with a Reload property
    if (body.value === 0) delete used[body.key];
    else used[body.key] = body.value as number;
  } else if (typeof body.key === "string" && /^state:[a-z]+(?:[:-][a-z]+)*$/.test(body.key) && (body.value === 0 || body.value === 1)) {
    // A state the Hero is in right now, such as Fury: on or off, and only the player ends it
    if (body.value === 0) delete used[body.key];
    else used[body.key] = 1;
  } else if (typeof body.key === "string" && Number.isInteger(body.value)) {
    const ability = sheet.abilities.find((a) => `ability:${a.key}` === body.key && a.per);
    const resource = sheet.resources.find((r) => r.key === body.key && r.spendable);
    const max = ability ? (ability.uses ?? 1) : resource ? resource.count : 0;
    if (!ability && !resource) return { error: "unknown_key" };
    const v = Math.max(0, Math.min(max, body.value as number));
    if (v === 0) delete used[body.key];
    else used[body.key] = v;
  } else return { error: "invalid" };

    return { hero: { ...hero, play: { ...(hero.play ?? {}), used } } };
  };

  try {
    const done = await changeHero(access, id, change);
    if (!done) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if ("error" in done) return NextResponse.json({ error: done.error }, { status: 400 });
    return NextResponse.json({ used: done.hero.play?.used ?? {} });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
