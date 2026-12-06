import { BACKUP_TABLES, type Backup } from "./store";

/** Reads a backup file and checks it is one of ours, so a wrong file can't be restored by mistake */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That file isn’t JSON.");
  }
  const b = raw as Partial<Backup>;
  if (!b || b.format !== "mtfbwy-backup") throw new Error("That isn’t an MTFBWY backup file.");
  if (b.version !== 1) throw new Error(`Backup version ${String(b.version)} isn’t one this version can read.`);
  if (!b.tables || typeof b.tables !== "object") throw new Error("The backup has no tables.");
  for (const t of BACKUP_TABLES) if (!Array.isArray(b.tables[t])) throw new Error(`The backup is missing the ${t} table.`);
  return b as Backup;
}

/** How many rows go into each table, in the order they are written back */
export function restorePlan(b: Backup): { table: string; rows: number }[] {
  return BACKUP_TABLES.map((table) => ({ table, rows: b.tables[table].length }));
}
