import { expect, it } from "vitest";
import { maskEmail } from "./rules";

it("masks an email but keeps the domain and first letter", () => {
  expect(maskEmail("anthony@example.com")).toBe("a******@example.com");
  expect(maskEmail("jo@example.com")).toBe("j**@example.com");
  expect(maskEmail("nonsense")).toBe("");
});
