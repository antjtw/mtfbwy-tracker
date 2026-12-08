#!/usr/bin/env node
/**
 * Origins and careers from Notion into content/entries/entries.json.
 *
 *   npm run entries:ingest <folder of notion-fetch JSON files>
 *
 * The same folder the species ingest reads. An entry is a "### Name" block that ends in a "Last updated ... Included in ..."
 * footer and is not a species. Its first paragraph is the blurb; each "Name: text" line is a feature (starting equipment,
 * proficiencies, the named ability). Origins and careers are told apart by the section they sit under, by the page
 * (Galactic Occupations is all careers) or, for the core origins, by name.
 */
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: npm run entries:ingest <folder of notion-fetch JSON files>");
  process.exit(1);
}

const decode = (s) => s.replace(/&nbsp;|\u00a0/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\\\|/g, "|").replace(/\\([*_~`\[\]])/g, "$1");
const clean = (s) => decode(s.replace(/<mention [^>]*>([^<]*)<\/mention>/g, "$1").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim();
const slug = (n) => n.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const CORE_ORIGINS = new Set(["abandoned", "force-sensitive", "hardened", "jedi-initiate", "prospect", "tribal", "witchborn", "royalty"]);
const BOOK = (b) => {
  const t = (b ?? "").trim();
  if (/playtest manual/i.test(t)) return "Core rules";
  if (/^khargon/i.test(t)) return "B. Clandis and V. Khargon’s Unlikely Intergalactic Collection";
  if (/^xx$/i.test(t) || !t) return "";
  return t;
};

const entries = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const page = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const lines = page.text.split("\n");
  let section = "";
  const starts = [];
  lines.forEach((l, i) => {
    const h = l.match(/^(#{1,4}) (.+)$/);
    if (!h) return;
    if (h[1].length <= 2) section = h[2].trim();
    else starts.push({ i, name: h[2].trim(), section });
  });
  for (let k = 0; k < starts.length; k++) {
    const { i, name, section: sec } = starts[k];
    const end = starts[k + 1]?.i ?? lines.length;
    const body = lines.slice(i + 1, end).join("\n");
    if (body.includes("Stats and features")) continue;
    const foot = body.match(/Last updated (\d+ \w+ \d{4}) \\?\| Closed Beta (v[\d.]+)<br \/>Included in ([^<\n]+)/);
    if (!foot) continue;
    const id = slug(name);
    const kind = /^origins?$/i.test(sec) ? "origin" : /^careers?$/i.test(sec) || /occupations/i.test(page.title) ? "career" : CORE_ORIGINS.has(id) ? "origin" : "";
    if (!kind) continue;
    const textLines = body.split("\n");
    const features = [];
    const blurbParts = [];
    for (const raw of textLines) {
      const m = raw.match(/<i><b>([^<]+?)<\/b><\/i>(?:<b>\s*<\/b>)?(.*)$/);
      if (m) {
        const nm = m[1].replace(/[:\s]+$/g, "").trim();
        const tx = clean(m[2]).replace(/^[:\s]+/, "");
        if (nm && tx) features.push({ name: nm, text: tx });
      } else if (!features.length && raw.trim() && !/^(---|<p color|<\/?p>|Last updated)/.test(raw.trim()) && !/Last updated/.test(raw)) blurbParts.push(raw);
    }
    const blurb = clean(blurbParts.join(" ")).replace(/\s*You gain the following:?$/i, "");
    entries.push({ id, kind, name, book: BOOK(foot[3]), blurb, features, updated: foot[1], release: foot[2], page: page.title });
  }
}

// A copy of an entry may carry no book ("XX") or an older date: keep the one that names a book, then the newer one
const when = (d) => Date.parse(d + " UTC") || 0;
const best = new Map();
for (const e of entries) {
  const key = `${e.kind}/${e.id}`;
  const have = best.get(key);
  if (!have || (!have.book && e.book) || (!!have.book === !!e.book && when(e.updated) >= when(have.updated))) best.set(key, e);
}
const out = [...best.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
fs.mkdirSync("content/entries", { recursive: true });
fs.writeFileSync("content/entries/entries.json", JSON.stringify({ generatedAt: new Date().toISOString(), entries: out }, null, 1) + "\n");
console.log(`${out.length} entries written to content/entries/entries.json`);
for (const e of out) console.log(`  ${e.kind.padEnd(7)} ${e.name} [${e.book || "no book"}] ${e.features.length} features${e.blurb ? "" : ", NO BLURB"}`);
