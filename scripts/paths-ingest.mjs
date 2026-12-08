#!/usr/bin/env node
/**
 * Paths and archetypes from Notion into content/paths/paths.json.
 *
 *   npm run paths:ingest <folder of notion-fetch JSON files>
 *
 * Reads "Shadows & Light: A Book of Paths". Each Path is a "### Name" block: a blurb, a "Proficiencies and bonuses" list, a toggle
 * or two for its resource (Faith, Fury, a die), and "Path archetypes", each with its blurb and its features at levels 1, 5 and 9.
 * Archetypes marked "Unavailable" are kept with available: false. Feature text keeps its lines: "- " bullets (indented for nested),
 * numbered steps, and "a | b" for table rows.
 */
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: npm run paths:ingest <folder of notion-fetch JSON files>");
  process.exit(1);
}
const decode = (s) => s.replace(/&nbsp;|\u00a0/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\\\|/g, "|").replace(/\\([*_~`\[\]])/g, "$1");
const strip = (s) => decode(s.replace(/<mention [^>]*>([^<]*)<\/mention>/g, "$1").replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "")).replace(/[ \t]+/g, " ").trim();
const slug = (n) => n.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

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
const toggles = (s) => {
  const out = [];
  let i = s.indexOf("<toggle>");
  while (i >= 0) {
    const t = toggleAt(s, i);
    out.push({ ...t, start: i });
    i = s.indexOf("<toggle>", t.end);
  }
  return out;
};

/** Notion markup to plain lines: bullets and numbers kept, table rows as "a | b", footers and empty lines dropped */
function lines(s) {
  const withRows = s
    .replace(/<ol>([\s\S]*?)<\/ol>/g, (_, body) => {
      let n = 0;
      return "\n" + [...body.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => `${++n}. ${strip(m[1])}`).join("\n") + "\n";
    })
    .replace(/<li>([\s\S]*?)<\/li>/g, (_, item) => `\n- ${strip(item)}\n`)
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<colgroup>[\s\S]*?<\/colgroup>/g, "")
    .replace(/<tr>([\s\S]*?)<\/tr>/g, (_, row) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => strip(c[1])).join(" | ") + "\n")
    .replace(/<\/?table[^>]*>/g, "\n");
  const out = [];
  for (const raw of withRows.split("\n")) {
    if (!raw.trim() || /^\s*<p color=|Last updated|^\s*---\s*$/.test(raw)) continue;
    const indent = (raw.match(/^[\t ]*/)[0].replace(/\t/g, "  ").length >= 2 ? "  " : "");
    const t = strip(raw);
    if (t) out.push(/^[-•] /.test(t) ? indent + t.replace(/^•/, "-") : t);
  }
  return out;
}

function archetypes(inner) {
  const out = [];
  for (const chunk of inner.split(/\n---\s*\n/)) {
    const head = chunk.match(/<b>([^<]+?)\s*<\/b>(.*)\n/);
    if (!head) continue;
    const name = decode(head[1]).trim();
    if (!name || /^(Features and abilities)$/i.test(name)) continue;
    const available = !/Unavailable/i.test(chunk.slice(0, chunk.indexOf("\n", head.index + 1) + 1));
    const tg = chunk.indexOf("<toggle>");
    const before = tg >= 0 ? chunk.slice(chunk.indexOf("\n", head.index) + 1, tg) : chunk.slice(chunk.indexOf("\n", head.index) + 1);
    const blurb = lines(before).join(" ");
    const features = [];
    if (tg >= 0) {
      const body = toggleAt(chunk, tg).inner;
      const re = /^<b>([^<]+?)\s*<\/b>\s*<i>\s*\(?(\d+)(?:st|nd|rd|th) level\)?\s*<\/i>\s*$/gm;
      const marks = [...body.matchAll(re)];
      marks.forEach((m, k) => {
        const text = lines(body.slice(m.index + m[0].length, marks[k + 1]?.index ?? body.length)).join("\n");
        features.push({ name: decode(m[1]).trim(), level: Number(m[2]), text });
      });
    }
    const updated = chunk.match(/Last updated (\d+ \w+ \d{4}) \\?\| Closed Beta (v[\d.]+)/);
    out.push({ id: slug(name), name, available, blurb, features, updated: updated?.[1], release: updated?.[2] });
  }
  return out;
}

const paths = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  const page = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  if (!/Book of Paths/i.test(page.title)) continue;
  const text = page.text;
  const heads = [...text.matchAll(/^### (.+)$/gm)];
  heads.forEach((h, k) => {
    const block = text.slice(h.index + h[0].length, heads[k + 1]?.index ?? text.length);
    const firstToggle = block.indexOf("<toggle>");
    const blurb = lines(block.slice(0, firstToggle)).join(" ");
    const out = { id: slug(h[1]), name: h[1].trim(), blurb, bonuses: [], sections: [], archetypes: [] };
    for (const t of toggles(block)) {
      const title = strip((t.inner.match(/<b>([\s\S]*?)<\/b>/) ?? [])[1] ?? "");
      const body = t.inner.slice(t.inner.indexOf("</b>") + 4);
      if (/^proficiencies and bonuses/i.test(title)) out.bonuses = lines(body).filter((l) => /^- /.test(l)).map((l) => l.slice(2));
      else if (/^path archetypes/i.test(title)) out.archetypes = archetypes(body);
      else if (/^path progress/i.test(title)) continue;
      else out.sections.push({ title, text: lines(body).join("\n") });
    }
    const foot = block.match(/Included in ([^<\n]+)/)?.[1]?.trim();
    out.book = /playtest manual/i.test(foot ?? "") ? "Core rules" : foot ?? "";
    paths.push(out);
  });
}
const byId = new Map();
for (const p of paths) {
  const have = byId.get(p.id);
  if (!have || p.archetypes.length >= have.archetypes.length) byId.set(p.id, p);
}
const out = [...byId.values()];
fs.mkdirSync("content/paths", { recursive: true });
fs.writeFileSync("content/paths/paths.json", JSON.stringify({ generatedAt: new Date().toISOString(), paths: out }, null, 1) + "\n");
console.log(`${out.length} paths written to content/paths/paths.json`);
for (const p of out) {
  console.log(`  ${p.name} [${p.book}] ${p.bonuses.length} bonuses, ${p.sections.length} sections`);
  for (const a of p.archetypes) console.log(`      ${a.name}${a.available ? "" : " (unavailable)"}: ${a.features.map((f) => f.level).join("/")}`);
}
