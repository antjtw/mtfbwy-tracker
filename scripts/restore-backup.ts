/*
 * Puts a backup (from the Download a backup button on /admin/setup) back into Supabase.
 *   npm run backup:restore -- path/to/mtfbwy-backup-2026-12-01.json            shows what it would do
 *   npm run backup:restore -- path/to/mtfbwy-backup-2026-12-01.json --apply    does it
 * It writes each row back by its key, so rows in the backup replace the ones in the database. It never deletes rows that
 * were added after the backup was taken. Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (from .env.local).
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parseBackup, restorePlan } from "../lib/backup";

const KEY: Record<string, string> = { players: "id", characters: "id", heroes: "id", despair: "adventure", roll_events: "roll_id", deleted_characters: "id" };

async function main() {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) throw new Error("Give the path to a backup file.");
  const backup = parseBackup(readFileSync(file, "utf8"));
  console.log(`Backup taken ${backup.exportedAt} from ${backup.source}.`);
  const plan = restorePlan(backup);
  for (const p of plan) console.log(`  ${p.table}: ${p.rows} rows`);
  if (!flags.includes("--apply")) {
    console.log("\nThat is what would be written. Run again with --apply to do it.");
    return;
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY aren’t set.");
  const db = createClient(url, key, { auth: { persistSession: false } });
  for (const { table } of plan) {
    const rows = backup.tables[table];
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db.from(table).upsert(rows.slice(i, i + 500) as never[], { onConflict: KEY[table] });
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    console.log(`  restored ${table}`);
  }
  console.log("Done.");
}

main().catch((e) => {
  console.error(String((e as Error).message ?? e));
  process.exit(1);
});
