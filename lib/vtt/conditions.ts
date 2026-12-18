/**
 * Token conditions. A token can have several at once. They are shown as plain small-caps text on the token's name plate, with a fine outline
 * round the token when it has any, so nothing coloured sits on the map. A few also tint the portrait: see `overlaysFor`.
 * Conditions are recorded and shown only; nothing about them is automated.
 */
export interface ConditionDef {
  key: string;
  label: string;
  /** Whether the token still shows its direction arrow (not when it is lying down, dying or gone) */
  arrow: boolean;
}

export const CONDITIONS: ConditionDef[] = [
  { key: "hologram", label: "Hologram", arrow: true },
  { key: "dying", label: "Dying", arrow: false },
  { key: "destroyed", label: "Destroyed", arrow: false },
  { key: "frightened", label: "Frightened", arrow: true },
  { key: "hidden", label: "Hidden", arrow: true },
  { key: "ignited", label: "Ignited", arrow: true },
  { key: "immobilised", label: "Immobilised", arrow: true },
  { key: "influenced", label: "Influenced", arrow: true },
  { key: "ionised", label: "Ionised", arrow: true },
  { key: "prone", label: "Prone", arrow: false },
  { key: "stunned", label: "Stunned", arrow: true },
  { key: "unconscious", label: "Unconscious", arrow: true },
  { key: "weakened", label: "Weakened", arrow: true },
];

export const conditionDef = (key: string | null | undefined) => CONDITIONS.find((c) => c.key === key) ?? null;
export const isCondition = (v: unknown): v is string => typeof v === "string" && CONDITIONS.some((c) => c.key === v);
export const conditionName = (key: string | null | undefined) => conditionDef(key)?.label ?? "";

/** A list of conditions from outside: known keys only, no repeats, in the order the list above gives */
export function cleanConditions(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.some((k) => !isCondition(k))) return null;
  const set = new Set(v as string[]);
  return CONDITIONS.filter((c) => set.has(c.key)).map((c) => c.key);
}

export const showsArrow = (conditions: string[]) => conditions.every((k) => conditionDef(k)?.arrow !== false);

/** The overlays a set of conditions puts over the portrait. Dying and Destroyed are alternatives (destroyed wins); Hologram and Ignited stack on top. */
export function overlaysFor(conditions: string[]): ("hologram" | "dying" | "destroyed" | "ignited")[] {
  const has = (k: string) => conditions.includes(k);
  const out: ("hologram" | "dying" | "destroyed" | "ignited")[] = [];
  if (has("destroyed")) out.push("destroyed");
  else if (has("dying")) out.push("dying");
  if (has("hologram")) out.push("hologram");
  if (has("ignited")) out.push("ignited");
  return out;
}

/** "stunned", "stunned and weakened", "stunned, weakened and prone" */
export function listConditions(conditions: string[]): string {
  const names = conditions.map((k) => conditionName(k).toLowerCase()).filter(Boolean);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : (names[0] ?? "");
}
