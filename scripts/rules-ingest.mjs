/*
 * Turns the rulebook page exported from Notion (notion-fetch output, JSON with a `text` field) into content/rules/rules.json:
 * a tree of sections (the five parts, their sections and sub-sections) with the HTML for each.
 *
 *   node scripts/rules-ingest.mjs <notion-fetch.json>
 *
 * Notion's heading toggles become sections. Plain toggles become collapsible <details>. Markdown headings inside
 * synced blocks (the species list) become sub-sections too. The Legal Information toggle is left out: the site has its own Legal page.
 */
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

const input = process.argv[2];
if (!input) {
  console.error("Usage: node scripts/rules-ingest.mjs <notion-fetch.json>");
  process.exit(1);
}
const page = JSON.parse(fs.readFileSync(input, "utf8"));
const text = page.text;
const body = text.slice(text.indexOf("<content>") + "<content>".length, text.indexOf("</content>"));

/* ---------- 1. Tags into a tree ---------- */
const TAG = /^(\s*)<(\/?)(toggle|callout|quote|table|colgroup|tr|td|ul|li|p|synced-block-reference)(\s[^>]*)?>\s*$/;
const attrsOf = (s = "") => Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

const root = { tag: "root", attrs: {}, kids: [] };
const stack = [root];
for (const line of body.split("\n")) {
  if (/^\s*<col\s[^>]*\/>\s*$/.test(line)) continue;
  const m = line.match(TAG);
  const top = stack[stack.length - 1];
  if (m && m[3] === "p") continue; // paragraph wrappers inside lists: the text carries on as list content
  if (m && !m[2]) {
    const node = { tag: m[3], attrs: attrsOf(m[4]), kids: [] };
    top.kids.push(node);
    stack.push(node);
  } else if (m && m[2]) {
    if (stack.length > 1) stack.pop();
  } else {
    const last = top.kids[top.kids.length - 1];
    if (last && last.text !== undefined) last.text.push(line);
    else top.kids.push({ text: [line] });
  }
}

