/*
 * Builds docs/v2/mechanics.md: the plain-language mechanics reference.
 * Parts A to E and G are hand-written (docs/v2/mechanics/intro.md and open.md). Part F lists every ability in the rules data,
 * with a hand-written plain summary (docs/v2/mechanics/summaries/*.txt, one "key | summary" per line, key = the effects-index key
 * without its kind) and facts worked out from the code: how it is used, its cost and limit, and what the sheet does with it.
 * Run: npm run docs:mechanics
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { enumerateAbilities, type AbilityRef, type IndexEntry } from "../lib/hero/effects";
import { abilityKind } from "../lib/hero/abilityKind";
import { protectionsOf, refreshOf, usesOf } from "../lib/hero/sheet";
import { rollModifiers } from "../lib/hero/rollModifiers";

const here = new URL("../docs/v2/mechanics/", import.meta.url);
const index = (JSON.parse(readFileSync(new URL("../../../content/effects/effects.json", here), "utf8")) as { entries: IndexEntry[] }).entries;
const byKey = new Map(index.map((e) => [e.key, e]));

const summaries = new Map<string, string>();
for (const f of readdirSync(new URL("summaries/", here))) {
  if (!f.endsWith(".txt")) continue;
  for (const line of readFileSync(new URL(`summaries/${f}`, here), "utf8").split("\n")) {
    const i = line.indexOf(" | ");
    if (i > 0) summaries.set(line.slice(0, i).trim(), line.slice(i + 3).trim());
  }
}

const WORDS: Record<string, string> = { a: "1", one: "1", two: "2", three: "3", four: "4" };
function costOf(text: string): string {
  const m = text.match(/mark(?:ing)? off (\d+|an?|one|two|three|four)\s+(?:additional\s+)?(?:WP|Willpower)/i);
  if (!m) return "none stated";
  return `${WORDS[m[1].toLowerCase()] ?? m[1]} Willpower`;
}
const TRAIT_WORD: Record<string, string> = { STR: "STR", AGI: "AGI", RES: "RES", FOR: "FOR", INT: "INT", PRE: "PRE" };
/** The limit by the rules, read from the plain summary (which says "equal your PRE modifier" where the rules do) */
function limitOf(summary: string, text: string): string {
  const r = refreshOf(summary) ?? refreshOf(text);
  if (/listed in the (fury|assess) section/i.test(text)) return "as the path's counter";
  if (!r) return "none stated";
  const word = r === "short" ? "short rest" : r === "full" ? "full rest" : r;
  const m = summary.match(/equal(?:s)? your (STR|AGI|RES|FOR|INT|PRE) modifier(?: \(min(?:imum)? (?:1|once)\))?/i) ?? text.match(/equal to your [A-Za-z ]*\((STR|AGI|RES|FOR|INT|PRE)\)[^.]*?(?:modifier)/i);
  if (m) return `${TRAIT_WORD[m[1].toUpperCase()]} modifier per ${word}`;
  return `${usesOf(summary) !== 1 ? usesOf(summary) : usesOf(text)} per ${word}`;
}

const KIND_NAME: Record<string, string> = { passive: "Passive", manoeuvre: "Manoeuvre", move: "Move (roll)", trigger: "Trigger move", ritual: "Ritual" };
const SUM_TARGETS = ["evasion", "threshold.minor", "threshold.major"];

/** What the sheet builds in for the path's own features (engine.ts resources, sheet.ts resources) */
const PATH_BUILTIN: Record<string, string> = {
  "path:marauder:fury": "Fury counter: uses and damage bonus worked out per level and picks; the Fury button spends a use and turns the Fury state on",
  "path:vanguard:assess": "Assess counter: uses per short rest worked out from INT and picks; stance is text only",
  "path:devout:faith": "Casting modifier worked out and shown (FOR + proficiency bonus)",
  "path:devout:devout-die": "Die count worked out and shown (not spent)",
  "path:mystic:force-casting": "Casting modifier worked out and shown; Basic Force powers added",
  "path:mystic:mystic-die": "Die count worked out and shown (not spent)",
  "path:sorcerer:magick-casting": "Casting modifier worked out and shown; Basic Magick powers added",
  "path:sorcerer:sorcerer-die": "Die count worked out and shown (not spent)",
  "path:sentinel:force-casting": "Casting modifier worked out and shown; Basic Force powers added",
  "path:sentinel:sentinel-die": "Die count worked out and shown (not spent)",
  "path:technologist:tech-casting": "Casting modifier worked out and shown; Basic Tech powers added",
  "path:technologist:technologist-die": "Die count worked out and shown (not spent)",
  "path:wayfarer:tech-casting": "Casting modifier worked out and shown; Basic Tech powers added",
};

