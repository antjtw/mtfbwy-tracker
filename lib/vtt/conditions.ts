/**
 * Token conditions, from the Character tokens v2 designs. A token has one at a time, like the design's swap.
 * `ring` is how far the ring artwork overhangs the 48px token, as inset percentages (top and bottom, left and right).
 * `arrow` is whether the direction arrow shows with it (it does not when the token is prone, dying or destroyed).
 */
export interface ConditionDef {
  key: string;
  label: string;
  ring: [number, number] | null;
  arrow: boolean;
}

export const CONDITIONS: ConditionDef[] = [
  { key: "hologram", label: "Hologram", ring: null, arrow: true },
  { key: "dying", label: "Dying", ring: [8.92, 12.91], arrow: false },
  { key: "destroyed", label: "Destroyed", ring: [8.89, 16.17], arrow: false },
  { key: "frightened", label: "Frightened", ring: [8.89, 16.14], arrow: true },
  { key: "hidden", label: "Hidden", ring: [8.88, 16.08], arrow: true },
  { key: "ignited", label: "Ignited", ring: [8.98, 15.98], arrow: true },
  { key: "immobilised", label: "Immobilised", ring: [8.98, 16.15], arrow: true },
  { key: "influenced", label: "Influenced", ring: [8.98, 16.2], arrow: true },
  { key: "ionised", label: "Ionised", ring: [8.98, 16], arrow: true },
  { key: "prone", label: "Prone", ring: [8.9, 15.23], arrow: false },
  { key: "stunned", label: "Stunned", ring: [7.71, 16.14], arrow: true },
  { key: "unconscious", label: "Unconscious", ring: [8.98, 16.12], arrow: true },
  { key: "weakened", label: "Weakened", ring: [9.54, 16.19], arrow: true },
];

export const conditionDef = (key: string | null | undefined) => CONDITIONS.find((c) => c.key === key) ?? null;
export const isCondition = (v: unknown): v is string => typeof v === "string" && CONDITIONS.some((c) => c.key === v);
export const conditionName = (key: string | null | undefined) => conditionDef(key)?.label ?? "";
