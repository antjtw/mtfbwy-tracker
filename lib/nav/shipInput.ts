import type { ShipRow } from "./server";

/** Reads a ship from a request body, with limits, or says what is wrong */
export function readShip(b: unknown): Omit<ShipRow, "id"> | { error: string } {
  if (!b || typeof b !== "object") return { error: "A ship needs a name and a hyperdrive class." };
  const o = b as Record<string, unknown>;
  const name = typeof o.name === "string" ? o.name.trim().slice(0, 60) : "";
  if (!name) return { error: "Give the ship a name." };
  const hyperdrive = Number(o.hyperdrive);
  if (!(hyperdrive >= 0.5 && hyperdrive <= 4)) return { error: "The hyperdrive class runs from 0.5 to 4." };
  const plotting = o.plotting === undefined || o.plotting === "" ? 1 : Number(o.plotting);
  if (!(plotting > 0 && plotting <= 3)) return { error: "Plotting time is a multiplier from above 0 to 3." };
  const backup = o.backupClass === undefined || o.backupClass === null || o.backupClass === "" ? null : Number(o.backupClass);
  if (backup !== null && !(backup >= 0.5 && backup <= 20)) return { error: "A backup hyperdrive runs from class 0.5 to 20." };
  return { name, hyperdrive, plotting, backupClass: backup, weapons: typeof o.weapons === "string" ? o.weapons.slice(0, 200) : "", notes: typeof o.notes === "string" ? o.notes.slice(0, 500) : "" };
}
