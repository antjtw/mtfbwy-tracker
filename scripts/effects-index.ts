/*
 * Builds content/effects/effects.json: one entry per ability in the rules data (see lib/hero/effects.ts).
 * New abilities are added as "todo", the text and tags of existing ones are refreshed, and reviewed entries keep their effects.
 * Run: npm run effects:index
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { enumerateAbilities, hintsOf, tagsOf, type IndexEntry } from "../lib/hero/effects";

const path = new URL("../content/effects/effects.json", import.meta.url);
const old = existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as { entries: IndexEntry[] }).entries : [];
const byKey = new Map(old.map((e) => [e.key, e]));

const entries: IndexEntry[] = enumerateAbilities().map((a) => {
  const prev = byKey.get(a.key);
  return {
    ...a,
    tags: tagsOf(a.text),
    hint: hintsOf(a.text),
    review: prev?.review ?? "todo",
    ...(prev?.temporary ? { temporary: prev.temporary } : {}),
    effects: prev?.effects ?? [],
    ...(prev?.note ? { note: prev.note } : {}),
  };
});

// One entry per line keeps a review diff readable
const body = entries.map((e) => "  " + JSON.stringify(e)).join(",\n");
writeFileSync(path, `{\n "entries": [\n${body}\n ]\n}\n`);
const n = (r: string) => entries.filter((e) => e.review === r).length;
console.log(`${entries.length} abilities: ${n("done")} done, ${n("narrative")} narrative, ${n("todo")} to review (${entries.filter((e) => e.review === "todo" && e.tags.length).length} of those touch something the sheet calculates)`);
