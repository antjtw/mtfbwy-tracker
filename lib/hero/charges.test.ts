import { describe, expect, it } from "vitest";
import { chargeKey, chargeKind, isChargeKey } from "./charges";

describe("prepared charges", () => {
  it("counts from the proficiency bonus or Intelligence, at least one", () => {
    expect(chargeKind("Sabotage charges")!.count({ proficiency: 3, INT: 0 })).toBe(3);
    expect(chargeKind("Combat Stims")!.count({ proficiency: 2, INT: -1 })).toBe(1);
    expect(chargeKind("Heavy ordnance")!.count({ proficiency: 2, INT: 4 })).toBe(4);
    expect(chargeKind("Dash")).toBeUndefined();
  });
  it("keys are safe to store", () => {
    expect(chargeKey("Field Snares")).toBe("charge:field-snares");
    expect(isChargeKey("charge:field-snares")).toBe(true);
    expect(isChargeKey("charge:../x")).toBe(false);
  });
});
