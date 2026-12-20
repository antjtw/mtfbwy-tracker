import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readBody } from "./http";

describe("the Welcome step (choose a username after signing in with Google or Discord)", () => {
  it("cannot read a request body twice, so the route must read it once", async () => {
    const req = new Request("http://x.test/api/account/complete", { method: "POST", body: JSON.stringify({ username: "itsyaboinaoise" }) });
    expect(await readBody(req)).toEqual({ username: "itsyaboinaoise" });
    expect(await readBody(req)).toEqual({}); // the second read is empty: this is what used to reject every new username
  });

  it("the route reads the body once", () => {
    const src = readFileSync(new URL("../../app/api/account/complete/route.ts", import.meta.url), "utf8");
    expect(src.match(/readBody\(req\)/g)).toHaveLength(1);
  });
});
