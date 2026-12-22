import { describe, expect, it } from "vitest";
import { emptyState, normalise, reduce, restOutcome, type Action, type AdventureState } from "./adventureState";

const player = (user: string, electorate = 4) => ({ user, gm: false, electorate });
const gm = { user: "gm", gm: true, electorate: 4 };
const go = (s: AdventureState, a: Action, c = player("p1")) => {
  const r = reduce(s, a, c);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe("shared adventure state", () => {
  it("reads an empty record as a fresh table", () => {
    expect(normalise({})).toEqual(emptyState());
    expect(normalise(null).focus.holder).toBe("heroes");
  });
  it("ticks Countdowns on every Hero roll, ends them at zero and passes the Focus on a failure", () => {
    let s = go(emptyState(), { type: "countdown.add", id: "a", label: "Wrath", value: 2, by: "h1" }).state;
    s = go(s, { type: "countdown.add", id: "b", label: "Assess", value: 4, by: "h2" }).state;
    const r1 = go(s, { type: "roll", failed: false }, player("p2"));
    expect(r1.state.countdowns.map((c) => c.value)).toEqual([1, 3]);
    const r2 = go(r1.state, { type: "roll", failed: true });
    expect(r2.state.countdowns.map((c) => c.label)).toEqual(["Assess"]);
    expect(r2.notes).toContain("Wrath ended");
    expect(r2.state.focus.holder).toBe("gm");
  });
  it("starts a rest on a majority or a tie, the proposer counting as yes", () => {
    expect(restOutcome({ a: true }, 4)).toBe("voting");
    expect(restOutcome({ a: true, b: true }, 4)).toBe("started");
    expect(restOutcome({ a: true, b: false, c: false, d: false }, 4)).toBe("refused");
    expect(restOutcome({ a: true }, 1)).toBe("started");
    let s = go(emptyState(), { type: "rest.propose", kind: "short" }).state;
    expect(s.rest?.status).toBe("voting");
    s = go(s, { type: "rest.vote", yes: true }, player("p2")).state;
    expect(s.rest?.status).toBe("started");
  });
  it("calls a rest off when the vote is lost", () => {
    let s = go(emptyState(), { type: "rest.propose", kind: "full" }, player("p1", 3)).state;
    s = go(s, { type: "rest.vote", yes: false }, player("p2", 3)).state;
    const r = go(s, { type: "rest.vote", yes: false }, player("p3", 3));
    expect(r.state.rest).toBeNull();
  });
  it("lets only the GM start, interrupt and switch ammunition; an interrupted full rest counts as short", () => {
    expect(reduce(emptyState(), { type: "rest.start", kind: "short" }, player("p1")).ok).toBe(false);
    expect(reduce(emptyState(), { type: "ammo", on: false }, player("p1")).ok).toBe(false);
    expect(reduce(emptyState(), { type: "rest.propose", kind: "short" }, gm).ok).toBe(false);
    let s = go(emptyState(), { type: "rest.start", kind: "full" }, gm).state;
    s = go(s, { type: "rest.interrupt" }, gm).state;
    expect(s.rest).toMatchObject({ status: "interrupted", gives: "short" });
    s = go(emptyState(), { type: "rest.start", kind: "short" }, gm).state;
    expect(go(s, { type: "rest.interrupt" }, gm).state.rest?.gives).toBe("none");
    expect(go(emptyState(), { type: "ammo", on: false }, gm).state.ammo).toBe(false);
  });
  it("lets the GM send an attack at a Hero and anyone clear it", () => {
    expect(reduce(emptyState(), { type: "incoming.send", id: "i", heroId: "h", attack: 17, damage: 8 }, player("p1")).ok).toBe(false);
    const s = go(emptyState(), { type: "incoming.send", id: "i", heroId: "h", attack: 17, damage: null }, gm).state;
    expect(s.incoming).toEqual({ id: "i", heroId: "h", attack: 17, damage: null });
    expect(go(s, { type: "incoming.clear" }).state.incoming).toBeNull();
    expect(reduce(emptyState(), { type: "incoming.send", id: "i", heroId: "h", attack: -1, damage: null }, gm).ok).toBe(false);
  });
  it("runs an area cast: the Hero opens it, the GM sets Difficulties, the Hero rolls, the GM can correct the hits", () => {
    let s = go(emptyState(), { type: "area.open", id: "a", heroId: "h", power: "Concussive Wave", range: "Near", count: 3 }).state;
    expect(reduce(s, { type: "area.targets", difficulties: [14, 16, 18] }, player("p1")).ok).toBe(false);
    expect(reduce(s, { type: "area.result", total: 17, outcome: "x", hits: [true, true, false] }, player("p1")).ok).toBe(false); // no Difficulties yet
    expect(reduce(s, { type: "area.targets", difficulties: [14, 16] }, gm).ok).toBe(false); // wrong count
    s = go(s, { type: "area.targets", difficulties: [14, 16, 18] }, gm).state;
    s = go(s, { type: "area.result", total: 17, outcome: "Success with Balance", hits: [true, true, false] }).state;
    expect(s.area?.hits).toEqual([true, true, false]);
    expect(reduce(s, { type: "area.override", hits: [true, false, false] }, player("p1")).ok).toBe(false);
    s = go(s, { type: "area.override", hits: [true, false, false] }, gm).state;
    expect(s.area?.hits).toEqual([true, false, false]);
    expect(go(s, { type: "area.clear" }).state.area).toBeNull();
  });
  it("lets the sender take back an offer nobody has accepted", () => {
    const offer = { id: "o", from: "a", fromName: "Ana", to: "b", toName: "Bo", kind: "hp" as const, amount: 1, source: "Patch Up" };
    const sent = go(emptyState(), { type: "offer.send", offer }).state;
    const back = go(sent, { type: "offer.withdraw", id: "o" });
    expect(back.state.offers).toEqual([]);
    expect(back.notes).toEqual([]);
    const taken = go(sent, { type: "offer.resolve", id: "o", accepted: true }).state;
    expect(go(taken, { type: "offer.withdraw", id: "o" }).notes).toEqual(["accepted"]);
  });
  it("passes an offer from one Hero to another until they accept or decline", () => {
    const offer = { id: "o", from: "a", fromName: "Ana", to: "b", toName: "Bo", kind: "hp" as const, amount: 1, source: "Patch Up" };
    let s = go(emptyState(), { type: "offer.send", offer }).state;
    expect(s.offers).toHaveLength(1);
    expect(reduce(s, { type: "offer.send", offer: { ...offer, id: "p", to: "a" } }, player("p1")).ok).toBe(false); // not to yourself
    const r = go(s, { type: "offer.resolve", id: "o", accepted: true });
    expect(r.state.offers).toEqual([]);
    expect(r.notes[0]).toBe("Bo accepted Patch Up from Ana");
    expect(reduce(r.state, { type: "offer.resolve", id: "o", accepted: true }, player("p1")).ok).toBe(false);
  });
  it("rejects bad Countdowns", () => {
    expect(reduce(emptyState(), { type: "countdown.add", id: "x", label: " ", value: 3, by: "h" }, player("p1")).ok).toBe(false);
    expect(reduce(emptyState(), { type: "countdown.add", id: "x", label: "A", value: 99, by: "h" }, player("p1")).ok).toBe(false);
  });
  it("closes a rest once every player has taken it", () => {
    let s = go(emptyState(), { type: "rest.start", kind: "short" }, gm).state;
    for (const u of ["a", "b", "c"]) s = go(s, { type: "rest.done" }, player(u)).state;
    expect(s.rest?.done).toHaveLength(3);
    const last = go(s, { type: "rest.done" }, player("d"));
    expect(last.state.rest).toBeNull();
    expect(last.notes[0]).toMatch(/Everyone/);
  });
  it("holds an Assess stance for its Countdown and lets each ally use the Priority Target bonus once", () => {
    let s = go(emptyState(), { type: "countdown.add", id: "cd1", label: "Assess: Target", value: 2, by: "v" }).state;
    s = go(s, { type: "assess.set", assess: { heroId: "v", heroName: "Vex", stance: "target", subject: "the sniper", bonus: 2, cdId: "cd1" } }).state;
    expect(s.assess?.stance).toBe("target");
    s = go(s, { type: "assess.spend", heroId: "a" }).state;
    s = go(s, { type: "assess.spend", heroId: "a" }).state;
    expect(s.assess?.spent).toEqual(["a"]);
    s = go(s, { type: "roll", failed: false }).state;
    const end = go(s, { type: "roll", failed: false });
    expect(end.state.assess).toBeNull();
    expect(end.notes.join(" ")).toMatch(/Assess stance ended/);
  });
  it("tracks who controls a system, which the GM can end", () => {
    let s = go(emptyState(), { type: "control.set", heroId: "h1", heroName: "Kaja" }).state;
    s = go(s, { type: "control.set", heroId: "h1", heroName: "Kaja" }).state;
    expect(s.controls).toHaveLength(1);
    const ended = go(s, { type: "control.end", heroId: "h1" }, gm);
    expect(ended.state.controls).toEqual([]);
    expect(ended.notes[0]).toMatch(/3 Despair/);
    const letGo = go(go(emptyState(), { type: "control.set", heroId: "h2", heroName: "Vex" }).state, { type: "control.end", heroId: "h2" });
    expect(letGo.notes[0]).toMatch(/let go/);
    expect(normalise({}).controls).toEqual([]);
  });
});
