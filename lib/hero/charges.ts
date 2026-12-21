/**
 * Prepared resources: a downtime move creates a number of charges, using one is a move in play, and whatever is left expires at the next
 * full rest. The count left lives in the Hero's play record under `charge:<slug>`.
 */
export interface ChargeKind {
  /** What is prepared, singular and plural */
  noun: [string, string];
  /** How many a downtime move creates */
  count: (m: { proficiency: number; INT: number }) => number;
  /** The move that uses one, and what it costs */
  use: string;
  /** Choices made when using one (Sabotage charges: Breach, Burn, Blind) */
  options?: { label: string; text: string; /** a Countdown the effect starts */ countdown?: number }[];
}

const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const CHARGES: Record<string, ChargeKind> = {
  "sabotage charges": {
    noun: ["charge", "charges"],
    count: (m) => Math.max(1, m.proficiency),
    use: "Detonate",
    options: [
      { label: "Breach", text: "destroy a door, lock, console or vehicle system" },
      { label: "Burn", text: "2d6 Fire damage to each creature within Close range of the charge" },
      { label: "Blind", text: "smoke fills Near range of the charge: start a Countdown (4)", countdown: 4 },
    ],
  },
  "heavy ordnance": { noun: ["grenade", "grenades"], count: (m) => Math.max(1, m.INT), use: "Throw" },
  "combat stims": { noun: ["stim", "stims"], count: (m) => Math.max(1, m.INT), use: "Inject" },
  "field snares": { noun: ["snare", "snares"], count: (m) => Math.max(1, m.INT), use: "Set" },
};

export const chargeKind = (name: string): ChargeKind | undefined => CHARGES[name.trim().toLowerCase()];
export const CHARGE_PREFIX = "charge:";
export const chargeKey = (name: string) => `${CHARGE_PREFIX}${slug(name)}`;
export const isChargeKey = (k: string) => k.startsWith(CHARGE_PREFIX) && /^charge:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(k);
export const MAX_CHARGES = 20;
