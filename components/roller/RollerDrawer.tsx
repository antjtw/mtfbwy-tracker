"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { applyWillpower, criticalDamage, damageText, effectsOf, RESULT_HELP, resolveWithExtras, settle, type CritKind, type RollOutcome, type SettledRoll, willpowerPenalty } from "@/lib/dyad";
import { critFailureRow } from "@/lib/critFailureTable";
import { RadioBoxes } from "@/components/account/parts";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { costSentence, markPathCost, pathCostOwed, pathDiceRows, type PathDieRow, type PathDieSheet, type PathRoll } from "@/lib/hero/pathDice";
import { TRAITS, TRAIT_NAMES } from "@/lib/hero/types";
import type { DiceStage, DieSpec } from "./diceStage";
import { sendLocalFeedEvent } from "@/lib/feedEvent";
import { sheetChangeWords, wordsFor, type Change, type Fact, type SheetChange } from "@/lib/feedWords";
import { CreamDie, D20Flat, DieFlat, IconStepper } from "./rollerParts";

/*
 * The roll dialogue (Figma "Roll dialogues"). One dialogue, one state for which panel is showing. Pressing Roll closes the panel,
 * throws the dice across the page, and opens the result once they settle. Willpower and Despair are marked once, when the player presses
 * the main button on a result. It lives inside the Hero sheet, outside the tab panels, so it keeps its state while tabs change.
 */

type Panel = "configure" | "result" | "damage" | "damage-result" | "outcome" | "total";
type DieKeyN = "d4" | "d6" | "d8" | "d10" | "d12" | "d20";

export interface DamageRequest {
  /** The weapon's name, for "1d8+2 from your blaster pistol" */
  weapon: string;
  dice: Partial<Record<DieKeyN, number>>;
  flat: number;
  /** Extra bonuses with their names (Fury damage) */
  bonuses?: { name: string; amount: number }[];
}

/** Asks the roller to open ready for a particular check */
export interface RollRequest {
  /** Changes with every request, so asking twice for the same check still opens it */
  id: number;
  label: string;
  /** What sort of roll this is, for the title. "damage" opens Damage - Configure; a class die ("die") uses its own name. */
  kind: "skill" | "saving" | "trait" | "attack" | "casting" | "die" | "damage";
  /** The check's own modifier, applied automatically. For an attack it is the weapon's trait alone. */
  modifier: number;
  /** The first row's name when it isn't "[label] modifier" (an attack: "Agility modifier") */
  modifierLabel?: string;
  /** An attack's proficiency bonus, listed on its own row and added to the roll */
  proficiency?: { name: string; amount: number };
  /** Where Advantage or Disadvantage comes from. A check that has some rolls with one d6 for it already added; the player can set it to 0. */
  advantage?: string[];
  disadvantage?: string[];
  /** Effects tied to a situation. They are shown as a reminder but never added: the player adds the die only when the condition is met. */
  maybe?: { kind: "advantage" | "disadvantage" | "note"; source: string; text: string }[];
  /** A damage roll from a melee weapon, for the path die features that need one */
  melee?: boolean;
  /** A dice-only roll (a path die): configured with the damage layout */
  dice?: Partial<Record<DieKeyN, number>>;
  /** What the weapon deals. An attack that succeeds goes on to roll it; "damage" rolls it straight away. A weapon whose damage can't be read has none. */
  damage?: DamageRequest;
}

/** Defiant (humans and half-humans): the roller offers it on a failed-looking action roll */
export interface DefiantOffer {
  text: string;
  /** Already used since the last rest */
  used: boolean;
  /** Marks the use; resolves false if it could not be saved */
  use: () => Promise<boolean>;
  /** Gives the use back (Disregard roll after Defiant) */
  giveBack: () => void;
}

interface Props {
  characterId: string;
  wpUsed: number;
  wpMax: number;
  request?: RollRequest | null;
  /** Sets the number of marked Willpower slots on the sheet */
  setWillpower: (marked: number) => void;
  /** Adds Despair to the character's pool; resolves with the server's figure, or null if it couldn't be saved */
  addDespair: (body: { characterId: string; rollId: string; delta: number } & Record<string, unknown>) => Promise<{ value: number; clamped: boolean; applied: boolean } | null>;
  /** Reading someone else's sheet: every button still leads to the next panel, but nothing is marked */
  readOnly?: boolean;
  /** The Hero's path dice and the features that let them add one at a cost */
  pathSheet?: PathDieSheet;
  /** Dying doubles a path die's Willpower cost */
  dying?: boolean;
  /** The Hero's saved uses, so a once-per-rest feature already spent has no row */
  spent?: Record<string, number>;
  /** Marks a once-per-rest use on the ability (Targeted navigator). Resolves false if it couldn't be saved. */
  markUse?: (abilityKey: string) => Promise<boolean>;
  defiant?: DefiantOffer | null;
  /** Whose sheet this is, so its own notifications can say who. Left out on a sheet someone else is reading. `adventureId` is the running adventure the Hero is in, if any: rolls are sent to the server only then. */
  feed?: { adventureId: string | null; name: string; avatar: string | null };
}

const sign = (n: number) => (n >= 0 ? `+ ${n}` : `− ${Math.abs(n)}`);
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
const sentence = (n: string) => n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();

/** The extra dice a player can add. d4, d8 and d10 use the g-dice models, which show each number on three faces. */
const EXTRAS = [
  { key: "d4", sides: 4, spec: { type: "g4", look: "cream" } },
  { key: "d6", sides: 6, spec: { type: "d6", look: "cream" } },
  { key: "d8", sides: 8, spec: { type: "g8", look: "cream" } },
  { key: "d10", sides: 10, spec: { type: "g10", look: "cream" } },
  { key: "d12", sides: 12, spec: { type: "d12", look: "cream" } },
  { key: "d20", sides: 20, spec: { type: "d20", look: "cream" } },
] as const satisfies readonly { key: DieKeyN; sides: number; spec: DieSpec }[];
type ExtraKey = (typeof EXTRAS)[number]["key"];
type Extras = Record<ExtraKey, number>;
const MAX_EACH = 8;
const noExtras = (): Extras => ({ d4: 0, d6: 0, d8: 0, d10: 0, d12: 0, d20: 0 });
const bySides = (n: number) => EXTRAS.find((o) => o.sides === n)!;
const D4 = EXTRAS[0];

/** A throw's dice in order, with what each means, so the values can be dealt back out */
interface ThrowPlan {
  specs: DieSpec[];
  sides: number[];
}

interface TotalResult {
  title: string;
  text: string;
  dice: { value: number; label: string }[];
  /** Plain numbers after the dice: flat bonuses and a major critical's fixed damage */
  plain: { name: string; amount: number }[];
  total: number;
}

const DAMAGE_INTRO = "Roll your weapon’s damage. Add anything else that applies before you roll.";
const FREE_RIGHT = 400; // the dice settle clear of the result: 360px wide, 20px from the edge, and some air

