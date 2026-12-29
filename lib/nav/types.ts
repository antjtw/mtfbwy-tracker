/** Shared shapes for the hyperspace route planner. Distances are in grid squares (1 square = 5,000 light-years), times in hours. */
export type Grade = "A" | "B" | "C" | "D";
export type Tier = "major" | "minor" | "open" | "wild";
export type Preference = "fastest" | "safest" | "quietest";

export interface System {
  id: string;
  name: string;
  /** Map pixels, on the 3335 x 3190 galaxy map */
  x: number;
  y: number;
  grid: string;
  region: string;
  kind?: "nebula";
  homebrew?: boolean;
  /** Can't be plotted to until the Games Master unlocks it for the adventure */
  locked?: boolean;
  figmaId?: string;
}

export interface Lane {
  id: string;
  name: string;
  /** The lane's in-world name, where there is a source for it */
  alias?: string;
  tier: "major" | "minor";
  /** How well charted it is: A is a surveyed trunk route, D is barely mapped */
  grade: Grade;
  path: [number, number][];
}

export interface Galaxy {
  version: string;
  units: { square: number; lightYearsPerSquare: number; width: number; height: number };
  galacticCentre: [number, number];
  systems: System[];
  lanes: Lane[];
}

export interface GradeRule {
  /** Half-width of the charted corridor, in squares. A straight jump must stay inside it. */
  corridor: number;
  /** Longest single jump, in squares */
  maxJump: number;
  /** Hours to plot one jump */
  plot: number;
}

export interface NavSettings {
  /** Hours for a Class 1 drive to cross one uncrowded square */
  hoursPerSquare: number;
  /** Extra time near the galactic centre: 1 + crowding x e^(-distance / crowdingFalloff) */
  crowding: number;
  crowdingFalloff: number;
  grades: Record<Grade, GradeRule>;
  open: { jump: number; plot: number; reach: number };
  wild: { jump: number; plot: number; reach: number };
  nebula: { radius: number; slow: number };
  /** Divides every total. 1 = the default pace, 6 = film speed. */
  pace: number;
  /** How much each preference dislikes an hour in each kind of space */
  weights: Record<Preference, Record<Tier, number>>;
}

export interface Ship {
  /** 0.5 to 4 in the rules. Lower is faster. */
  hyperdriveClass: number;
  /** Multiplies plotting time. 1 = a working navicomputer. Lower is better. */
  plotting?: number;
}

export interface RouteRequest {
  from: string;
  to: string;
  /** Visited in order, with hours spent at each */
  via?: { id: string; stayHours?: number }[];
  ship: Ship;
  preference?: Preference;
  avoid?: { systems?: string[]; lanes?: string[]; tiers?: Tier[] };
  /** Lane grades changed in this adventure, or lanes closed to it */
  laneOverrides?: Record<string, Grade | "closed">;
  /** Locked systems this adventure has unlocked */
  unlocked?: string[];
}

export interface Leg {
  tier: Tier;
  laneId: string | null;
  from: string;
  to: string;
  squares: number;
  jumps: number;
  hyperspaceHours: number;
  plottingHours: number;
  hours: number;
  /** Systems passed on the way, ends included */
  through: string[];
}

export interface Route {
  preference: Preference;
  legs: Leg[];
  squares: number;
  jumps: number;
  travelHours: number;
  stopHours: number;
  totalHours: number;
  /** Full rests a crew can take: one per whole day in hyperspace */
  fullRests: number;
}
