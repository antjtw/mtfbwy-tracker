/**
 * Token conditions. A token can have several at once. Each shows as a small chip on the token's rim (a short code on its own colour),
 * and a few also tint the portrait: see `overlayFor`. Conditions are recorded and shown only; nothing about them is automated.
 * The curved-label rings from the Figma file were a workaround there and are no longer used.
 */
export interface ConditionDef {
  key: string;
  label: string;
  /** Two letters for the chip */
  short: string;
  /** Chip background, and the text colour that reads on it */
  colour: string;
  text: string;
  /** Whether the token still shows its direction arrow (not when it is lying down, dying or gone) */
  arrow: boolean;
}

export const CONDITIONS: ConditionDef[] = [
  { key: "hologram", label: "Hologram", short: "HO", colour: "#3b82f6", text: "#ffffff", arrow: true },
  { key: "dying", label: "Dying", short: "DY", colour: "#c02b3d", text: "#ffffff", arrow: false },
  { key: "destroyed", label: "Destroyed", short: "DE", colour: "#5b5f66", text: "#ffffff", arrow: false },
  { key: "frightened", label: "Frightened", short: "FR", colour: "#8e5ad0", text: "#ffffff", arrow: true },
  { key: "hidden", label: "Hidden", short: "HI", colour: "#4f6272", text: "#ffffff", arrow: true },
  { key: "ignited", label: "Ignited", short: "IG", colour: "#d9571f", text: "#ffffff", arrow: true },
  { key: "immobilised", label: "Immobilised", short: "IM", colour: "#2f7fc4", text: "#ffffff", arrow: true },
  { key: "influenced", label: "Influenced", short: "IF", colour: "#b6428f", text: "#ffffff", arrow: true },
  { key: "ionised", label: "Ionised", short: "IO", colour: "#2cb4c8", text: "#0b1320", arrow: true },
  { key: "prone", label: "Prone", short: "PR", colour: "#8a6d3b", text: "#ffffff", arrow: false },
  { key: "stunned", label: "Stunned", short: "ST", colour: "#e3b02a", text: "#0b1320", arrow: true },
  { key: "unconscious", label: "Unconscious", short: "UN", colour: "#4a5a8a", text: "#ffffff", arrow: true },
  { key: "weakened", label: "Weakened", short: "WE", colour: "#7c8f3a", text: "#ffffff", arrow: true },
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