/* ---------- 2. Markdown and HTML out ---------- */
const clean = (html) =>
  sanitizeHtml(html, {
    allowedTags: ["p", "b", "strong", "i", "em", "u", "s", "br", "span", "a", "ul", "ol", "li", "table", "thead", "tbody", "tr", "th", "td", "blockquote", "details", "summary", "aside", "div", "h4", "h5", "h6", "code", "hr", "sup", "sub"],
    allowedAttributes: { a: ["href", "target", "rel"], span: ["class"], aside: ["class"], div: ["class", "tabindex"], details: ["class", "open"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan"], table: ["class"] },
    transformTags: {
      a: (tag, attribs) => {
        const href = attribs.href ?? "";
        // Links to other Notion pages can't be followed from here: keep the words, drop the link
        if (!/^https?:\/\//.test(href) || /notion\.(so|com|site)/.test(href)) return { tagName: "span", attribs: {} };
        return { tagName: "a", attribs: { href, target: "_blank", rel: "noopener noreferrer" } };
      },
    },
    allowedClasses: { span: ["c-*", "mention", "callout-icon"], aside: ["callout", "tone-*"], table: ["header-row", "header-col"], details: ["fold"], div: ["callout-body", "table-wrap"] },
  });

function dedent(lines) {
  const real = lines.filter((l) => l.trim());
  if (!real.length) return "";
  const n = Math.min(...real.map((l) => l.match(/^\s*/)[0].length));
  return lines.map((l) => l.slice(Math.min(n, l.match(/^\s*/)[0].length))).join("\n");
}

const colour = (html) =>
  html
    .replace(/<span color="([a-z]+?)(?:_bg)?">/g, (_, c) => `<span class="c-${c}">`)
    .replace(/<mention [^>]*>([^<]*)<\/mention>/g, '<span class="mention">$1</span>');

function md(lines, inline = false) {
  const src = colour(dedent(lines));
  if (!src.trim()) return "";
  return inline ? marked.parseInline(src) : marked.parse(src);
}

const plainTitle = (lines) =>
  colour(lines.find((l) => l.trim()) ?? "")
    .replace(/<[^>]+>/g, "")
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim();

const emojiOnly = (s) => (s && !s.startsWith("notion://") && s.length <= 8 ? s : "");

/** HTML for a node that is not a section heading */
function nodeHtml(n) {
  switch (n.tag) {
    case "synced-block-reference":
      return kidsHtml(n.kids);
    case "toggle": {
      const [first, ...rest] = n.kids;
      const titleLines = first?.text ? first.text : [];
      const idx = titleLines.findIndex((l) => l.trim());
      const title = idx >= 0 ? md([titleLines[idx]], true) : "";
      const after = first?.text ? [{ text: titleLines.slice(idx + 1) }, ...rest] : n.kids;
      return `<details class="fold"><summary>${title}</summary>${kidsHtml(after, true)}</details>`;
    }
    case "callout": {
      const tone = (n.attrs.color ?? "gray_bg").replace(/_bg$/, "");
      const icon = emojiOnly(n.attrs.icon);
      const body = kidsHtml(n.kids, true);
      // The playlist link lives on the Rules page and feedback in the site banner, so these two callouts are left out of the text
      if (/open\.spotify\.com|forms\.gle/.test(body)) return "";
      return `<aside class="callout tone-${tone}">${icon ? `<span class="callout-icon" aria-hidden="true">${icon}</span>` : ""}<div class="callout-body">${body}</div></aside>`;
    }
    case "quote":
      return `<blockquote>${kidsHtml(n.kids, true)}</blockquote>`;
    case "ul":
      return `<ul>${n.kids.filter((k) => k.tag === "li").map((li) => `<li>${md(li.kids.flatMap((k) => k.text ?? []), true)}</li>`).join("")}</ul>`;
    case "table": {
      const headRow = n.attrs["header-row"] === "true";
      const headCol = n.attrs["header-column"] === "true";
      const rows = n.kids.filter((k) => k.tag === "tr");
      const out = rows.map((tr, ri) => {
        const cells = tr.kids.filter((k) => k.tag === "td").map((td, ci) => {
          const inner = kidsHtml(td.kids, true).replace(/^<p>([\s\S]*?)<\/p>\s*$/, "$1");
          return ri === 0 && headRow ? `<th>${inner}</th>` : ci === 0 && headCol ? `<th>${inner}</th>` : `<td>${inner}</td>`;
        });
        return `<tr>${cells.join("")}</tr>`;
      });
      return `<div class="table-wrap" tabindex="0"><table class="${[headRow ? "header-row" : "", headCol ? "header-col" : ""].filter(Boolean).join(" ")}"><tbody>${out.join("")}</tbody></table></div>`;
    }
    default:
      return kidsHtml(n.kids ?? [], true);
  }
}

function kidsHtml(kids, plain = false) {
  return kids.map((k) => (k.text ? md(k.text) : nodeHtml(k))).join("");
}

/* ---------- 3. Sections ---------- */
const used = new Set();
function uniqueId(title) {
  const base = title.toLowerCase().replace(/[’']/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
}
const section = (title, level) => ({ id: uniqueId(title), title, level: Math.min(4, Math.max(1, level)), html: "", children: [] });
const levelOfHeading = (n) => Number((n.attrs.heading ?? "h2").slice(1));

const top = [];
let preface = "";

/** Fills `base` (a section) from a list of child nodes. Headings open sub-sections; everything else is the section's own content. */
function walk(kids, base, inSection = true) {
  const open = [base]; // sections open in this container, outermost first
  const cur = () => open[open.length - 1];
  const openSection = (title, level) => {
    while (open.length > 1 && open[open.length - 1].level >= level) open.pop();
    const parent = open[open.length - 1];
    const s = section(title, Math.max(level, parent.level + 1));
    parent.children.push(s);
    open.push(s);
    return s;
  };
  for (const k of kids) {
    if (k.text) {
      if (!inSection) {
        cur().html += md(k.text);
        continue;
      }
      // Split on markdown headings (the species names in the synced list, and similar)
      let chunk = [];
      const flush = () => {
        if (chunk.length) cur().html += md(chunk);
        chunk = [];
      };
      for (const line of k.text) {
        const h = line.match(/^(#{1,4})\s+(.*)$/);
        if (h) {
          flush();
          openSection(plainTitle([h[2]]), h[1].length);
        } else chunk.push(line);
      }
      flush();
    } else if (k.tag === "toggle" && k.attrs.heading) {
      const first = k.kids[0]?.text ?? [];
      const idx = first.findIndex((l) => l.trim());
      const s = openSection(plainTitle([first[idx] ?? ""]), levelOfHeading(k));
      const rest = [{ text: first.slice(idx + 1) }, ...k.kids.slice(1)];
      walk(rest, s, true);
    } else if (k.tag === "synced-block-reference") {
      // Transparent: its headings and content belong to whatever section it sits in
      const inner = open.slice();
      walk(k.kids, cur(), inSection);
      void inner;
    } else {
      cur().html += nodeHtml(k);
    }
  }
}

/* Top level: callouts before the first part, the three leading toggles, then the five parts */
const holder = section("holder", 1);
holder.level = 0;
const tail = [];
for (const k of root.kids) {
  if (k.tag === "toggle" && !k.attrs.heading) {
    const title = plainTitle(k.kids[0]?.text ?? []);
    if (/^legal information$/i.test(title)) continue;
    const s = section(title, 1);
    const first = k.kids[0].text;
    const idx = first.findIndex((l) => l.trim());
    walk([{ text: first.slice(idx + 1) }, ...k.kids.slice(1)], s, false);
    tail.push(s);
  } else if (k.tag === "toggle" && k.attrs.heading) {
    walk([k], holder, true);
  } else if (k.text) {
    if (k.text.some((l) => l.trim())) preface += md(k.text);
  } else {
    preface += nodeHtml(k);
  }
}
const parts = [...holder.children, ...tail];
if (parts[0]) parts[0].html = preface + parts[0].html;

/* ---------- 4. Tidy and write ---------- */
let count = 0;
function finish(s) {
  s.html = clean(s.html);
  s.children.forEach(finish);
  count++;
}
parts.forEach(finish);
const sizeOf = (s) => s.html.length + s.children.reduce((a, c) => a + sizeOf(c), 0);

const out = {
  source: { title: page.title, url: page.url, editedAt: page.page_last_edited_at },
  generatedAt: new Date().toISOString(),
  sections: parts,
};
const file = path.join(process.cwd(), "content", "rules", "rules.json");
fs.writeFileSync(file, JSON.stringify(out));
console.log(`${count} sections, ${(sizeOf({ html: "", children: parts }) / 1024).toFixed(0)} KB of HTML -> ${path.relative(process.cwd(), file)}`);
for (const p of parts) console.log(`${p.level} ${p.title} (${p.children.length} sections)`);
