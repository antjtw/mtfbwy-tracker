import type { RollRequest } from "@/components/roller/RollerDrawer";

export type Mods = { advantage: string[]; disadvantage: string[]; effects?: { kind: "advantage" | "disadvantage" | "note"; source: string; text: string; conditional: boolean; state?: string }[] };

/**
 * What the roller is told about a check's Advantage and Disadvantage. Only effects with no condition are added to the roll;
 * conditional ones travel as reminders, because the sheet cannot know whether the situation applies.
 */
export function rollBonuses(mods?: Mods, active: readonly string[] = []): Pick<RollRequest, "advantage" | "disadvantage" | "maybe"> {
  if (!mods) return {};
  if (!mods.effects) return { advantage: mods.advantage, disadvantage: mods.disadvantage };
  // An effect that holds "while in Fury" counts as sure once the Hero is in Fury
  const live = (e: { conditional: boolean; state?: string }) => !e.conditional || (!!e.state && active.includes(e.state));
  const sure = (kind: "advantage" | "disadvantage") => mods.effects!.filter((e) => e.kind === kind && live(e)).map((e) => e.source);
  // A plain note (a reroll) never changes a roll, so it is neither added nor sent as a reminder
  const maybe = mods.effects.flatMap((e) => (e.kind !== "note" && !live(e) ? [{ kind: e.kind, source: e.source, text: e.text }] : []));
  return { advantage: sure("advantage"), disadvantage: sure("disadvantage"), maybe };
}

