import { describe, expect, it } from "vitest";
import { newInviteCode } from "./invite";
import { cleanGroup, formatYear, groupProblems, looksLikeInviteCode } from "./rules";

describe("adventure group input", () => {
  it("accepts a title, a canon year and an era", () => {
    expect(groupProblems({ title: "The Hollow of Vael-Ketar", year: "19", era: "BBY", blurb: "" })).toEqual({});
    expect(cleanGroup({ title: "  Hollow  ", year: "19", era: "BBY", blurb: " x " })).toEqual({ title: "Hollow", year: 19, era: "BBY", blurb: "x", vttUrl: "" });
  });
  it("says what is wrong in words", () => {
    expect(groupProblems({ title: " ", year: "nineteen", era: "AD", blurb: "x".repeat(501) })).toEqual({
      title: "Give your adventure group a title",
      year: "Enter the year as a whole number, for example 19",
      era: "Choose BBY (before the Battle of Yavin) or ABY (after it)",
      blurb: "Keep the description to 500 characters or fewer",
    });
    expect(groupProblems({ title: "a", year: "100000", era: "ABY" }).year).toMatch(/between 0 and 99999/);
  });
  it("accepts an https tabletop link or none, and turns down anything else", () => {
    expect(groupProblems({ title: "a", year: 1, era: "ABY", vttUrl: "" })).toEqual({});
    expect(groupProblems({ title: "a", year: 1, era: "ABY", vttUrl: "https://app.roll20.net/join/123" })).toEqual({});
    for (const bad of ["roll20.net", "http://example.com", "javascript:alert(1)", "https://", "https://a b"]) {
      expect(groupProblems({ title: "a", year: 1, era: "ABY", vttUrl: bad }).vttUrl).toBeTruthy();
    }
  });
  it("writes the year as canon does", () => {
    expect(formatYear(19, "BBY")).toBe("19 BBY");
    expect(formatYear(3, "ABY")).toBe("3 ABY");
  });
  it("makes readable, hard to guess invite codes", () => {
    const a = newInviteCode();
    expect(a).toHaveLength(12);
    expect(looksLikeInviteCode(a)).toBe(true);
    expect(a).not.toBe(newInviteCode());
    expect(a).not.toMatch(/[01oil]/);
  });
});

describe("parseYear", () => {
  it("reads years with or without an era", async () => {
    const { parseYear } = await import("./rules");
    expect(parseYear("19 BBY")).toEqual({ year: 19, era: "BBY" });
    expect(parseYear("3aby")).toEqual({ year: 3, era: "ABY" });
    expect(parseYear("7")).toEqual({ year: 7, era: "BBY" });
    expect(parseYear("soon")).toBeNull();
  });
});
