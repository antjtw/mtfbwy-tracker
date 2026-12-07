import { beforeEach, expect, it } from "vitest";
import { resetRateLimits, tooMany } from "./rateLimit";

beforeEach(resetRateLimits);

it("allows a few tries, then blocks, then lets people back in after the window", () => {
  for (let i = 0; i < 3; i++) expect(tooMany("k", 3, 1000, 1000 + i)).toBe(false);
  expect(tooMany("k", 3, 1000, 1010)).toBe(true);
  expect(tooMany("other", 3, 1000, 1010)).toBe(false);
  expect(tooMany("k", 3, 1000, 5000)).toBe(false);
});
