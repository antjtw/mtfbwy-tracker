import { describe, expect, it } from "vitest";
import rules from "../../content/rules/rules.json";
import { TRAIT_TEXT } from "./data/skillInfo";

describe("trait descriptions", () => {
  it("are the ones in the rulebook", () => {
    const all: string[] = [];
    const walk = (list: { html: string; children: unknown[] }[]) => list.forEach((s) => { all.push(s.html); walk(s.children as never); });
    walk(rules.sections as never);
    const text = all.join(" ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    for (const line of Object.values(TRAIT_TEXT)) expect(text).toContain(line);
  });
});
