import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// design/tokens.json is read from the Luminous file in Figma; the CSS must say the same.
// :root holds the Lg value, the max-width 768px block overrides what changes at Sm.
const css = readFileSync("app/globals.css", "utf8");
const tokens = JSON.parse(readFileSync("design/tokens.json", "utf8")) as {
  colour: Record<string, { css: string | null; value: string }>;
  responsive: Record<string, { css: string | null; lg: number; sm: number }>;
  radius: Record<string, { css: string; value: number }>;
};
const block = (start: string) => {
  const open = css.indexOf("{", css.indexOf(start));
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(open, i);
  }
  return "";
};
const root = block(":root {");
const small = block("@media (max-width: 768px)");
const read = (src: string, name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(src)?.[1].trim();

describe("design tokens: colour", () => {
  for (const [figma, t] of Object.entries(tokens.colour)) {
    if (!t.css) continue;
    it(`${figma} is ${t.value} in ${t.css}`, () => expect(read(root, t.css!)).toBe(t.value));
  }
});

describe("design tokens: responsive", () => {
  for (const [figma, t] of Object.entries(tokens.responsive)) {
    if (!t.css) continue;
    it(`${figma} is ${t.lg}px at Lg and ${t.sm}px at Sm in ${t.css}`, () => {
      expect(read(root, t.css!)).toBe(`${t.lg}px`);
      expect(read(small, t.css!) ?? `${t.lg}px`).toBe(`${t.sm}px`);
    });
  }
});

describe("design tokens: radius", () => {
  for (const [figma, t] of Object.entries(tokens.radius)) {
    it(`${figma} is ${t.value}px in ${t.css}`, () => expect(read(root, t.css)).toBe(`${t.value}px`));
  }
});
