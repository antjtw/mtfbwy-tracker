import { describe, expect, it } from "vitest";
import { adminEmails, isAdmin, isEnvAdmin } from "./roles";

describe("admin roles", () => {
  it("reads the server's list, ignoring case and spaces", () => {
    expect(adminEmails(" A@x.com, b@y.com ,, ")).toEqual(["a@x.com", "b@y.com"]);
    expect(adminEmails(undefined)).toEqual([]);
  });
  it("is an admin by flag or by being on the list, and nobody else", () => {
    expect(isEnvAdmin("A@X.com", "a@x.com")).toBe(true);
    expect(isAdmin({ is_admin: true }, "c@z.com", "")).toBe(true);
    expect(isAdmin({ is_admin: false }, "c@z.com", "a@x.com")).toBe(false);
    expect(isAdmin(null, "a@x.com", "a@x.com")).toBe(true);
    expect(isAdmin(null, "c@z.com", "")).toBe(false);
  });
});