function appStatus(a: AbilityRef): string {
  const e = byKey.get(a.key);
  const out: string[] = [];
  if (PATH_BUILTIN[a.key]) out.push(PATH_BUILTIN[a.key]);
  const shared = a.text.match(/listed in the (Fury|Assess) section/i);
  if (shared) out.push(`Shares the ${shared[1]} counter (its uses and reset)`);
  const sums = (e?.effects ?? []).filter((f) => SUM_TARGETS.includes(f.target) && f.op === "add");
  if (sums.length) out.push(`Adds to ${[...new Set(sums.map((f) => f.target.replace("threshold.", "").replace("evasion", "Evasion")))].join(" and ")}${e?.temporary || sums.some((f) => f.state) ? " (only while its state is switched on)" : ""}`);
  const rm = rollModifiers([{ name: a.name, text: a.text }]);
  const rolls = [...Object.values(rm.skills), ...Object.values(rm.saves)].flatMap((m) => m!.effects);
  if (rolls.length) out.push(rolls.some((r) => !r.conditional) ? "Roll flag; unconditional Advantage adds the d6 in the roller" : "Roll flag (a reminder only; you decide when it applies)");
  if (refreshOf(a.text) && !shared) out.push(`Use counter of ${usesOf(a.text)} (counts uses and resets on rest, nothing else)`);
  const p = protectionsOf([{ text: a.text }]);
  if (p.immunities.length || p.resistances.length) out.push("Immunity or resistance shown on sheet");
  if (!out.length) out.push("Text only, nothing automatic");
  if (e?.review === "todo") out.push("not yet reviewed in the effects index");
  return out.join("; ");
}

const clean = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const KIND_ORDER = ["species", "subspecies", "origin", "career", "path", "archetype", "card"];
const KIND_TITLE: Record<string, string> = { species: "Species", subspecies: "Subspecies", origin: "Origins", career: "Careers", path: "Paths", archetype: "Archetype features", card: "Cards" };

const abilities = enumerateAbilities();
const missing: string[] = [];
const undercount: string[] = [];
let part = "## Part F: every ability\n\nEach row says how the ability is used, what it costs, how often, what it does in plain terms, and what the sheet does about it today. \"Text only\" means the sheet shows the words and nothing is calculated or tracked: the table or the Games Master (GM) applies it by hand.\n\n";
for (const kind of KIND_ORDER) {
  const list = abilities.filter((a) => a.kind === kind);
  part += `### F.${KIND_ORDER.indexOf(kind) + 1} ${KIND_TITLE[kind]} (${list.length})\n\n| Ability | From | Used as | Cost (rules text) | Limit by the rules | What it does | In the app |\n|---|---|---|---|---|---|---|\n`;
  for (const a of list) {
    {
      const sm = summaries.get(a.key.replace(/^[a-z]+:/, "")) ?? "";
      const lim = limitOf(sm, a.text);
      if (/modifier per/.test(lim) && refreshOf(a.text) && !/listed in the (Fury|Assess) section/i.test(a.text) && usesOf(a.text) !== undefined) undercount.push(`- ${a.name} (${a.source}): rules give ${lim}; the sheet's counter gives ${usesOf(a.text)}.`);
    }
    const k = a.key.replace(/^[a-z]+:/, "").replace(/-\d+$/, (m) => (summaries.has(a.key.replace(/^[a-z]+:/, "")) ? m : ""));
    const s = summaries.get(a.key.replace(/^[a-z]+:/, "")) ?? summaries.get(k);
    if (!s) missing.push(a.key);
    part += `| ${clean(a.name)} | ${clean(a.source)} | ${KIND_NAME[abilityKind(a.name, a.text)]} | ${costOf(a.text)} | ${limitOf(s ?? "", a.text)} | ${clean(s ?? "MISSING SUMMARY")} | ${appStatus(a)} |\n`;
  }
  part += "\n";
}
if (missing.length) console.error(`Missing summaries (${missing.length}):\n${missing.join("\n")}`);
const intro = readFileSync(new URL("intro.md", here), "utf8");
const open = readFileSync(new URL("open.md", here), "utf8");
const g1 = `\n\n### G.2 Use counters that do not match the rules (worked out from the code)\n\nThese abilities have a uses-per-rest limit that depends on a trait modifier, but the sheet reads the words \"once\" or nothing and gives a fixed count. Players can tick more or fewer than the rules allow.\n\n${undercount.join("\n")}\n`;
writeFileSync(new URL("../mechanics.md", here), `${intro.trimEnd()}\n\n${part}${open.trimEnd()}${g1}`);
console.log(`Wrote docs/v2/mechanics.md with ${abilities.length} abilities, ${missing.length} without a summary`);
