import { willpowerPenalty } from "./dyad";

/**
 * Everything the Hero sheet's vital gauges need to decide, kept apart from the drawing so it can be tested:
 * which piece is in which state, the words inside, and the one sentence under the gauges.
 * Gauges spec: sections 3 (gauge), 4 (marking) and 5 (help line).
 */

export type VitalKind = "hp" | "ar" | "wp";
export type PieceState = "left" | "costly" | "marked" | "locked";

/** The outlines, copied from the Figma file. Each is drawn in a 120 x 120 box and starts at 12 o'clock. */
export const OUTLINE: Record<VitalKind, string> = {
  hp: "M60 3 L79.64 3C85.16 3 91.58 7.04 93.97 12.02 L114.84 55.49C116.03 57.98 116.03 62.02 114.84 64.51 L93.97 107.98C91.58 112.96 85.16 117 79.64 117 L40.36 117C34.84 117 28.42 112.96 26.03 107.98 L5.16 64.51C3.97 62.02 3.97 57.98 5.16 55.49 L26.03 12.02C28.42 7.04 34.84 3 40.36 3Z",
  ar: "M60 3 L85.92 3C89.23 3 93.91 4.81 96.36 7.04 L112.56 21.76C115.01 23.99 117 28.49 117 31.8 L117 65.7C117 94.03 94.03 117 65.7 117 L54.3 117C25.97 117 3 94.03 3 65.7 L3 31.8C3 28.49 4.99 23.99 7.44 21.76 L23.64 7.04C26.09 4.81 30.77 3 34.08 3Z",
  wp: "M60 3A57 57 0 0 1 60 117A57 57 0 0 1 60 3Z",
};

/** Length of each outline in the 120 x 120 box, so a gap can be a fixed size in pixels whatever the shape */
export const LENGTH: Record<VitalKind, number> = { hp: 360.86, ar: 381.27, wp: 358.19 };

export const KIND_NAME: Record<VitalKind, string> = { hp: "Hit Points", ar: "Armour", wp: "Willpower" };

/** Willpower is always drawn as 12 pieces, with the ones not unlocked yet faint. The others have one piece per slot. */
export const WP_PIECES = 12;

/** Slots you can mark in Willpower before action rolls start to lose 2 */
export const FREE_WP = 6;

export const pieceCount = (kind: VitalKind, max: number) => (kind === "wp" ? WP_PIECES : Math.max(1, max));

/**
 * The state of every piece, from 12 o'clock round. Left come first, then marked, then (Willpower only) locked.
 * The first `wp_max - 6` Willpower pieces that are left cost something to mark, so they are amber, like a reserve on a fuel gauge.
 */
export function pieceStates(kind: VitalKind, max: number, used: number): PieceState[] {
  const pieces = pieceCount(kind, max);
  const left = Math.max(0, max - used);
  const costly = kind === "wp" ? Math.max(0, max - FREE_WP) : 0;
  return Array.from({ length: pieces }, (_, i): PieceState => (i < left ? (i < costly ? "costly" : "left") : i < max ? "marked" : "locked"));
}

/** The gap between pieces, as a share of one piece's length: 11px on the large gauge, 8px on the mini (in the 120 unit box) */
export function gapFor(kind: VitalKind, max: number, mini: boolean) {
  if (max === 0) return 0;
  return ((mini ? 8 : 11) * pieceCount(kind, max)) / LENGTH[kind];
}

/** How many pieces a damage level would mark right now: never more than are left */
export const previewCount = (left: number, cost: number) => Math.max(0, Math.min(left, cost));

export type Tone = "subdued" | "default" | "gold" | "warning" | "error";

export type GaugeView = {
  name: string;
  states: PieceState[];
  left: number;
  /** The big number: how many are left (an en dash when no armour is worn) */
  number: string;
  /** The third line */
  third: string;
  thirdBold: boolean;
  thirdTone: Tone;
  /** Dying or Unconscious: every piece red, inside red */
  red: boolean;
  /** No armour worn: one unbroken faint line */
  none: boolean;
  /** Pieces about to be marked, as the index of the first one and how many */
  previewFrom: number;
  previewCount: number;
};

/** What a gauge shows for these numbers. `previewCost` is the damage level being pointed at, if any. */
export function gaugeView(kind: VitalKind, max: number, used: number, previewCost = 0): GaugeView {
  const left = Math.max(0, max - used);
  const name = KIND_NAME[kind];
  const states = pieceStates(kind, max, used);
  const base = { name, states, left, red: false, none: false, previewFrom: 0, previewCount: 0 };
  if (kind === "ar" && max === 0) return { ...base, number: "–", third: "None worn", thirdBold: false, thirdTone: "subdued", none: true };
  if (left === 0 && kind === "hp") return { ...base, number: "0", third: "Dying", thirdBold: true, thirdTone: "error", red: true };
  if (left === 0 && kind === "wp") return { ...base, number: "0", third: "Unconscious", thirdBold: false, thirdTone: "error", red: true };
  if (left === 0) return { ...base, number: "0", third: "Broken", thirdBold: true, thirdTone: "warning" };
  const shown = previewCount(left, previewCost);
  if (shown > 0) return { ...base, number: String(left), third: `−${shown}`, thirdBold: true, thirdTone: "gold", previewFrom: left - shown, previewCount: shown };
  if (kind === "wp" && used > FREE_WP) return { ...base, number: String(left), third: `−${willpowerPenalty(used)} to rolls`, thirdBold: true, thirdTone: "warning" };
  return { ...base, number: String(left), third: `of ${max}`, thirdBold: false, thirdTone: "subdued" };
}

/** What a screen reader says for a gauge, and what the polite live region announces after a change */
export function gaugeSummary(kind: VitalKind, max: number, used: number) {
  if (kind === "ar" && max === 0) return "Armour: none worn";
  return `${KIND_NAME[kind]}: ${Math.max(0, max - used)} of ${max} left`;
}

/** The label of the pinned strip, which is one button */
export function stripLabel(v: { hp_max: number; hp_used: number; ar_max: number; ar_used: number; wp_max: number; wp_used: number }) {
  const left = (max: number, used: number) => Math.max(0, max - used);
  const armour = v.ar_max === 0 ? "no armour worn" : `${left(v.ar_max, v.ar_used)} of ${v.ar_max} armour`;
  return `Vitals: ${left(v.hp_max, v.hp_used)} of ${v.hp_max} Hit Points, ${armour} and ${left(v.wp_max, v.wp_used)} of ${v.wp_max} Willpower left. Go to vitals`;
}

/**
 * The sentence under the gauges. It says what the next Willpower slot will cost you, which the gauge alone can't.
 * The penalty comes from `willpowerPenalty`, so this never disagrees with the roller.
 */
export function helpLine(wpMax: number, wpUsed: number): string {
  const left = Math.max(0, wpMax - wpUsed);
  if (left === 0) return "You have no Willpower left. You're Unconscious until you clear a slot.";
  if (wpMax <= FREE_WP) return "You fall Unconscious when every Willpower slot is marked.";
  if (wpUsed < FREE_WP) return `No Willpower penalty yet. You can mark ${FREE_WP - wpUsed} more before action rolls lose 2.`;
  if (wpUsed === FREE_WP) return "No Willpower penalty yet. The next one you mark takes 2 off action rolls.";
  return `Your action rolls lose ${willpowerPenalty(wpUsed)}. Mark ${left} more and you fall Unconscious.`;
}
