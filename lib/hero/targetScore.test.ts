import { describe, expect, it } from "vitest";
import { progressFor, toolEffect } from "./targetScore";

describe("target score", () => {
  it("follows the rules table", () => {
    expect(progressFor("major_critical_success", 20, 48)).toMatchObject({ added: 48, complete: true });
    expect(progressFor("minor_critical_success", 9, 48).added).toBe(18);
    expect(progressFor("success_with_balance", 14, 48).added).toBe(14);
    expect(progressFor("success_with_despair", 14, 48).added).toBe(14);
    expect(progressFor("failure_with_balance", 7, 48).added).toBe(7);
    expect(progressFor("failure_with_despair", 7, 48).added).toBe(0);
    expect(progressFor("major_critical_failure", 3, 48).added).toBe(0);
    expect(progressFor("success_with_balance", -4, 48).added).toBe(0);
  });
  it("tools change the roll", () => {
    expect(toolEffect("none").modifier).toBe(-12);
    expect(toolEffect("expertise").note).toMatch(/2d6/);
  });
});
