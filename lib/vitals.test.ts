import { describe, expect, it } from "vitest";
import { gapFor, gaugeSummary, gaugeView, helpLine, pieceCount, pieceStates, previewCount, stripLabel } from "./vitals";

describe("help line (gauges spec section 5), one test per row", () => {
  it("fewer than 6 marked", () => {
    expect(helpLine(8, 2)).toBe("No Willpower penalty yet. You can mark 4 more before action rolls lose 2.");
    expect(helpLine(8, 0)).toBe("No Willpower penalty yet. You can mark 6 more before action rolls lose 2.");
  });
  it("exactly 6 marked with more left", () => {
    expect(helpLine(8, 6)).toBe("No Willpower penalty yet. The next one you mark takes 2 off action rolls.");
  });
  it("more than 6 marked, some left", () => {
    expect(helpLine(8, 7)).toBe("Your action rolls lose 2. Mark 1 more and you fall Unconscious.");
    // The number of slots left and the penalty both follow the sheet, not a fixed sentence
    expect(helpLine(12, 9)).toBe("Your action rolls lose 6. Mark 3 more and you fall Unconscious.");
  });
  it("none left", () => {
    expect(helpLine(8, 8)).toBe("You have no Willpower left. You're Unconscious until you clear a slot.");
    expect(helpLine(6, 6)).toBe("You have no Willpower left. You're Unconscious until you clear a slot.");
  });
  it("6 slots or fewer in all, some left", () => {
    expect(helpLine(6, 2)).toBe("You fall Unconscious when every Willpower slot is marked.");
    expect(helpLine(4, 0)).toBe("You fall Unconscious when every Willpower slot is marked.");
  });
});

describe("pieces", () => {
  const show = (s: string[]) => s.map((x) => ({ left: "L", costly: "C", marked: "m", locked: "x" })[x]).join("");

  it("one piece per slot for Hit Points and armour, always 12 for Willpower", () => {
    for (const n of [1, 2, 3, 6, 7, 9, 12]) expect(pieceCount("hp", n)).toBe(n);
    expect(pieceCount("wp", 6)).toBe(12);
    expect(pieceCount("ar", 0)).toBe(1);
  });

  it("left first from 12 o'clock, then marked", () => {
    expect(show(pieceStates("hp", 6, 2))).toBe("LLLLmm");
    expect(show(pieceStates("ar", 3, 3))).toBe("mmm");
  });

  it("8 Willpower with 2 marked: 2 amber, 4 gold, 2 thin, 4 faint", () => {
    expect(show(pieceStates("wp", 8, 2))).toBe("CCLLLLmmxxxx");
  });

  it("marking 5 more leaves one amber piece", () => {
    expect(show(pieceStates("wp", 8, 7))).toBe("Cmmmmmmmxxxx");
  });

  it("no amber with 6 Willpower, 6 amber with 12", () => {
    expect(show(pieceStates("wp", 6, 0))).toBe("LLLLLLxxxxxx");
    expect(show(pieceStates("wp", 12, 0))).toBe("CCCCCCLLLLLL");
  });

  it("the gap is a fixed length whatever the number of pieces", () => {
    // The gap, turned back into length along the outline, is 11 on the large gauge and 8 on the mini, for any number of pieces
    for (const n of [1, 2, 3, 6, 9, 12]) expect((gapFor("hp", n, false) * 360.86) / n).toBeCloseTo(11, 5);
    expect((gapFor("ar", 3, true) * 381.27) / 3).toBeCloseTo(8, 5);
    expect(gapFor("hp", 0, false)).toBe(0);
    expect(gapFor("wp", 8, true)).toBeLessThan(gapFor("wp", 8, false));
  });

  it("a damage level previews only as many as are left", () => {
    expect(previewCount(4, 3)).toBe(3);
    expect(previewCount(1, 3)).toBe(1);
    expect(previewCount(0, 3)).toBe(0);
  });
});

describe("words inside a gauge", () => {
  it("normal: name, number left, of max", () => {
    const v = gaugeView("hp", 6, 2);
    expect([v.name, v.number, v.third]).toEqual(["Hit Points", "4", "of 6"]);
  });

  it("previewing damage: the number stays, the third line shows the minus", () => {
    const v = gaugeView("hp", 6, 2, 3);
    expect([v.number, v.third, v.thirdTone, v.previewFrom, v.previewCount]).toEqual(["4", "−3", "gold", 1, 3]);
  });

  it("previewing more than is left shows the smaller number, and pointing at it again after marking shows 1", () => {
    expect(gaugeView("hp", 6, 2, 8).third).toBe("−4");
    const after = gaugeView("hp", 6, 5, 3);
    expect([after.number, after.third]).toEqual(["1", "−1"]);
  });

  it("Willpower past 6 marked with some left shows the penalty", () => {
    const v = gaugeView("wp", 8, 7);
    expect([v.number, v.third, v.thirdTone, v.thirdBold]).toEqual(["1", "−2 to rolls", "warning", true]);
    expect(gaugeView("wp", 12, 9).third).toBe("−6 to rolls");
    expect(gaugeView("wp", 8, 6).third).toBe("of 8");
  });

  it("no Hit Points: Dying, red", () => {
    const v = gaugeView("hp", 6, 6);
    expect([v.number, v.third, v.thirdBold, v.red]).toEqual(["0", "Dying", true, true]);
  });

  it("no Willpower: Unconscious, red, not bold", () => {
    const v = gaugeView("wp", 8, 8);
    expect([v.number, v.third, v.thirdBold, v.red]).toEqual(["0", "Unconscious", false, true]);
  });

  it("no armour slots left: Broken, amber, not red", () => {
    const v = gaugeView("ar", 3, 3);
    expect([v.number, v.third, v.thirdTone, v.thirdBold, v.red]).toEqual(["0", "Broken", "warning", true, false]);
  });

  it("no armour worn: an en dash and None worn", () => {
    const v = gaugeView("ar", 0, 0);
    expect([v.number, v.third, v.none]).toEqual(["–", "None worn", true]);
  });

  it("damage over the slots there are never goes negative", () => {
    expect(gaugeView("hp", 6, 9).number).toBe("0");
  });
});

describe("what a screen reader hears", () => {
  it("each gauge", () => {
    expect(gaugeSummary("hp", 6, 2)).toBe("Hit Points: 4 of 6 left");
    expect(gaugeSummary("ar", 0, 0)).toBe("Armour: none worn");
  });
  it("the strip is one sentence", () => {
    expect(stripLabel({ hp_max: 6, hp_used: 2, ar_max: 3, ar_used: 1, wp_max: 8, wp_used: 2 })).toBe(
      "Vitals: 4 of 6 Hit Points, 2 of 3 armour and 6 of 8 Willpower left. Go to vitals",
    );
  });
});
