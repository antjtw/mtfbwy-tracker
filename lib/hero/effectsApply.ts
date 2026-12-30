import { archetypeKey } from "./data/archetypeFeatures";
import { equippedArmour } from "./equipment";
import index from "../../content/effects/effects.json";
import type { Effect, IndexEntry } from "./effects";
import { otherHalfOf } from "./halfHuman";
import type { Hero, Trait } from "./types";

/** Targets the sheet adds up as plain numbers */
export type SumTarget = "evasion" | "threshold.minor" | "threshold.major";
const SUM_TARGETS: readonly string[] = ["evasion", "threshold.minor", "threshold.major"];

/** One number an ability adds to the sheet. Without a state it is always on; with one it counts only while that state is on. */
export interface EffectRow {
  target: SumTarget;
  amount: number;
  source: string;
  /** The state that switches it on ("fury", "stance:defensive"); absent means always */
  state?: string;
  note?: string;
}

const ENTRIES = (index as { entries: IndexEntry[] }).entries;
const BY_KIND = new Map<string, IndexEntry[]>();
for (const e of ENTRIES) if (e.effects.length) BY_KIND.set(e.kind, [...(BY_KIND.get(e.kind) ?? []), e]);

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** The sheet's own state names, for the toggle: "stance:defensive" reads "Defensive stance" */
export function stateLabel(state: string): string {
  const [head, tail] = state.split(":");
  if (!tail) return state.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
  const word = tail.replace(/-/g, " ");
  const cap = word.replace(/^./, (c) => c.toUpperCase());
  return head === "stance" || head === "form" ? `${cap} ${head}` : `${cap}`;
}

/**
 * Every effect the Hero's abilities carry for Evasion and the damage thresholds, as rows.
 * `held` is what the sheet lists as the Hero's abilities (name and key), so level-gated features only count once earned.
 */
export function effectRows(hero: Hero, held: readonly { key: string; name: string }[], traits: Record<Trait, number>): EffectRow[] {
  const names = new Set(held.map((a) => norm(a.name)));
  const keys = new Set(held.map((a) => a.key));
  const archPrefixes = [hero.path.id, ...hero.levelLog.map((l) => l.pathId)].filter(Boolean).flatMap((p) =>
    [hero.path.archetypeId, ...hero.levelLog.map((l) => l.archetypeId)].filter(Boolean).map((a) => `archetype:${archetypeKey(p, a)}:`),
  );
  const species = [`species:${hero.species.id}:`, ...(otherHalfOf(hero.species) ? [`species:${otherHalfOf(hero.species)!.id}:`] : [])];
  const sub = hero.species.subspeciesId ? `subspecies:${hero.species.id}/${hero.species.subspeciesId}:` : "";
  const origin = `origin:${hero.origin.id}:`;
  const career = `career:${hero.career.id}:`;
  const isHeld = (e: IndexEntry) => {
    const k = e.key.replace(/-\d+$/, (m) => (keys.has(e.key) ? m : ""));
    if (e.kind === "card") return keys.has(e.key);
    const own = species.some((p) => k.startsWith(p)) || (!!sub && k.startsWith(sub)) || k.startsWith(origin) || k.startsWith(career) || archPrefixes.some((p) => k.startsWith(p));
    return own && names.has(norm(e.name));
  };
  const worn = equippedArmour(hero);
  const rows: EffectRow[] = [];
  for (const e of ENTRIES) {
    if (!e.effects.length || !isHeld(e)) continue;
    for (const f of e.effects) {
      if (!SUM_TARGETS.includes(f.target) || f.op !== "add") continue;
      if (f.scope && /ship/i.test(f.scope)) continue; // applies to the ship, not the Hero
      const amount = typeof f.value === "number" ? f.value : f.value && "trait" in f.value ? traits[f.value.trait] : undefined;
      if (amount === undefined || amount === 0) continue;
      let state = f.state ?? e.temporary;
      if (f.scope && /light armour or none/i.test(f.scope) && worn && !state) state = "light-armour";
      rows.push({ target: f.target as SumTarget, amount, source: e.name, ...(state ? { state } : {}), ...(f.note ? { note: f.note } : {}) });
    }
  }
  return rows;
}

/** A plain note an ability puts under one skill or saving roll ("Once per short rest, you may reroll...") */
export interface NoteRow {
  target: `save.${Trait}` | `skill.${string}`;
  source: string;
  text: string;
}

/**
 * The notes the Hero's abilities carry: effects with op "note". Matched exactly as effectRows matches abilities, so two species that
 * both have a "Keen senses" never share a note.
 */
export function noteRows(hero: Hero, held: readonly { key: string; name: string }[]): NoteRow[] {
  const rows: NoteRow[] = [];
  const keys = new Set(held.map((a) => a.key));
  const names = new Set(held.map((a) => norm(a.name)));
  const archPrefixes = [hero.path.id, ...hero.levelLog.map((l) => l.pathId)].filter(Boolean).flatMap((p) =>
    [hero.path.archetypeId, ...hero.levelLog.map((l) => l.archetypeId)].filter(Boolean).map((a) => `archetype:${archetypeKey(p, a)}:`),
  );
  const species = [`species:${hero.species.id}:`, ...(otherHalfOf(hero.species) ? [`species:${otherHalfOf(hero.species)!.id}:`] : [])];
  const sub = hero.species.subspeciesId ? `subspecies:${hero.species.id}/${hero.species.subspeciesId}:` : "";
  for (const e of ENTRIES) {
    const notes = e.effects.filter((f) => f.op === "note" && f.note);
    if (!notes.length) continue;
    const own = e.kind === "card" ? keys.has(e.key) : (species.some((p) => e.key.startsWith(p)) || (!!sub && e.key.startsWith(sub)) || e.key.startsWith(`origin:${hero.origin.id}:`) || e.key.startsWith(`career:${hero.career.id}:`) || archPrefixes.some((p) => e.key.startsWith(p))) && names.has(norm(e.name));
    if (!own) continue;
    for (const f of notes) rows.push({ target: f.target as NoteRow["target"], source: e.name, text: f.note! });
  }
  return rows;
}

/** What a total becomes with the given states switched on */
export function withStates(base: number, rows: readonly EffectRow[], target: SumTarget, on: readonly string[]): number {
  return base + rows.reduce((n, r) => (r.target === target && (!r.state || on.includes(r.state)) ? n + r.amount : n), 0);
}

export type { Effect };
