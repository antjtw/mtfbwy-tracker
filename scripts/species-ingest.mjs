#!/usr/bin/env node
/**
 * Species from Notion into content/species/species.json.
 *
 *   npm run species:ingest <folder of notion-fetch JSON files>
 *
 * Each file is the result of fetching one rulebook page (the playtest manual or a source book). Every species on them is a
 * "### Name" block with a "Stats and features" toggle; this reads the blurb, the stats table, the languages, the named
 * features and any subspecies, plus which book and release the entry says it belongs to. The builder and the rules read the
 * result, so the wording lives in Notion once.
 */
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: npm run species:ingest <folder of notion-fetch JSON files>");
  process.exit(1);
}

const decode = (s) =>
  s
    .replace(/&nbsp;| /g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\\\|/g, "|")
    .replace(/\\([*_~`\[\]])/g, "$1");
const clean = (s) => decode(s.replace(/<mention [^>]*>([^<]*)<\/mention>/g, "$1").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim();
const slug = (n) => n.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The balanced <toggle>…</toggle> starting at index i: returns its inner text and where it ends */
function toggleAt(s, i) {
  const re = /<toggle>|<\/toggle>/g;
  re.lastIndex = i;
  let depth = 0;
  let m;
  while ((m = re.exec(s))) {
    depth += m[0] === "<toggle>" ? 1 : -1;
    if (depth === 0) return { inner: s.slice(i + 8, m.index), end: m.index + 9 };
  }
  return { inner: s.slice(i + 8), end: s.length };
}

/** Top-level child toggles of a region of text */
function childToggles(s) {
  const out = [];
  let i = s.indexOf("<toggle>");
  while (i >= 0) {
    const t = toggleAt(s, i);
    out.push(t.inner);
    i = s.indexOf("<toggle>", t.end);
  }
  return out;
}

/** "<i><b>Name:</b></i> text" lines: the named abilities */
function featuresIn(s) {
  const out = [];
  for (const raw of s.split("\n")) {
    const m = raw.match(/<i><b>([^<]+?)<\/b><\/i>(?:<b>\s*<\/b>)?(.*)$/);
    if (!m) continue;
    const name = m[1].replace(/[:\s]+$/g, "").trim();
    const text = clean(m[2]).replace(/^[:\s]+/, "");
    if (name && text) out.push({ name, text });
  }
  return out;
}

function parseBlock(book, lines, start, end) {
  const name = lines[start].replace(/^#+\s*/, "").trim();
  const body = lines.slice(start + 1, end).join("\n");
  const stats = body.indexOf("<toggle>\n<b>Stats and features</b>");
  if (stats < 0) return null;
  const blurb = clean(body.slice(0, stats).replace(/<synced[^>]*>/g, ""));
  const statsInner = toggleAt(body, stats).inner;

  const facts = {};
  for (const m of statsInner.slice(0, statsInner.indexOf("</table>")).matchAll(/<tr>\s*<td>\s*<b>([\s\S]*?)<\/b>\s*<\/td>\s*<td>\s*([\s\S]*?)\s*<\/td>/g)) facts[clean(m[1])] = clean(m[2]);

  const afterTable = statsInner.slice(statsInner.indexOf("</table>") + 8);
  let kinds = null;
  let rest = afterTable;
  const sel = afterTable.search(/<toggle>\s*<i><b>Select (a|an|only)/);
  if (sel >= 0) {
    const t = toggleAt(afterTable, sel);
    const label = clean(t.inner.split("\n").find((l) => /Select/.test(l)) ?? "").replace(/^Select (a|an) /i, "");
    const subs = childToggles(t.inner.slice(t.inner.indexOf("</i>") + 4)).map((x) => {
      const nm = clean(x.split("\n").find((l) => /<b>/.test(l)) ?? "");
      const after = x.slice(x.indexOf("</b>") + 4);
      const facts = {};
      for (const m of after.matchAll(/<tr>\s*<td>\s*<b>([\s\S]*?)<\/b>\s*<\/td>\s*<td>\s*([\s\S]*?)\s*<\/td>/g)) facts[clean(m[1])] = clean(m[2]);
      const noTable = after.replace(/<table>[\s\S]*?<\/table>/g, "");
      const intro = clean(noTable.split("\n").filter((l) => l.trim() && !/<i><b>/.test(l) && l.trim() !== "---").join(" "));
      return { id: slug(nm), name: nm, summary: intro, facts, features: featuresIn(noTable) };
    });
    kinds = { label, options: subs };
    rest = afterTable.slice(0, sel) + afterTable.slice(t.end);
  }
  const all = featuresIn(rest);
  const lang = all.find((f) => /^languages? spoken$/i.test(f.name));
  const features = all.filter((f) => f !== lang);
  const foot = clean(rest.match(/<p color="gray">([\s\S]*?)<\/p>/)?.[1] ?? "");
  const updated = foot.match(/Last updated (\d+ \w+ \d{4})/)?.[1];
  const release = foot.match(/Closed Beta (v[\d.]+)/)?.[1];
  const included = foot.match(/Included in (.+)$/)?.[1]?.trim();
  return { id: slug(name), name, book: included ?? book, blurb, facts, languages: lang?.text ?? "", kinds, features, updated, release, source: book };
}

const species = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const page = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const lines = page.text.split("\n");
  const heads = [];
  lines.forEach((l, i) => {
    if (/^#{1,4} \S/.test(l)) heads.push(i);
  });
  for (let h = 0; h < heads.length; h++) {
    const start = heads[h];
    const next = heads[h + 1] ?? lines.length;
    if (!lines.slice(start, Math.min(next, start + 14)).some((l) => l.includes("Stats and features"))) continue;
    // The block ends at the first rule that is not inside one of its toggles (subspecies carry their own), or at the next heading
    let depth = 0;
    let end = Math.min(next, lines.length);
    for (let i = start + 1; i < end; i++) {
      depth += (lines[i].match(/<toggle>/g) ?? []).length - (lines[i].match(/<\/toggle>/g) ?? []).length;
      if (depth <= 0 && lines[i].trim() === "---") {
        end = i;
        break;
      }
    }
    const s = parseBlock(page.title, lines, start, end);
    // Companions and other stat blocks share the layout; species have a damage threshold
    if (s && s.facts["Species Damage Threshold"]) species.push(s);
  }
}

// Some pages list a species twice (a synced copy): keep the fuller one
const byId = new Map();
for (const s of species) {
  const have = byId.get(s.id);
  const size = (x) => x.features.length + (x.kinds?.options.length ?? 0) + Object.keys(x.facts).length;
  if (!have || size(s) >= size(have)) byId.set(s.id, s);
}
const out = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
fs.mkdirSync("content/species", { recursive: true });
fs.writeFileSync("content/species/species.json", JSON.stringify({ generatedAt: new Date().toISOString(), species: out }, null, 1) + "\n");
console.log(`${out.length} species written to content/species/species.json`);
for (const s of out) console.log(`  ${s.name} (${s.book}): ${s.features.length} features, ${s.kinds ? s.kinds.options.length + " " + s.kinds.label : "no kinds"}, languages: ${s.languages ? "yes" : "NO"}`);
