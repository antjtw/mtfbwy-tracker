import type { NavSettings } from "./types";

/** Starting values. Tuned against a handful of Legends and RPG journey times, so treat them as settings to playtest, not canon. */
export const DEFAULT_SETTINGS: NavSettings = {
  hoursPerSquare: 6,
  crowding: 1.5,
  crowdingFalloff: 1.5,
  grades: {
    A: { corridor: 0.11, maxJump: 6, plot: 1 },
    B: { corridor: 0.06, maxJump: 0.5, plot: 1.5 },
    C: { corridor: 0.05, maxJump: 0.4, plot: 2 },
    D: { corridor: 0.04, maxJump: 0.35, plot: 2.5 },
  },
  open: { jump: 0.35, plot: 3, reach: 2 },
  wild: { jump: 0.12, plot: 3, reach: 3 },
  nebula: { radius: 0.08, slow: 1.5 },
  pace: 1,
  weights: {
    fastest: { major: 1, minor: 1, open: 1, wild: 1 },
    safest: { major: 1, minor: 1.2, open: 3, wild: 5 },
    quietest: { major: 4, minor: 1, open: 1.5, wild: 2 },
  },
};
