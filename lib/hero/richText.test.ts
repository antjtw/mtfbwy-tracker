import { describe, expect, it } from "vitest";
import { parseRichText } from "./richText";

describe("feature text", () => {
  it("splits paragraphs, bullets, steps and tables", () => {
    const blocks = parseRichText("Intro:\n- one\n- two\n  - nested\nThen:\n1. first\n2. second\nLevel | Range\n1-3 | Same planet");
    expect(blocks.map((b) => b.type)).toEqual(["p", "ul", "p", "ol", "table"]);
    expect(blocks[1]).toEqual({ type: "ul", items: [{ text: "one", sub: [] }, { text: "two", sub: ["nested"] }] });
    expect(blocks[4]).toEqual({ type: "table", rows: [["Level", "Range"], ["1-3", "Same planet"]] });
  });
});
