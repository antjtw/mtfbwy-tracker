import { describe, expect, it } from "vitest";
import { markPieces, searchRules } from "./search";

const sections = [
  { id: "a", title: "Combat", level: 1, html: "<p>Roll to <b>attack</b> an adversary.</p>", children: [{ id: "a1", title: "Attack rolls", level: 2, html: "<p>Add your modifier.</p>", children: [] }] },
  { id: "b", title: "Rest", level: 1, html: "<p>A short rest clears Willpower.</p>", children: [] },
];

describe("rules search", () => {
  it("finds sections by every word, title matches first, with the trail above", () => {
    const hits = searchRules(sections, "attack");
    expect(hits.map((h) => h.id)).toEqual(["a1", "a"]);
    expect(hits[0].trail).toEqual(["Combat"]);
    expect(hits.map((h) => h.part)).toEqual(["a", "a"]);
    expect(searchRules(sections, "short willpower").map((h) => h.id)).toEqual(["b"]);
    expect(searchRules(sections, "nothing here")).toEqual([]);
    expect(searchRules(sections, "  ")).toEqual([]);
  });
  it("marks the words that matched", () => {
    expect(markPieces("Roll to attack now", "attack").map((p) => p.hit)).toEqual([false, true, false]);
  });
});
