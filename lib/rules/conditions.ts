import { RULES, type RuleSection } from "./data";

export interface RuleCondition {
  id: string;
  name: string;
  /** The rulebook's own wording, already cleaned when the rules were ingested */
  html: string;
}

const find = (list: readonly RuleSection[], id: string): RuleSection | undefined => {
  for (const s of list) {
    if (s.id === id) return s;
    const r = find(s.children, id);
    if (r) return r;
  }
  return undefined;
};

/** The conditions a Hero can have, read from the "Conditions" section of the rules so the wording lives in one place */
export function ruleConditions(sections: readonly RuleSection[] = RULES.sections): RuleCondition[] {
  const html = find(sections, "conditions")?.html ?? "";
  return [...html.matchAll(/<details class="fold"><summary><b>([^<]+?)\s*<\/b><\/summary>([\s\S]*?)<\/details>/g)].map((m) => ({
    id: m[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: m[1].trim(),
    html: m[2].trim(),
  }));
}
