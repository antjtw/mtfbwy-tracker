import { expect, it } from "vitest";
import { maskEmail } from "./rules";

it("masks the middle of an email but keeps the domain", () => {
  expect(maskEmail("kkjdaniel@gmail.com")).toBe("kk*****el@gmail.com");
  expect(maskEmail("anthony@example.com")).toBe("an***ny@example.com");
  expect(maskEmail("jo@example.com")).toBe("j**@example.com");
  expect(maskEmail("nonsense")).toBe("");
});
