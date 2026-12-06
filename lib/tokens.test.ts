import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The design tokens in design/tokens.json come from Figma; the CSS must say the same
const css = readFileSync("app/globals.css", "utf8");
const tokens = JSON.parse(readFileSync("design/tokens.json", "utf8")) as Record<string, Record<string, { css: string; value: string }>>;
const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
const read = (name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(root)?.[1].trim();

describe("design tokens", () => {
  for (const group of ["colour", "spacing"]) {
    for (const [figma, t] of Object.entries(tokens[group])) {
      it(`${figma} is ${t.value} in ${t.css}`, () => {
        expect(read(t.css)).toBe(t.value);
      });
    }
  }
});