export function RollerDrawer({ characterId, wpUsed, wpMax, request, setWillpower, addDespair, readOnly = false, pathSheet, dying = false, spent, markUse, defiant = null, feed }: Props) {
  const [open, setOpen] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [panel, setPanel] = useState<Panel>("configure");
  const [req, setReq] = useState<RollRequest | null>(null); // what is being rolled
  const [extraMod, setExtraMod] = useState("0");
  const [advCount, setAdvCount] = useState(0);
  const [disCount, setDisCount] = useState(0);
  const [pathOn, setPathOn] = useState<Record<string, boolean>>({});
  const [extras, setExtras] = useState(noExtras);
  const [noDyad, setNoDyad] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [roll, setRoll] = useState<RollOutcome | null>(null);
  const [penalty, setPenalty] = useState(0);
  const [pathVals, setPathVals] = useState<number[]>([]);
  const [extraDice, setExtraDice] = useState<{ key: ExtraKey; value: number }[]>([]);
  const [answer, setAnswer] = useState<"succeeded" | "failed" | null>(null);
  const [answerError, setAnswerError] = useState("");
  const [defiantD4, setDefiantD4] = useState<number | null>(null);
  const [defiantError, setDefiantError] = useState("");
  const [applied, setApplied] = useState<string[]>([]);
  const [applyError, setApplyError] = useState("");
  const [total, setTotal] = useState<TotalResult | null>(null);
  const [d20, setD20] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [working, setWorking] = useState(false);
  const [loadingDice, setLoadingDice] = useState(false);

  const stage = useRef<DiceStage | null>(null);
  const stageFailed = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const rollBtnRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const firstRadio = useRef<HTMLInputElement>(null);
  const fadeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wp = useRef({ used: wpUsed, max: wpMax });
  wp.current = { used: wpUsed, max: wpMax };
  const busy = useRef(false);
  const lockUntil = useRef(0);
  const appliedRef = useRef(false);
  const rollId = useRef("");
  const feedStep = useRef({ key: "", n: 0 });
  const changeRef = useRef<Change>({});
  /** What the roll did to this sheet, kept until the player is told */
  const sheetRef = useRef<SheetChange | null>(null);
  const lastDamage = useRef<{ key: string; amount: number; weapon: string; crit?: "minor" | "major" } | null>(null);
  const input = useRef<{ balance: number; despair: number; modifier: number; advantage: number[]; disadvantage: number[] } | null>(null);
  const defiantUsedHere = useRef(false);
  const committed = useRef<{ rows: PathDieRow[]; on: Record<string, boolean> }>({ rows: [], on: {} });
  const usesDone = useRef<Set<string>>(new Set());
  const costDone = useRef(false);
  const preset = useRef({ adv: 0, dis: 0 });
  const panelRef = useRef<Panel>("configure");
  panelRef.current = panel;
  const waiting = useRef(false); // a result is waiting to be answered
  const titleId = useId();

  const mode: "dyad" | "damage" | "die" = req?.kind === "damage" ? "damage" : req?.dice ? "die" : "dyad";
  const wpAdjust = willpowerPenalty(wpUsed);
  const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lg = () => typeof window !== "undefined" && window.innerWidth > 768;

  // Where the dice may land: on a large screen, clear of the result that will open on the right
  const freeArea = useCallback(() => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    return lg() ? { x0: 0, y0: 0, x1: Math.max(200, W - FREE_RIGHT), y1: H } : { x0: 0, y0: 0, x1: W, y1: H };
  }, []);

  /** Moves between panels while the dialogue stays open: scroll to the top, and ignore presses for 300ms */
  function go(next: Panel) {
    lockUntil.current = Date.now() + 300;
    setPanel(next);
    requestAnimationFrame(() => {
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
    });
  }
  const locked = () => Date.now() < lockUntil.current;

  function clearAll() {
    clearTimeout(fadeTimer.current);
    setRoll(null);
    setPathVals([]);
    setExtraDice([]);
    setAnswer(null);
    setAnswerError("");
    setDefiantD4(null);
    setDefiantError("");
    setApplied([]);
    setApplyError("");
    setTotal(null);
    setD20(null);
    appliedRef.current = false;
    costDone.current = false;
    usesDone.current = new Set();
    committed.current = { rows: [], on: {} };
    defiantUsedHere.current = false;
    waiting.current = false;
    input.current = null;
  }

  function configure(r: RollRequest | null) {
    clearAll();
    setReq(r);
    setExtraMod("0");
    setPathOn({});
    setExtras(noExtras());
    setNoDyad(false);
    setMoreOpen(false);
    setMessage("");
    preset.current = { adv: r?.advantage?.length ? 1 : 0, dis: r?.disadvantage?.length ? 1 : 0 };
    setAdvCount(preset.current.adv);
    setDisCount(preset.current.dis);
    setPanel("configure");
  }

  function show(opener?: HTMLElement | null) {
    if (!open) openerRef.current = opener ?? (document.activeElement as HTMLElement | null);
    setOpen(true);
  }

  /** Closes the dialogue for good and gives focus back to what opened it */
  const closeFor = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => (openerRef.current && document.contains(openerRef.current) ? openerRef.current : triggerRef.current)?.focus());
  }, []);

  /** Finished with this roll: forget it and close */
  function finishRoll() {
    waiting.current = false;
    closeFor();
    clearAll();
    setReq(null);
    setPanel("configure");
  }

  // Opened from the button at the corner: a plain action roll with nothing filled in, or the result that is waiting
  function openPlain() {
    if (rolling || busy.current) return;
    if (!waiting.current) configure({ id: 0, label: "", kind: "trait", modifier: 0 } as RollRequest & { plain?: boolean });
    show(triggerRef.current);
  }

  // A skill, saving roll, trait, attack, damage or class die asked for the roller
  useEffect(() => {
    if (!request) return;
    if (rolling || busy.current) return; // dice in the air: ignore
    if (waiting.current) {
      show(); // a result is still waiting: open that
      return;
    }
    configure(request);
    show();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  // Esc and the close button: close the panel and clear a configure; a waiting result waits; an outcome or damage total is Done
  const dismiss = useCallback(() => {
    if (rolling || busy.current) return;
    const p = panelRef.current;
    if (p === "result") {
      setOpen(false); // marks nothing: the roll waits, with the dot on the floating button
      requestAnimationFrame(() => (openerRef.current && document.contains(openerRef.current) ? openerRef.current : triggerRef.current)?.focus());
    } else finishRoll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling]);

  // The feed sits above the floating dice button until the dialogue (or the dice) take its place
  useEffect(() => {
    document.documentElement.dataset.roller = open || rolling ? "open" : "";
    return () => {
      delete document.documentElement.dataset.roller;
    };
  }, [open, rolling]);

  // Focus: Roll on a configure panel (a held key is ignored), the title on every other panel
  useEffect(() => {
    if (!open || rolling) return;
    const f = requestAnimationFrame(() => (panel === "configure" ? rollBtnRef.current : titleRef.current)?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(f);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, panel, rolling, dismiss]);

  useEffect(() => () => {
    clearTimeout(fadeTimer.current);
    stage.current?.dispose();
  }, []);

  // Load the 3D dice when a configure panel opens, so the first throw doesn't wait
  async function ensureStage() {
    if (stage.current || stageFailed.current) return;
    try {
      if (typeof window === "undefined" || !canvasRef.current) throw new Error("no canvas");
      const probe = document.createElement("canvas");
      if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) throw new Error("no webgl");
      const { createDiceStage } = await import("./diceStage");
      stage.current = await createDiceStage(canvasRef.current);
    } catch {
      stageFailed.current = true;
    }
  }
  useEffect(() => {
    if (!open || (panel !== "configure" && panel !== "damage") || reducedMotion() || stage.current || stageFailed.current) return;
    let live = true;
    setLoadingDice(true);
    void ensureStage().finally(() => live && setLoadingDice(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, panel]);

  /**
   * Closes the dialogue, throws the dice across the page and gives back what they show once they settle. With reduced motion, or without
   * 3D dice, the dialogue stays and plain random numbers are used after a short pause.
   */
  async function throwThese(specs: DieSpec[], sides: number[]): Promise<number[]> {
    const reduced = reducedMotion();
    busy.current = true;
    setRolling(true);
    if (!reduced) setOpen(false);
    requestAnimationFrame(() => statusRef.current?.focus());
    try {
      if (!reduced) await ensureStage();
      if (stage.current && !reduced) {
        const force = process.env.NODE_ENV !== "production" ? (window as unknown as { __dyadForce?: number[] }).__dyadForce : undefined;
        try {
          const area = process.env.NODE_ENV !== "production" ? (window as unknown as { __dyadArea?: { x0: number; y0: number; x1: number; y1: number } }).__dyadArea : undefined;
          const thrown = await stage.current.throwDice(area ?? freeArea(), specs, force);
          return thrown.values;
        } catch {
          stageFailed.current = true; // a model that wouldn't load: carry on without the animation
        }
      }
      await new Promise((r) => setTimeout(r, reduced ? 0 : 400));
      return sides.map((n) => 1 + Math.floor(Math.random() * n));
    } finally {
      busy.current = false;
      setRolling(false);
    }
  }

  const fadeLater = () => {
    clearTimeout(fadeTimer.current);
    fadeTimer.current = setTimeout(() => stage.current?.fade(), 2600);
  };

  // Which path die rows to offer on this panel, from the Hero's own features (lib/hero/pathDice.ts). Reading someone else's sheet shows the rows without costs.
  const pathRoll: PathRoll | null = !req
    ? null
    : panel === "damage" || req.kind === "damage"
      ? { kind: "damage", melee: !!req.melee }
      : req.kind === "die"
        ? { kind: "die" }
        : req.kind === "saving"
          ? { kind: "saving", trait: TRAITS.find((t) => TRAIT_NAMES[t] === req.label) }
          : { kind: req.label === "" ? "plain" : req.kind };
  const pathRows: PathDieRow[] =
    pathSheet && pathRoll && !(mode === "dyad" && panel === "configure" && noDyad)
      ? pathDiceRows(pathSheet, pathRoll, { wpUsed, wpMax, dying, spent }).map((r) => (readOnly ? { ...r, cost: 0, help: r.feature, disabled: false } : r))
      : [];
  const pathChosen = pathRows.filter((r) => pathOn[r.id]);
  const pathSpecs = pathChosen.flatMap((r) => Array.from({ length: r.count }, () => D4.spec as DieSpec));
  const pathTotalCount = pathChosen.reduce((n, r) => n + r.count, 0);
  /** Switching a row on: on damage only one may be on (one path die for each hit); on a Dyad roll one for each die */
  const switchPath = (row: PathDieRow, on: boolean) =>
    setPathOn((s) => {
      const damageRoll = pathRoll?.kind === "damage";
      const next = { ...s };
      if (on) for (const o of pathRows) if (damageRoll || o.die === row.die) delete next[o.id];
      if (on) next[row.id] = true;
      else delete next[row.id];
      return next;
    });

  /** The weapon's dice as numbers by sides */
  const weaponDice = (): Record<number, number> => {
    const out: Record<number, number> = {};
    for (const [k, c] of Object.entries(req?.damage?.dice ?? req?.dice ?? {})) if (c) out[Number(k.slice(1))] = c;
    return out;
  };
  const critNow = (): CritKind => {
    if (!roll || roll.pending) return "none";
    return roll.kind === "minor_critical_success" ? "minor" : roll.kind === "major_critical_success" ? "major" : "none";
  };
  const afterAttack = mode === "dyad" && !!req?.damage;
  const dmgCrit: CritKind = panel === "damage" && afterAttack ? critNow() : "none";
  const dmgSpec = req?.damage ? { dice: weaponDice(), flat: req.damage.flat, bonuses: req.damage.bonuses } : req?.dice ? { dice: weaponDice(), flat: 0, bonuses: [] } : null;
  const crit = dmgSpec ? criticalDamage(dmgSpec, dmgCrit) : null;

  /** The Roll button on a configure or damage panel */
  /** Tells the player about their own roll, at once, on their own sheet. This does not need a running adventure. Each call for one roll is the next step. */
  function tell(make: (hero: { name: string; owner: string }) => Fact, key = rollId.current, quiet = false): { fact: Fact; step: number } | null {
    if (!feed || readOnly || !key) return null;
    const st = feedStep.current;
    if (st.key !== key) feedStep.current = { key, n: 0 };
    const step = ++feedStep.current.n;
    const fact = make({ name: feed.name, owner: "self" });
    const w = wordsFor(fact, "self");
    // `quiet`: still a step of the roll for everyone else, but not shown to the roller (see "What a roll did to your sheet")
    if (!quiet) sendLocalFeedEvent({ key, step, title: w.title, body: w.body, avatar: feed.avatar });
    return { fact, step };
  }

  /** Tells everyone else in the adventure, through the server. Needs the running adventure. What it sends is the same as ever. */
  function send(fact: Fact, key: string, step: number) {
    if (!feed?.adventureId || readOnly) return;
    void fetch("/api/feed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ characterId, key, step, fact: JSON.parse(JSON.stringify(fact, (k, v) => (k === "owner" ? undefined : v))) }), keepalive: true }).catch(() => undefined);
  }

  /** Tells the feed about this roll: at once here, and to everyone else through the server */
  function emit(make: (hero: { name: string; owner: string }) => Fact, key = rollId.current, quiet = false) {
    const told = tell(make, key, quiet);
    if (told) send(told.fact, key, told.step);
  }

  /**
   * What the roll did to your own sheet, as a new notification once the change is made (never before, and never when it failed).
   * The first notification for the roll, if it is still showing, leaves as this one arrives. Only you get it: nothing is sent to the server.
   */
  function tellSheet(change: SheetChange, key = rollId.current) {
    if (!feed || readOnly || !key) return;
    const w = sheetChangeWords(change);
    sendLocalFeedEvent({ key: `${key}:sheet`, step: 1, title: w.title, body: w.body, avatar: feed.avatar, replaces: key });
  }
  /** The names of the features whose cost was marked, as the notification says them */
  const costFeature = () => {
    const names = chosenRows().filter((r) => r.feature && r.cost > 0).map((r) => r.feature as string);
    return names.length ? names.join(" and ") : undefined;
  };
  const whatOf = () => {
    const r = req;
    if (!r) return "custom";
    if (r.kind === "attack") return "attack";
    if (r.kind === "saving") return `${r.label.replace(/\s*saving( throw)?s?$/i, "")} saving`;
    return r.label.replace(/\s*modifier$/i, "") || "custom";
  };
  const critOf = (o: RollOutcome) => (o.pending ? undefined : o.kind === "major_critical_failure" ? ("failure" as const) : o.kind === "minor_critical_success" ? ("minor" as const) : o.kind === "major_critical_success" ? ("major" as const) : undefined);
  const landedFact = (o: RollOutcome, defiantOn = false) => (hero: { name: string; owner: string }): Fact => ({ kind: "roll_landed", hero, what: whatOf(), tone: o.tone, total: o.total, crit: critOf(o), die: o.balance, defiant: defiantOn || undefined });

  async function doRoll() {
    if (busy.current || rolling || loadingDice || locked() || !req) return;
    committed.current = { rows: pathRows, on: { ...pathOn } };
    usesDone.current = new Set();
    costDone.current = false;
    const extrasChosen = EXTRAS.flatMap((o) => Array.from({ length: extras[o.key] }, () => o));
    const isDamagePanel = panel === "damage" || mode !== "dyad";
    const dyad = !isDamagePanel && !noDyad;
    const extraFlat = parseInt(extraMod, 10) || 0;

    if (isDamagePanel || !dyad) {
      // Weapon dice (doubled on a minor critical, none on a major), path dice, added dice
      const weapon = isDamagePanel && crit ? Object.entries(crit.dice).flatMap(([s, c]) => Array.from({ length: c }, () => bySides(Number(s)))) : [];
      const specs = [...weapon.map((o) => o.spec as DieSpec), ...pathSpecs, ...extrasChosen.map((o) => o.spec as DieSpec)];
      const sides = [...weapon.map((o) => o.sides), ...pathChosen.flatMap((r) => Array(r.count).fill(4)), ...extrasChosen.map((o) => o.sides)];
      const values = specs.length ? await throwThese(specs, sides) : [];
      const w = values.slice(0, weapon.length);
      const path = values.slice(weapon.length, weapon.length + pathTotalCount);
      const more = values.slice(weapon.length + pathTotalCount);
      const bonuses = isDamagePanel && crit ? crit.bonuses : [];
      const plain: { name: string; amount: number }[] = [];
      if (isDamagePanel && crit) {
        if (crit.fixed != null) plain.push({ name: `${req.damage?.weapon ?? "Weapon"} at most`, amount: crit.fixed });
        else if (crit.flat) plain.push({ name: "Flat bonus", amount: crit.flat });
        if (crit.fixed == null) for (const b of bonuses) plain.push(b);
      } else if (!isDamagePanel && req.modifier) plain.push({ name: "Modifier", amount: req.modifier });
      if (extraFlat) plain.push({ name: "Additional modifier", amount: extraFlat });
      const dice = [...w.map((v) => ({ value: v, label: "Damage die" })), ...path.map((v) => ({ value: v, label: "Path die" })), ...more.map((v, i) => ({ value: v, label: `${extrasChosen[i].key} die` }))];
      const sum = dice.reduce((n, d) => n + d.value, 0) + plain.reduce((n, p) => n + p.amount, 0);
      const name = req.damage?.weapon ?? req.label;
      const critWord = dmgCrit === "minor" ? "Minor critical: " : dmgCrit === "major" ? "Major critical: " : "";
      const spec = req.damage && crit ? (crit.fixed != null ? String(crit.fixed) : damageText({ dice: crit.dice, flat: crit.flat + crit.bonuses.reduce((n, b) => n + b.amount, 0) })) : "";
      const isDie = mode === "die";
      setTotal({
        title: isDie || !isDamagePanel ? "Roll result" : `${sum} damage`,
        text: isDie || !isDamagePanel ? "" : `${critWord}${spec} from your ${name.toLowerCase()}.`,
        dice,
        plain,
        total: sum,
      });
      setExtraDice(more.map((v, i) => ({ key: extrasChosen[i].key, value: v })));
      setLog((l) => [`${req.label}: ${sum}`, ...l].slice(0, 6));
      rollId.current = newId();
      waiting.current = false;
      fadeLater();
      setOpen(true);
      go(isDamagePanel && mode !== "die" ? "damage-result" : "total");
      if (isDie) emit((hero) => ({ kind: "path_die", hero, name: req.label.replace(/\s*die$/i, ""), amount: sum }));
      else if (isDamagePanel) {
        lastDamage.current = { key: rollId.current, amount: sum, weapon: name, crit: dmgCrit === "none" ? undefined : dmgCrit };
        emit((hero) => ({ kind: "damage", hero, amount: sum, weapon: name, crit: dmgCrit === "none" ? undefined : dmgCrit }));
      }
      else {
        const counts = extrasChosen.reduce<Record<string, number>>((m, o) => ({ ...m, [o.key]: (m[o.key] ?? 0) + 1 }), {});
        emit((hero) => ({ kind: "other_dice", hero, dice: Object.entries(counts).map(([k, n]) => `${n}${k}`).join(" + ") || "dice", total: sum }));
      }
      return;
    }

    // A Dyad roll: the two d12s, Advantage and Disadvantage d6s, path dice, added dice, all thrown together
    const penaltyNow = willpowerPenalty(wp.current.used);
    setPenalty(penaltyNow);
    const mod = req.modifier + (req.proficiency?.amount ?? 0) + extraFlat;
    const net = advCount - disCount;
    const nAdv = Math.max(0, net);
    const nDis = Math.max(0, -net);
    const specs: DieSpec[] = [
      { type: "d12", look: "balance" },
      { type: "d12", look: "despair" },
      ...Array.from({ length: nAdv }, () => ({ type: "d6", look: "advantage" }) as DieSpec),
      ...Array.from({ length: nDis }, () => ({ type: "d6", look: "disadvantage" }) as DieSpec),
      ...pathSpecs,
      ...extrasChosen.map((o) => o.spec as DieSpec),
    ];
    const sides = [12, 12, ...Array(nAdv + nDis).fill(6), ...pathChosen.flatMap((r) => Array(r.count).fill(4)), ...extrasChosen.map((o) => o.sides)];
    const values = await throwThese(specs, sides);
    const advV = values.slice(2, 2 + nAdv);
    const disV = values.slice(2 + nAdv, 2 + nAdv + nDis);
    const path = values.slice(2 + nAdv + nDis, 2 + nAdv + nDis + pathTotalCount);
    const more = values.slice(2 + nAdv + nDis + pathTotalCount);
    setAdvCount(preset.current.adv); // dice added by hand are for that roll only; what the check itself brings stays
    setDisCount(preset.current.dis);
    input.current = { balance: values[0], despair: values[1], modifier: mod - penaltyNow, advantage: advV, disadvantage: disV };
    setPathVals(path);
    setExtraDice(more.map((v, i) => ({ key: extrasChosen[i].key, value: v })));
    const out = resolveWithExtras(input.current, path);
    setRoll(out);
    setAnswer(null);
    setAnswerError("");
    setApplied([]);
    setApplyError("");
    appliedRef.current = false;
    rollId.current = newId(); // one id from here, sent on every try, so the server never counts Despair twice
    waiting.current = true;
    fadeLater();
    setOpen(true);
    go("result");
    emit(landedFact(out));
  }

  /** The path die rows that were switched on when the roll was made */
  const chosenRows = () => committed.current.rows.filter((r) => committed.current.on[r.id]);

  /** Marks the once-per-rest use of a feature (Targeted navigator). False if it couldn't be saved. */
  async function markFeatureUses(): Promise<boolean> {
    if (readOnly || !markUse) return true;
    for (const r of chosenRows()) {
      if (!r.abilityKey || usesDone.current.has(r.abilityKey)) continue;
      if (!(await markUse(r.abilityKey))) return false;
      usesDone.current.add(r.abilityKey);
    }
    return true;
  }

  /** Marks Despair, then the path die's uses, then Willpower once as a single number: the result's own change and the path die cost together. */
  async function applyRoll(out: SettledRoll): Promise<boolean> {
    if (appliedRef.current) return true;
    const notes: string[] = [];
    const mod = out.modifier + penalty;
    const dice = `${out.balance} + ${out.despair}${mod ? ` ${sign(mod)}` : ""}${penalty ? ` − ${penalty}` : ""}`;
    if (readOnly) {
      appliedRef.current = true;
      waiting.current = false;
      return true;
    }
    const owed = pathCostOwed(committed.current.rows, committed.current.on, out.success);
    const w = applyWillpower(wp.current.used, wp.current.max, out, wp.current.max > 0 ? owed : 0);
    const wpDelta = w.marked - wp.current.used;
    changeRef.current = { willpower: wp.current.max === 0 || !w.changed ? undefined : out.effects.willpower.op === "clear" && out.effects.willpower.amount === "all" ? "all" : wpDelta, despair: out.effects.gmDespair || undefined, freeMove: out.effects.gmFreeMove, focusToGM: out.effects.focusToGM };
    let despairNote = "";
    if (out.effects.gmDespair > 0) {
      const res = await addDespair({ characterId, rollId: rollId.current, delta: out.effects.gmDespair, balance: out.balance, despair: out.despair, modifier: mod, penalty, kind: out.kind, wpDelta });
      if (!res) {
        setApplyError("Couldn’t add to the Despair pool. Nothing was marked. Check your connection and press again.");
        return false;
      }
      if (res.clamped) despairNote = res.applied ? "The Despair pool is at its highest (12), so not all of it was added." : "";
      else despairNote = `Despair pool +${out.effects.gmDespair}.`;
    }
    if (!(await markFeatureUses())) {
      setApplyError("Couldn’t mark that feature as used. Nothing else was marked. Check your connection and press again.");
      return false;
    }
    if (out.effects.willpower.op !== "none" || owed > 0) {
      if (wp.current.max === 0) notes.push("No Willpower slots are unlocked, so nothing changed.");
      else if (!w.changed) notes.push(out.effects.willpower.op === "clear" ? "No Willpower slots were marked, so there was nothing to clear." : "Every Willpower slot was already marked.");
      else {
        setWillpower(w.marked);
        notes.push("Willpower updated.");
      }
    }
    const paid = costSentence(chosenRows(), committed.current.on, out.success);
    if (despairNote) notes.push(despairNote);
    if (w.exhausted && w.changed) notes.push("Every Willpower slot is marked.");
    // What really changed, from the same numbers that were just saved
    sheetRef.current = { what: whatOf(), success: out.success, tone: out.tone, crit: critOf(out), op: out.effects.willpower.op, cleared: w.cleared, resultMarked: w.resultMarked, costMarked: w.costMarked, all: out.effects.willpower.op === "clear" && out.effects.willpower.amount === "all", left: wp.current.max - w.marked, max: wp.current.max, feature: costFeature(), despair: out.effects.gmDespair || undefined, freeMove: out.effects.gmFreeMove || undefined, focusToGM: out.effects.focusToGM || undefined };
    appliedRef.current = true;
    waiting.current = false;
    setApplyError("");
    setApplied(notes);
    setLog((l) => [`${req?.label ? `${req.label}: ` : ""}${dice} = ${out.total} · ${out.label}${paid ? ` ${paid}` : ""}${notes.length ? ` (${notes.join(" ")})` : ""}`, ...l].slice(0, 6));
    return true;
  }

  /** Done on a damage total: marks the path die's cost and use, once, then closes */
  async function doneTotal() {
    if (working || locked()) return;
    if (!readOnly && !costDone.current && mode !== "die") {
      const owed = pathCostOwed(committed.current.rows, committed.current.on, true);
      setWorking(true);
      try {
        if (!(await markFeatureUses())) {
          setApplyError("Couldn’t mark that feature as used. Nothing was marked. Check your connection and press again.");
          return;
        }
        if (owed > 0 && wp.current.max > 0) {
          const marked = markPathCost(wp.current.used, wp.current.max, owed).used;
          setWillpower(marked);
          const d = lastDamage.current;
          if (d && marked > wp.current.used) {
            emit((hero) => ({ kind: "damage", hero, amount: d.amount, weapon: d.weapon, crit: d.crit, willpower: marked - wp.current.used }), d.key);
            tellSheet({ costMarked: marked - wp.current.used, left: wp.current.max - marked, max: wp.current.max, feature: costFeature() }, d.key);
          }
        }
        costDone.current = true;
        setApplyError("");
      } finally {
        setWorking(false);
      }
    }
    finishRoll();
  }

  const hasDamage = !!req?.damage;
  const pickedSuccess = roll && !roll.pending ? roll.success : answer ? answer === "succeeded" : null;

  /** The main button on a result: Confirm, Continue or Roll a d20 */
  async function mainResult() {
    if (!roll || busy.current || locked() || working) return;
    let settled: SettledRoll;
    if (roll.pending) {
      if (!answer) {
        setAnswerError("Say whether the roll succeeded or failed");
        requestAnimationFrame(() => firstRadio.current?.focus());
        return;
      }
      settled = settle(roll, answer === "succeeded");
    } else settled = roll;
    setWorking(true);
    try {
      const ok = await applyRoll(settled);
      if (!ok) return;
      if (sheetRef.current) tellSheet(sheetRef.current);
      sheetRef.current = null;
      emit((hero) => ({ kind: "roll_settled", hero, what: whatOf(), tone: settled.tone, total: settled.total, crit: critOf(settled), die: settled.balance, defiant: defiantUsedHere.current || undefined, success: settled.success, change: changeRef.current }), rollId.current, true);
      if (settled.kind === "major_critical_failure") {
        const v = await throwThese([{ type: "d20", look: "cream" } as DieSpec], [20]);
        setD20(v[0]);
        setLog((l) => [`Critical failure d20: ${v[0]}`, ...l].slice(0, 6));
        emit((hero) => ({ kind: "crit_outcome", hero, roll: v[0] }), `${rollId.current}:d20`);
        fadeLater();
        setOpen(true);
        go("outcome");
        return;
      }
      if (hasDamage && settled.success) {
        setPathOn({});
        setExtras(noExtras());
        setExtraMod("0");
        go("damage");
        return;
      }
      finishRoll();
    } finally {
      setWorking(false);
    }
  }

  function disregard() {
    if (busy.current || locked()) return;
    if (defiantUsedHere.current && defiant) defiant.giveBack();
    if (panel === "result" && roll && !appliedRef.current) emit((hero) => ({ kind: "roll_disregarded", hero, what: whatOf(), tone: roll.tone, total: roll.total, crit: critOf(roll), die: roll.balance, defiant: defiantUsedHere.current || undefined }));
    setMessage("Roll disregarded");
    finishRoll();
  }

  async function useDefiant() {
    if (!defiant || !input.current || defiantD4 !== null || busy.current) return;
    setDefiantError("");
    setWorking(true);
    const ok = await defiant.use();
    setWorking(false);
    if (!ok) {
      setDefiantError("Couldn’t mark Defiant as used, so no d4 was rolled. Try again.");
      return;
    }
    defiantUsedHere.current = true;
    const v = 1 + Math.floor(Math.random() * 4);
    setDefiantD4(v);
    const withD4 = resolveWithExtras(input.current, [...pathVals, v]);
    setRoll(withD4);
    emit(landedFact(withD4, true));
    setAnswer(null); // the new total may change the answer
    setAnswerError("");
  }

  // ---- what to show ----
  const unlocked = !rolling;
  const baseMod = req?.modifier ?? 0;
  const extraNum = parseInt(extraMod, 10) || 0;
  const extrasCount = EXTRAS.reduce((n, o) => n + extras[o.key], 0);
  const isActionRoll = !!req && ["skill", "trait", "attack", "casting"].includes(req.kind);
  const nothingToRoll = panel === "configure" && mode === "dyad" && noDyad && extrasCount === 0;
  const damagePanel = panel === "damage" || mode !== "dyad";
  const damageNothing = damagePanel && mode === "die" && !crit;
  // Nothing to throw (a major critical, or a flat number): the main button says Continue and goes straight to the total
  const nothingThrown = damagePanel && !!crit && Object.keys(crit.dice).length === 0 && pathTotalCount === 0 && extrasCount === 0;
  const majorFixed = nothingThrown;
  const dyadTitleNoun = req ? (req.kind === "die" ? req.label : req.kind === "damage" ? "damage" : req.label === "" ? "action" : req.kind) : "action";
  const article = /^[aeiou]/i.test(dyadTitleNoun) ? "an" : "a";
  const configureTitle = `Make ${article} ${dyadTitleNoun === "die" ? "die" : dyadTitleNoun.toLowerCase().replace(/ damage$/, "")} roll`;
  const title =
    panel === "configure" ? (mode === "die" ? `Make ${/^[aeiou]/i.test(req?.label ?? "") ? "an" : "a"} ${sentence(req?.label ?? "die")} roll` : mode === "damage" ? "Make a damage roll" : configureTitle) :
    panel === "damage" ? "Make a damage roll" :
    panel === "damage-result" ? "Damage result" :
    panel === "total" ? "Roll result" :
    "Roll result";
  const waitingRoll = waiting.current && !open;
  const critKindNow = roll && !roll.pending ? roll.kind : null;

  const introFor = () => {
    if (panel === "configure") return mode === "dyad" ? (noDyad ? "Roll your extra dice" : "Roll your Dyad Dice, Willpower and Despair will be automatically marked once the roll is resolved.") : mode === "damage" ? DAMAGE_INTRO : "Roll your die";
    if (panel === "damage") return DAMAGE_INTRO;
    if (panel === "result") {
      if (!roll || roll.pending) return "Read your result aloud and the GM will tell you if it succeeded or failed.";
      if (roll.kind === "major_critical_failure") return "Two 1s always fail, whatever the total. Willpower and Despair will be updated for you.";
      if (roll.kind === "major_critical_success") return "Two 12s always succeed, whatever the total. Your Willpower will be updated for you.";
      return "Matching dice always succeed, whatever the total. Your Willpower will be updated for you.";
    }
    if (panel === "damage-result") return "Read your damage aloud, and the GM will mark it against the target.";
    if (panel === "outcome") return "Read this aloud, then make any changes on your Hero sheet. They are not made for you.";
    return "";
  };
  const modLabel = req?.modifierLabel ?? `${req?.label ?? ""} modifier`;

  const sumWords = () => {
    if (!roll) return "";
    const parts = [`Balance die ${roll.balance}`, `Despair die ${roll.despair}`];
    if (baseMod + (req?.proficiency?.amount ?? 0) + extraNum) parts.push(`plus ${baseMod + (req?.proficiency?.amount ?? 0) + extraNum}`);
    if (penalty) parts.push(`minus ${penalty} for Willpower`);
    roll.advantage.forEach((n) => parts.push(`Advantage die ${n}`));
    roll.disadvantage.forEach((n) => parts.push(`Disadvantage die ${n}`));
    pathVals.forEach((n) => parts.push(`path die ${n}`));
    if (defiantD4 !== null) parts.push(`Defiant die ${defiantD4}`);
    return `${parts.join(", ")}. Total ${roll.total}.`;
  };

  const resultTitle = () => {
    if (!roll) return "";
    if (!roll.pending) return roll.kind === "major_critical_failure" ? "Critical failure" : roll.label;
    return `${roll.total} with ${roll.tone === "balance" ? "Balance" : "Despair"}`;
  };

  const showDefiant = !!defiant && !readOnly && !!roll && roll.pending && isActionRoll && (!defiant.used || defiantD4 !== null);
  const mainLabel = !roll ? "Confirm" : !roll.pending && roll.kind === "major_critical_failure" ? "Roll a d20" : hasDamage && pickedSuccess !== false && (roll.pending || roll.success) ? "Continue" : "Confirm";

  const critBlock = () => {
    if (!roll || roll.pending || !hasDamage || !req?.damage) return null;
    const k = critNow();
    if (k === "none") return null;
    const spec = { dice: weaponDice(), flat: req.damage.flat };
    const c = criticalDamage({ ...spec, bonuses: req.damage.bonuses }, k);
    const base = damageText(spec);
    return (
      <section className="rl-crit" aria-labelledby={`${titleId}-crit`}>
        <h3 id={`${titleId}-crit`}>Critical damage</h3>
        {k === "minor" ? (
          <p>Your damage dice are rolled twice, and any flat bonus is doubled. {base} becomes {damageText({ dice: c.dice, flat: c.flat })}.</p>
        ) : (
          <p>Your weapon deals its highest damage, doubled. {base} deals {c.fixed}.</p>
        )}
      </section>
    );
  };

  const toggleRow = (id: string, label: string, checked: boolean, onChange: (on: boolean) => void, opts: { help?: string; disabled?: boolean } = {}) => (
    <label key={id} className="rl-row rl-toggle switch">
      <span className="rl-row-text">
        <span>{label}</span>
        {opts.help ? <span id={`${titleId}-${id}-h`} className="rl-row-help">{opts.help}</span> : null}
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={opts.disabled || rolling} aria-describedby={opts.help ? `${titleId}-${id}-h` : undefined} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );

  const reminders = (kind: "advantage" | "disadvantage") =>
    (req?.maybe ?? []).filter((m) => m.kind === kind).map((m) => (
      <ConditionNote key={`${m.kind}-${m.source}`} kind={kind}>
        <b>{m.source}:</b> {m.text} Not added for you. Set {kind === "advantage" ? "Advantage" : "Disadvantage"} to 1 if this applies to this roll.
      </ConditionNote>
    ));

  const adjustments = (damageLayout: boolean) =>
    (!damageLayout || pathRows.length > 0) && (
      <section className="rl-section" aria-labelledby={`${titleId}-adj`}>
        <h3 id={`${titleId}-adj`}>Add adjustments</h3>
        <div className="rl-group">
          {!damageLayout && (
            <>
              <IconStepper label="Advantage" shown="Advantage (+d6)" value={advCount} onChange={setAdvCount} disabled={rolling} />
              {reminders("advantage")}
              <IconStepper label="Disadvantage" shown="Disadvantage (−d6)" value={disCount} onChange={setDisCount} disabled={rolling} />
              {reminders("disadvantage")}
            </>
          )}
          {pathRows.map((r) => toggleRow(r.id, r.label, !!pathOn[r.id], (on) => switchPath(r, on), { help: r.help, disabled: r.disabled }))}
        </div>
        {!damageLayout && (req?.advantage?.length || req?.disadvantage?.length || (advCount > 0 && disCount > 0)) ? (
          <div className="rl-notes">
            {req?.advantage?.length ? <p className="rl-hint">Advantage applied, from {req.advantage.join(", ")}. Set it to 0 to roll without it.</p> : null}
            {req?.disadvantage?.length ? <p className="rl-hint">Disadvantage applied, from {req.disadvantage.join(", ")}. Set it to 0 to roll without it.</p> : null}
            {advCount > 0 && disCount > 0 && <p className="rl-hint">Advantage and Disadvantage cancel each other out, one die for one. {advCount === disCount ? "This roll has neither." : `This roll has ${Math.abs(advCount - disCount)} ${advCount > disCount ? "Advantage" : "Disadvantage"} ${Math.abs(advCount - disCount) === 1 ? "die" : "dice"}.`}</p>}
          </div>
        ) : null}
      </section>
    );

  const customise = (damageLayout: boolean) => (
    <section className="rl-section" aria-labelledby={`${titleId}-cus`}>
      <h3 id={`${titleId}-cus`}>Customise roll</h3>
      <div className="rl-group">
        <button type="button" className="rl-more" aria-expanded={moreOpen} aria-controls={`${titleId}-more`} onClick={() => setMoreOpen((v) => !v)}>
          <span>Add more dice</span>
          <span className="icon-button-face" aria-hidden="true"><Icon name={moreOpen ? "chevron-up" : "chevron-down"} /></span>
        </button>
        {moreOpen && (
          <div id={`${titleId}-more`} className="rl-more-body">
            {EXTRAS.map((o) => (
              <IconStepper key={o.key} compact label={o.key} value={extras[o.key]} disabled={rolling} onChange={(n) => setExtras((x) => ({ ...x, [o.key]: n }))} max={MAX_EACH} />
            ))}
            <div className="field">
              <label htmlFor={`${titleId}-mod`}>Additional modifier</label>
              <input id={`${titleId}-mod`} type="number" inputMode="numeric" step={1} value={extraMod} disabled={rolling} onChange={(e) => setExtraMod(e.target.value)} />
            </div>
          </div>
        )}
        {!damageLayout && toggleRow("nodyad", "Remove Dyad Dice", noDyad, setNoDyad)}
      </div>
    </section>
  );

  const buttons = (children: React.ReactNode) => <div className="rl-buttons">{children}</div>;

  const valueRow = (label: string, value: string) => (
    <div key={label} className="rl-row rl-value">
      <span className="rl-row-label">{label}</span>
      <span className="tag gold value">{value}</span>
    </div>
  );

  const configureBody = () => {
    const damageLayout = mode !== "dyad" || panel === "damage";
    const rollWord = rolling || loadingDice ? "Rolling…" : majorFixed ? "Continue" : "Roll";
    return (
      <>
        <section className="rl-section">
          <div className="rl-group">
            {damageLayout ? (
              mode === "die" ? (
                valueRow(sentence(req?.label ?? "Die"), Object.entries(req?.dice ?? {}).map(([k, c]) => `${c}${k}`).join("+"))
              ) : (
                <>
                  {valueRow(req?.damage?.weapon ?? "Weapon", crit && dmgCrit !== "none" ? (crit.fixed != null ? String(crit.fixed) : damageText({ dice: crit.dice, flat: crit.flat })) : damageText({ dice: weaponDice(), flat: req?.damage?.flat ?? 0 }))}
                  {(req?.damage?.bonuses ?? []).filter((b) => b.amount).map((b) => valueRow(b.name, signed(b.amount)))}
                </>
              )
            ) : (
              <>
                {!noDyad && req?.label ? valueRow(modLabel, signed(baseMod)) : null}
                {!noDyad && req?.proficiency && req.proficiency.amount > 0 ? valueRow(req.proficiency.name, signed(req.proficiency.amount)) : null}
                {!noDyad && valueRow("Willpower adjustment", wpAdjust ? `−${wpAdjust}` : "None")}
              </>
            )}
          </div>
          {!damageLayout && !noDyad && wpAdjust > 0 && <p className="rl-hint rl-after">{wpUsed} Willpower slots are marked, so every Dyad roll takes off 2 for each past the sixth.</p>}
        </section>
        {!(damageLayout ? false : noDyad) && adjustments(damageLayout)}
        {customise(damageLayout)}
        {buttons(
          <>
            <button
              ref={rollBtnRef}
              type="button"
              className={`btn${rolling || loadingDice ? " loading" : ""}`}
              aria-disabled={rolling || loadingDice || nothingToRoll || damageNothing ? true : undefined}
              disabled={nothingToRoll || damageNothing}
              onClick={() => doRoll()}
              onKeyDown={(e) => { if (e.repeat) e.preventDefault(); }}
            >
              {rollWord}
            </button>
            <button type="button" className="btn ghost" disabled={rolling} onClick={finishRoll}>{panel === "damage" && afterAttack ? "Skip damage" : "Cancel roll"}</button>
          </>,
        )}
        {log.length > 0 && panel === "configure" && (
          <section aria-label="Recent rolls" className="rl-section rl-recent">
            <h3>Recent rolls</h3>
            <ul className="rl-log">{log.map((l, i) => <li key={`${l}-${i}`}>{l}</li>)}</ul>
          </section>
        )}
      </>
    );
  };

  const resultBody = () => {
    if (!roll) return null;
    const matching = !roll.pending;
    const tone = roll.tone;
    const total = roll.total;
    const mod = baseMod + (req?.proficiency?.amount ?? 0) + extraNum;
    const options = [
      { value: "succeeded" as const, label: "This roll succeeded", help: RESULT_HELP[tone === "balance" ? "success_with_balance" : "success_with_despair"] },
      { value: "failed" as const, label: "This roll failed", help: RESULT_HELP[tone === "balance" ? "failure_with_balance" : "failure_with_despair"] },
    ];
    const paid = readOnly ? "" : costSentence(chosenRows(), committed.current.on, matching ? !!roll.success : answer === null ? null : answer === "succeeded");
    return (
      <>
        <p className="sr-only">{sumWords()}</p>
        <div className="rl-dicerow" aria-hidden="true">
          <DieFlat kind="balance" value={roll.balance} />
          <Op />
          <DieFlat kind="despair" value={roll.despair} />
          {mod ? <><Op minus={mod < 0} /><span className="rl-plus">{Math.abs(mod)}</span></> : null}
          {penalty ? <><Op minus /><span className="rl-plus">{penalty}</span></> : null}
          {roll.advantage.map((n, i) => <span key={`a${i}`} className="rl-bonus"><Op /><CreamDie value={n} label="Advantage die" /></span>)}
          {roll.disadvantage.map((n, i) => <span key={`d${i}`} className="rl-bonus"><Op minus /><CreamDie value={n} label="Disadvantage die" /></span>)}
          {pathVals.map((n, i) => <span key={`p${i}`} className="rl-bonus"><Op /><CreamDie value={n} label="Path die" /></span>)}
          {defiantD4 !== null ? <span className="rl-bonus"><Op /><CreamDie value={defiantD4} label="Defiant die" /></span> : null}
          {extraDice.map((d, i) => <span key={`e${i}`} className="rl-bonus"><Op /><CreamDie value={d.value} label={d.key} /></span>)}
        </div>
        {showDefiant && (
          <section className="rl-defiant">
            {toggleRow("defiant", "Defiant", defiantD4 !== null, () => void useDefiant(), { help: defiant!.text, disabled: defiantD4 !== null || working })}
            {defiantError && <p className="err" role="alert">{defiantError}</p>}
          </section>
        )}
        <div className={`rl-box ${matching && roll.kind === "major_critical_failure" ? "despair" : tone}`} role="status">
          <p className="rl-box-title">{resultTitle()}</p>
          <p>{matching ? (roll.kind === "major_critical_failure" ? "Both dice show 1. You fail, and mark off 3 Willpower. The GM gains 3 Despair, and the Focus shifts to them." : roll.kind === "major_critical_success" ? "Both dice show 12. You succeed, and clear all of your Willpower." : "Your dice match. You succeed, and clear 3 Willpower.") : `The ${tone === "balance" ? "Balance" : "Despair"} die is higher, mark whether the roll succeeded or failed.`}</p>
          <p className="sr-only">Total {total}</p>
        </div>
        {!matching && (
          <div className="rl-question">
            <RadioBoxes
              label="Did this roll succeed or fail?"
              hint="Any Willpower and Despair changes will be automatically applied for you."
              name={`${titleId}-answer`}
              value={answer}
              onChange={(v) => { setAnswer(v); setAnswerError(""); }}
              options={options}
              error={answerError || null}
              invalidRef={firstRadio}
            />
          </div>
        )}
        {paid ? <p className="rl-hint rl-paid">{paid}</p> : null}
        {critBlock()}
        {matching && roll.kind === "major_critical_failure" && (
          <section className="rl-crit">
            <h3>How bad is it?</h3>
            <p>Roll a d20 on the Critical failure table to find out.</p>
          </section>
        )}
        {applyError && <p className="err" role="alert">{applyError}</p>}
        {buttons(
          <>
            <button type="button" className={`btn${working ? " loading" : ""}`} aria-disabled={working || undefined} onClick={() => void mainResult()}>{working ? "Working…" : mainLabel}</button>
            <button type="button" className="btn ghost" disabled={working} onClick={disregard}>Disregard roll</button>
          </>,
        )}
      </>
    );
  };

  const totalBody = (kind: "damage" | "total") => (
    <>
      {total && (
        <>
          <p className="sr-only">{`${total.dice.map((d) => `${d.label} ${d.value}`).join(", ")}${total.plain.length ? `, plus ${total.plain.map((p) => `${p.name} ${p.amount}`).join(", ")}` : ""}. Total ${total.total}.`}</p>
          <div className="rl-dicerow" aria-hidden="true">
            {total.dice.map((d, i) => <span key={i} className="rl-bonus">{i > 0 && <Op />}<CreamDie value={d.value} label={d.label} /></span>)}
            {total.plain.map((p, i) => <span key={`p${i}`} className="rl-bonus">{total.dice.length || i > 0 ? <Op minus={p.amount < 0} /> : null}<span className="rl-plus">{Math.abs(p.amount)}</span></span>)}
          </div>
          <div className="rl-box dmg" role="status">
            <p className="rl-box-title">{kind === "damage" ? total.title : String(total.total)}</p>
            {total.text ? <p>{total.text}</p> : null}
          </div>
          {!readOnly && mode !== "die" && costSentence(chosenRows(), committed.current.on, true) ? <p className="rl-hint rl-paid">{costSentence(chosenRows(), committed.current.on, true)}</p> : null}
        </>
      )}
      {applyError && <p className="err" role="alert">{applyError}</p>}
      {buttons(<button type="button" className={`btn${working ? " loading" : ""}`} aria-disabled={working || undefined} onClick={() => void doneTotal()}>{working ? "Working…" : "Done"}</button>)}
    </>
  );

  const outcomeBody = () => (
    <>
      {d20 !== null && (
        <>
          <p className="sr-only">You rolled {d20}. {critFailureRow(d20)}</p>
          <div className="rl-dicerow" aria-hidden="true"><D20Flat value={d20} /></div>
          <div className="rl-box despair" role="status">
            <p className="rl-box-title">You rolled {d20}</p>
            <p>{critFailureRow(d20)}</p>
          </div>
        </>
      )}
      {buttons(<button type="button" className="btn" onClick={finishRoll}>Done</button>)}
    </>
  );

  const damageBody = () => (
    <>
      {crit && dmgCrit !== "none" && (
        <div className="rl-box balance">
          <p className="rl-box-title">{dmgCrit === "minor" ? "Minor critical damage" : "Major critical damage"}</p>
          <p>{dmgCrit === "minor" ? `Your damage dice are rolled twice, and the flat bonus is doubled. ${damageText({ dice: weaponDice(), flat: req?.damage?.flat ?? 0 })} becomes ${damageText({ dice: crit.dice, flat: crit.flat })}.` : `Your weapon deals its highest damage, doubled. ${damageText({ dice: weaponDice(), flat: req?.damage?.flat ?? 0 })} deals ${crit.fixed}.`}</p>
        </div>
      )}
      {configureBody()}
    </>
  );

  return (
    <>
      {/* The dice are drawn here: above the page, and never in the way of a tap */}
      <canvas ref={canvasRef} className="dice-canvas" aria-hidden="true" />
      <p ref={statusRef} className="sr-only" role="status" tabIndex={-1}>{rolling ? "Rolling…" : ""}</p>

      <button
        ref={triggerRef}
        type="button"
        className="roller-trigger"
        hidden={open || rolling}
        aria-label="Open dice roller"
        title="Open dice roller"
        aria-controls="roller-drawer"
        onClick={openPlain}
      >
        {/* The two d12s from the design file: one button, so both are decorative */}
<span className="roller-dice" aria-hidden="true">
          <svg className="roller-die roller-die-upper" width="32" height="32" viewBox="0 0 32 32.7" focusable="false">
            <path d="M25.4928 3.39864L31.3596 11.3986L31.3596 21.2874L25.4928 29.2874L15.9996 32.343L6.50652 29.2874L0.639648 21.2874L0.639648 11.3986L6.50652 3.39864L15.9996 0.343018L25.4928 3.39864Z" fill="var(--roller-upper-fill)" fillRule="evenodd" clipRule="evenodd" />
            <path d="M16.0488 0.190521L25.542 3.24619L25.5908 3.26181L25.6221 3.3038L31.5195 11.3458L31.5195 21.3399L25.6221 29.3819L25.5908 29.4239L25.542 29.4395L16.0488 32.4952L15.999 32.5108L15.9502 32.4952L6.45703 29.4395L6.4082 29.4239L6.37695 29.3819L0.479492 21.3399L0.479492 11.3458L6.37695 3.3038L6.4082 3.26181L6.45703 3.24619L15.9502 0.190521L15.999 0.174896L16.0488 0.190521ZM10.0635 24.7872L6.83594 29.2257L15.999 32.1749L25.1621 29.2257L21.9375 24.7872L10.0635 24.7872ZM0.799805 21.2345L6.54883 29.0763L9.80273 24.5977L6.13281 13.3038L0.799805 11.5714L0.799805 21.2345ZM25.8652 13.3048L22.1953 24.5977L25.4482 29.0753L31.1992 21.2345L31.1992 11.5714L25.8652 13.3048ZM6.44824 13.2393L10.0967 24.4679L21.9023 24.4679L25.5498 13.2393L15.999 6.30087L6.44824 13.2393ZM16.1602 6.02158L25.7656 13.0011L31.0713 11.2774L25.3936 3.53427L16.1602 0.562592V6.02158ZM6.60449 3.53427L0.926758 11.2765L6.23242 13.0001L15.8398 6.0206V0.561615L6.60449 3.53427Z" fill="var(--roller-upper-line)" stroke="var(--roller-upper-line)" strokeWidth="0.333333" />
          </svg>
          <svg className="roller-die roller-die-lower" width="32" height="32" viewBox="22 0 32 32.7" focusable="false">
            <path d="M47.4928 3.39858L53.3596 11.3986V21.2873L47.4928 29.2873L37.9996 32.343L28.5065 29.2873L22.6396 21.2873L22.6396 11.3986L28.5065 3.39858L37.9996 0.342957L47.4928 3.39858Z" fill="var(--roller-lower-fill)" fillRule="evenodd" clipRule="evenodd" />
            <path d="M38.0493 0.19046L47.5425 3.24612L47.5913 3.26175L47.6226 3.30374L53.52 11.3457V21.3399L47.6226 29.3819L47.5913 29.4239L47.5425 29.4395L38.0493 32.4951L37.9995 32.5108L37.9507 32.4951L28.4575 29.4395L28.4087 29.4239L28.3774 29.3819L22.48 21.3399L22.48 11.3457L28.3774 3.30374L28.4087 3.26175L28.4575 3.24612L37.9507 0.19046L37.9995 0.174835L38.0493 0.19046ZM32.064 24.7871L28.8364 29.2256L37.9995 32.1748L47.1626 29.2256L43.938 24.7871L32.064 24.7871ZM22.8003 21.2344L28.5493 29.0762L31.8032 24.5977L28.1333 13.3037L22.8003 11.5713L22.8003 21.2344ZM47.8657 13.3047L44.1958 24.5977L47.4487 29.0752L53.1997 21.2344V11.5713L47.8657 13.3047ZM28.4487 13.2393L32.0972 24.4678L43.9028 24.4678L47.5503 13.2393L37.9995 6.30081L28.4487 13.2393ZM38.1606 6.02151L47.7661 13.001L53.0708 11.2764L47.394 3.53421L38.1606 0.562531V6.02151ZM28.605 3.53421L22.9272 11.2764L28.2329 13L37.8403 6.02054V0.561554L28.605 3.53421Z" fill="var(--roller-lower-line)" stroke="var(--roller-lower-line)" strokeWidth="0.333333" />
          </svg>
        </span>
        {waitingRoll && <span className="roller-badge" aria-hidden="true" />}
        {waitingRoll && <span className="sr-only">A roll is waiting for you to say whether it succeeded</span>}
      </button>

      <aside
        id="roller-drawer"
        className={`roller${open ? " open" : ""}${panel === "configure" || panel === "damage" ? "" : " rl-result"}`}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="roller-scroll" ref={bodyRef}>
          <IconButton icon="cross" label="Close dice roller" className="rl-close" onClick={dismiss} />
          <header className="rl-head">
            <p className="rl-aurebesh" aria-hidden="true">{title}</p>
            <h2 id={titleId} ref={titleRef} tabIndex={-1}>{title}</h2>
            {introFor() && <p className="rl-intro">{introFor()}</p>}
            {readOnly && panel !== "configure" && panel !== "damage" && panel !== "outcome" ? <p className="rl-hint rl-readonly">You are reading this sheet, so nothing will be marked.</p> : null}
          </header>
          <div className="rl-body">
            {panel === "configure" && configureBody()}
            {panel === "result" && resultBody()}
            {panel === "damage" && damageBody()}
            {panel === "damage-result" && totalBody("damage")}
            {panel === "total" && totalBody("total")}
            {panel === "outcome" && outcomeBody()}
            {panel === "configure" && message && <p className="rl-hint">{message}</p>}
          </div>
        </div>
      </aside>
    </>
  );
}

/** The plus or minus between the dice: the 20px icon from the design file */
function Op({ minus = false }: { minus?: boolean }) {
  return <span className="rl-op"><Icon name={minus ? "minus" : "plus"} size={20} /></span>;
}

/** A condition note inside the roll dialogue: the A or D marker, on the darker fill because the panel's own fill matches the usual one */
function ConditionNote({ kind, children }: { kind: "advantage" | "disadvantage"; children: React.ReactNode }) {
  return (
    <ul className="cs-notes darker rl-cond">
      <li className="cs-note">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="cs-note-mark" src={`/sheet-icons/note-${kind}.svg`} alt="" width={24} height={24} />
        <span>{children}</span>
      </li>
    </ul>
  );
}
