import { describe, expect, it } from "vitest";
import { enabledProviders } from "./oauth";

describe("enabledProviders", () => {
  it("lists only known providers, ignoring case and spaces", () => {
    expect(enabledProviders("Google, discord ,apple,,facebook")).toEqual(["google", "discord"]);
  });
  it("is empty when nothing is set", () => {
    expect(enabledProviders(undefined)).toEqual([]);
    expect(enabledProviders("")).toEqual([]);
  });
});
