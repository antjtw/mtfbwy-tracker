import { describe, expect, it } from "vitest";
import { parseBackup, restorePlan } from "./backup";
import { BACKUP_TABLES, backupFromFile } from "./store";

const data = {
  players: [{ id: "p1", name: "Jake" }],
  characters: [{ id: "c1", player_id: "p1", name: "Rao" }],
  despair: { "Nexu run": 3 },
  rolls: { r1: { roll_id: "r1", adventure: "Nexu run" } },
  deleted: [{ id: "c9" }],
  heroes: { c1: { rulesVersion: "1.2.0", species: { id: "human" } } },
};

describe("backup", () => {
  it("turns the file store into the same rows the database has", () => {
    const b = backupFromFile(data, new Date("2026-12-01T10:00:00Z"));
    expect(b.tables.heroes).toEqual([{ id: "c1", player_id: "p1", rules_version: "1.2.0", data: { rulesVersion: "1.2.0", species: { id: "human" } } }]);
    expect(b.tables.despair).toEqual([{ adventure: "Nexu run", value: 3 }]);
    expect(b.tables.roll_events).toHaveLength(1);
    expect(b.exportedAt).toBe("2026-12-01T10:00:00.000Z");
    expect(Object.keys(b.tables).sort()).toEqual([...BACKUP_TABLES].sort());
  });
  it("round-trips through a file and plans the restore in order", () => {
    const text = JSON.stringify(backupFromFile(data));
    const b = parseBackup(text);
    expect(restorePlan(b)).toEqual([
      { table: "players", rows: 1 },
      { table: "characters", rows: 1 },
      { table: "heroes", rows: 1 },
      { table: "despair", rows: 1 },
      { table: "roll_events", rows: 1 },
      { table: "deleted_characters", rows: 1 },
    ]);
  });
  it("refuses a file that isn't one of ours", () => {
    expect(() => parseBackup("not json")).toThrow("isn’t JSON");
    expect(() => parseBackup(JSON.stringify({ hello: 1 }))).toThrow("isn’t an MTFBWY backup");
    const bad = backupFromFile(data) as unknown as { version: number };
    bad.version = 2;
    expect(() => parseBackup(JSON.stringify(bad))).toThrow("version 2");
    const short = backupFromFile(data);
    delete (short.tables as Record<string, unknown>).heroes;
    expect(() => parseBackup(JSON.stringify(short))).toThrow("missing the heroes table");
  });
});
