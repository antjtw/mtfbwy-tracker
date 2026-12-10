import type { RuleSection } from "./data";

export interface RuleHit {
  id: string;
  title: string;
  /** The part of the rulebook it sits in (a top-level section id) */
  part: string;
  /** The parts and sections above this one, outermost first */
  trail: string[];
  /** A short passage around the first match */
  snippet: string;
  score: number;
}

const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "’")
    .replace(/\s+/g, " ")
    .trim();

const words = (q: string) => q.toLowerCase().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}’'+-]/gu, "")).filter((w) => w.length > 0);

/** Every section whose title or text has all the words, titles first. Plain text matching: no index to build or keep. */
export function searchRules(sections: readonly RuleSection[], query: string, limit = 40): RuleHit[] {
  const ws = words(query);
  if (!ws.length) return [];
  const hits: RuleHit[] = [];
  const walk = (list: readonly RuleSection[], trail: string[], part = "") => {
    for (const s of list) {
      const text = plain(s.html);
      const hay = `${s.title} ${text}`.toLowerCase();
      if (ws.every((w) => hay.includes(w))) {
        const inTitle = ws.filter((w) => s.title.toLowerCase().includes(w)).length;
        const at = Math.max(0, text.toLowerCase().indexOf(ws.find((w) => text.toLowerCase().includes(w)) ?? ""));
        const start = Math.max(0, at - 60);
        const snippet = text ? `${start > 0 ? "…" : ""}${text.slice(start, start + 200).trim()}${start + 200 < text.length ? "…" : ""}` : "";
        hits.push({ id: s.id, title: s.title, part: part || s.id, trail, snippet, score: inTitle * 10 + (s.title.toLowerCase() === query.trim().toLowerCase() ? 50 : 0) - trail.length });
      }
      walk(s.children, [...trail, s.title], part || s.id);
    }
  };
  walk(sections, []);
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Split a snippet into plain and matching pieces so the page can mark the words found */
export function markPieces(snippet: string, query: string): { text: string; hit: boolean }[] {
  const ws = words(query).filter((w) => w.length > 1);
  if (!ws.length) return [{ text: snippet, hit: false }];
  const re = new RegExp(`(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return snippet.split(re).filter(Boolean).map((text) => ({ text, hit: ws.some((w) => text.toLowerCase() === w) }));
}
