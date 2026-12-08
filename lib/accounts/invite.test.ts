import { describe, expect, it } from "vitest";
import { inviteCodes, inviteOk, inviteRequired } from "./invite";

describe("beta invite codes", () => {
  it("is open when no codes are set", () => {
    expect(inviteRequired("")).toBe(false);
    expect(inviteRequired(undefined)).toBe(false);
    expect(inviteOk("", "")).toBe(true);
  });
  it("requires one of the codes, ignoring case and spaces", () => {
    const raw = " Rebel-Base , hoth ,";
    expect(inviteCodes(raw)).toEqual(["rebel-base", "hoth"]);
    expect(inviteRequired(raw)).toBe(true);
    expect(inviteOk("  REBEL-base ", raw)).toBe(true);
    expect(inviteOk("endor", raw)).toBe(false);
    expect(inviteOk("", raw)).toBe(false);
  });
});
