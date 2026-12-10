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

export const RULES = rules as unknown as {
  source: { title: string; url: string; editedAt: string };
  generatedAt: string;
  sections: RuleSection[];
};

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
