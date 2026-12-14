import { describe, expect, it } from "vitest";
import { emailProblem, passwordMessage, identifierKind, passwordProblems, safeNext, usernameProblem } from "./rules";

describe("password rules", () => {
  it("needs 8 characters, a number and an uppercase letter", () => {
    expect(passwordProblems("Abcdefg1")).toEqual([]);
    expect(passwordProblems("abcdefg1")).toEqual(["At least one uppercase letter"]);
    expect(passwordProblems("Abcdefgh")).toEqual(["At least one number"]);
    expect(passwordProblems("Ab1")).toEqual(["At least 8 characters"]);
    expect(passwordProblems("")).toHaveLength(3);
  });
});

describe("password message", () => {
  it("names only what is missing", () => {
    expect(passwordMessage("Abcdefg1")).toBeNull();
    expect(passwordMessage("")).toBe("You must create a password");
    expect(passwordMessage("abc")).toBe("Use at least 8 characters, including one number and one uppercase letter.");
    expect(passwordMessage("abcdefgh1")).toBe("Use at least 8 characters, including one number and one uppercase letter.");
  });
});

describe("usernames and emails", () => {
  it("accepts 3 to 20 letters, numbers and underscores", () => {
    expect(usernameProblem("Ant_W")).toBeNull();
    expect(usernameProblem("ab")).not.toBeNull();
    expect(usernameProblem("a".repeat(21))).not.toBeNull();
    expect(usernameProblem("has space")).not.toBeNull();
    expect(usernameProblem("a@b")).not.toBeNull();
  });
  it("checks email shape only", () => {
    expect(emailProblem("play@mtfbwyrpg.com")).toBeNull();
    expect(emailProblem("nope")).not.toBeNull();
    expect(emailProblem("")).not.toBeNull();
  });
  it("treats the log-in identifier as email only when it has an @", () => {
    expect(identifierKind("ant@example.com")).toBe("email");
    expect(identifierKind("Ant_W")).toBe("username");
    expect(identifierKind("  ")).toBe("empty");
  });
});

describe("safeNext", () => {
  it("keeps same-site paths and drops everything else", () => {
    expect(safeNext("/heroes")).toBe("/heroes");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});
