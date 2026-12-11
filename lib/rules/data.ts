import rules from "../../content/rules/rules.json";

export interface RuleSection {
  id: string;
  title: string;
  /** 1 = a part of the rulebook, 2 = a section, 3 and 4 = sub-sections */
  level: number;
  html: string;
  children: RuleSection[];
}

export interface NavItem {
  id: string;
  title: string;
  level: number;
  children: NavItem[];
}

/**
 * The rules site shows the core rules only. A section's "Included in ..." footer says which book it belongs to: the Playtest manual
 * and the Core Rules are core, anything else (such as a path from an add-on collection) is a content pack and is left out here, so a
 * re-ingest of the Notion page can't bring it back. A section with no footer stays.
 */
const CORE_BOOK = /^(the )?(playtest manual|core rules)$/i;
const isAddOn = (html: string) => {
  const books = [...html.matchAll(/Included in ([^<\n|]+)/g)].map((m) => m[1].trim());
  return books.length > 0 && !books.some((b) => CORE_BOOK.test(b));
};
/** Callouts are asides in the source; inside the page they are notes, not landmarks of their own */
const asNotes = (html: string) => html.replace(/<aside\b/g, '<div role="note"').replace(/<\/aside>/g, "</div>");
export function coreOnly(sections: readonly RuleSection[]): RuleSection[] {
  return sections.filter((s) => !isAddOn(s.html)).map((s) => ({ ...s, html: asNotes(s.html), children: coreOnly(s.children) }));
}

const source = rules as unknown as {
  source: { title: string; url: string; editedAt: string };
  generatedAt: string;
  sections: RuleSection[];
};
export const RULES = { ...source, sections: coreOnly(source.sections) };

/** The contents tree: titles only, so the browser's navigation doesn't carry the whole rulebook */
export function navOf(sections: readonly RuleSection[]): NavItem[] {
  return sections.map((s) => ({ id: s.id, title: s.title, level: s.level, children: navOf(s.children) }));
}

/** Every id from the top part down to (and including) this one: what to open in the contents list */
export function pathTo(nav: readonly NavItem[], id: string, trail: string[] = []): string[] | null {
  for (const n of nav) {
    if (n.id === id) return [...trail, n.id];
    const inner = pathTo(n.children, id, [...trail, n.id]);
    if (inner) return inner;
  }
  return null;
}

/** Ids in reading order, for working out which heading you're on */
export function flatIds(nav: readonly NavItem[]): string[] {
  return nav.flatMap((n) => [n.id, ...flatIds(n.children)]);
}

/** The parts of the rulebook: each top-level section is a page of its own at /rules/<id> */
export const partsOf = (sections: readonly RuleSection[] = RULES.sections) => sections.map((s) => ({ id: s.id, title: s.title }));

/** Which part (top-level section id) each section id sits in, for links that arrive with only a section id */
export function partIndex(sections: readonly RuleSection[] = RULES.sections): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (s: RuleSection, part: string) => {
    out[s.id] = part;
    s.children.forEach((c) => walk(c, part));
  };
  sections.forEach((s) => walk(s, s.id));
  return out;
}

/** How many sections a part holds beneath it */
export const countSections = (s: RuleSection): number => s.children.reduce((n, c) => n + 1 + countSections(c), 0);
