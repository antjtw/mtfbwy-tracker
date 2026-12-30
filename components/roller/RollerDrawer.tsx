"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { applyWillpower, criticalDamage, damageText, effectsOf, RESULT_HELP, resolveWithExtras, settle, type CritKind, type RollOutcome, type SettledRoll, willpowerPenalty } from "@/lib/dyad";
import { critFailureRow } from "@/lib/critFailureTable";
import { RadioBoxes } from "@/components/account/parts";
import type { DiceStage, DieSpec } from "./diceStage";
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
  /** A dice-only roll (a path die): configured with the damage layout */
  dice?: Partial<Record<DieKeyN, number>>;
  /** What the weapon deals. An attack that succeeds goes on to roll it; "damage" rolls it straight away. A weapon whose damage can't be read has none. */
  damage?: DamageRequest;
}

export interface PathDie {
  key: string;
  name: string;
  count: number;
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
  /** The Hero's path dice (Sentinel die 3d4) that can be added to a roll */
  pathDice?: PathDie[];
  defiant?: DefiantOffer | null;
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

const FREE_RIGHT = 400; // the dice settle clear of the result: 360px wide, 20px from the edge, and some air

export function RollerDrawer({ characterId, wpUsed, wpMax, request, setWillpower, addDespair, readOnly = false, pathDice = [], defiant = null }: Props) {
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
  const input = useRef<{ balance: number; despair: number; modifier: number; advantage: number[]; disadvantage: number[] } | null>(null);
  const defiantUsedHere = useRef(false);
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
    if (open && panel === "configure" && !reducedMotion()) void ensureStage();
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

  const pathChosen = pathDice.filter((p) => pathOn[p.key]);
  const pathSpecs = pathChosen.flatMap((p) => Array.from({ length: p.count }, () => D4.spec as DieSpec));
  const pathTotalCount = pathChosen.reduce((n, p) => n + p.count, 0);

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
  async function doRoll() {
    if (busy.current || rolling || locked() || !req) return;
    const extrasChosen = EXTRAS.flatMap((o) => Array.from({ length: extras[o.key] }, () => o));
    const isDamagePanel = panel === "damage" || mode !== "dyad";
    const dyad = !isDamagePanel && !noDyad;
    const extraFlat = parseInt(extraMod, 10) || 0;

    if (isDamagePanel || !dyad) {
      // Weapon dice (doubled on a minor critical, none on a major), path dice, added dice
      const weapon = isDamagePanel && crit ? Object.entries(crit.dice).flatMap(([s, c]) => Array.from({ length: c }, () => bySides(Number(s)))) : [];
      const specs = [...weapon.map((o) => o.spec as DieSpec), ...pathSpecs, ...extrasChosen.map((o) => o.spec as DieSpec)];
      const sides = [...weapon.map((o) => o.sides), ...pathChosen.flatMap((p) => Array(p.count).fill(4)), ...extrasChosen.map((o) => o.sides)];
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
    const sides = [12, 12, ...Array(nAdv + nDis).fill(6), ...pathChosen.flatMap((p) => Array(p.count).fill(4)), ...extrasChosen.map((o) => o.sides)];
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
  }

  /** Marks Willpower and Despair once. Despair first: if it can't be saved nothing is marked and the player can press again. */
  async function applyRoll(out: SettledRoll, extrasNote = ""): Promise<boolean> {
    if (appliedRef.current) return true;
    const notes: string[] = [];
    const mod = out.modifier + penalty;
    const dice = `${out.balance} + ${out.despair}${mod ? ` ${sign(mod)}` : ""}${penalty ? ` − ${penalty}` : ""}`;
    if (readOnly) {
      appliedRef.current = true;
      waiting.current = false;
      return true;
    }
    const w = applyWillpower(wp.current.used, wp.current.max, out);
    const wpDelta = w.marked - wp.current.used;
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
    if (out.effects.willpower.op !== "none") {
      if (wp.current.max === 0) notes.push("No Willpower slots are unlocked, so nothing changed.");
      else if (!w.changed) notes.push(out.effects.willpower.op === "clear" ? "No Willpower slots were marked, so there was nothing to clear." : "Every Willpower slot was already marked.");
      else {
        setWillpower(w.marked);
        notes.push("Willpower updated.");
      }
    }
    if (despairNote) notes.push(despairNote);
    if (w.exhausted && w.changed) notes.push("Every Willpower slot is marked.");
    appliedRef.current = true;
    waiting.current = false;
    setApplyError("");
    setApplied(notes);
    setLog((l) => [`${req?.label ? `${req.label}: ` : ""}${dice} = ${out.total} · ${out.label}${notes.length ? ` (${notes.join(" ")})` : ""}${extrasNote ? `; ${extrasNote}` : ""}`, ...l].slice(0, 6));
    return true;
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
      if (settled.kind === "major_critical_failure") {
        const v = await throwThese([{ type: "d20", look: "cream" } as DieSpec], [20]);
        setD20(v[0]);
        setLog((l) => [`Critical failure d20: ${v[0]}`, ...l].slice(0, 6));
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
    setRoll(resolveWithExtras(input.current, [...pathVals, v]));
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
    panel === "outcome" ? "Critical failure" : "Roll result";
  const waitingRoll = waiting.current && !open;
  const critKindNow = roll && !roll.pending ? roll.kind : null;

  const introFor = () => {
    if (panel === "configure") return mode === "dyad" ? (noDyad ? "Roll your extra dice" : "Roll your Dyad Dice") : mode === "damage" ? "Roll your weapon’s damage" : "Roll your die";
    if (panel === "damage") return afterAttack ? "Your attack landed. Roll your weapon’s damage" : "Roll your weapon’s damage";
    if (panel === "result") return roll && !roll.pending ? "Your Dyad Dice match" : "Your Dyad Dice have landed";
    if (panel === "outcome") return "Make the change below yourself. The sheet won’t apply it for you.";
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
    const flatWords = spec.flat ? ", and so is any flat bonus" : "";
    return (
      <section className="rl-crit" aria-labelledby={`${titleId}-crit`}>
        <h3 id={`${titleId}-crit`}>Critical damage</h3>
        {k === "minor" ? (
          <p>Your weapon’s damage dice are doubled{flatWords}. {base} becomes {damageText({ dice: c.dice, flat: c.flat })}.</p>
        ) : (
          <p>Your weapon’s damage dice are not thrown. You deal their most, doubled{flatWords}. {base} deals {c.fixed}.</p>
        )}
      </section>
    );
  };

  const adjustments = (damageLayout: boolean) => (
    <>
      {(!damageLayout || pathDice.length > 0) && (
        <section className="rl-section" aria-labelledby={`${titleId}-adj`}>
          <h3 id={`${titleId}-adj`}>Add adjustments</h3>
          {!damageLayout && (
            <>
              <IconStepper label="Advantage (+d6)" value={advCount} onChange={setAdvCount} disabled={rolling} />
              <IconStepper label="Disadvantage (−d6)" value={disCount} onChange={setDisCount} disabled={rolling} />
            </>
          )}
          {pathDice.map((p) => (
            <label key={p.key} className="switch rl-switch rl-row">
              <span className="rl-row-label">Add {sentence(p.name)} ({p.count}d4)</span>
              <input type="checkbox" role="switch" checked={!!pathOn[p.key]} disabled={rolling} onChange={(e) => setPathOn((s) => ({ ...s, [p.key]: e.target.checked }))} />
            </label>
          ))}
          {!damageLayout && (
            <div className="rl-notes">
              {req?.advantage?.length ? <p className="rl-hint">Advantage applied, from {req.advantage.join(", ")}. Set it to 0 to roll without it.</p> : null}
              {req?.disadvantage?.length ? <p className="rl-hint">Disadvantage applied, from {req.disadvantage.join(", ")}. Set it to 0 to roll without it.</p> : null}
              {advCount > 0 && disCount > 0 && <p className="rl-hint">Advantage and Disadvantage cancel each other out, one die for one. {advCount === disCount ? "This roll has neither." : `This roll has ${Math.abs(advCount - disCount)} ${advCount > disCount ? "Advantage" : "Disadvantage"} ${Math.abs(advCount - disCount) === 1 ? "die" : "dice"}.`}</p>}
            </div>
          )}
        </section>
      )}
    </>
  );

  const reminders = (kind: "advantage" | "disadvantage") =>
    (req?.maybe ?? []).filter((m) => m.kind === kind).map((m) => (
      <ConditionNote key={`${m.kind}-${m.source}`} kind={kind}>
        <b>{m.source}:</b> {m.text} Not added for you. Set {kind === "advantage" ? "Advantage" : "Disadvantage"} to 1 if this applies to this roll.
      </ConditionNote>
    ));

  const customise = (damageLayout: boolean) => (
    <section className="rl-section" aria-labelledby={`${titleId}-cus`}>
      <h3 id={`${titleId}-cus`}>Customise roll</h3>
      <button type="button" className="rl-more" aria-expanded={moreOpen} aria-controls={`${titleId}-more`} onClick={() => setMoreOpen((v) => !v)}>
        Add more dice
        <span className="rl-chevron" aria-hidden="true" />
      </button>
      {moreOpen && (
        <div id={`${titleId}-more`} className="rl-more-body">
          {EXTRAS.map((o) => (
            <IconStepper key={o.key} label={o.key} value={extras[o.key]} disabled={rolling} onChange={(n) => setExtras((s) => ({ ...s, [o.key]: n }))} max={MAX_EACH} />
          ))}
          <div className="field rl-row rl-control">
            <label htmlFor={`${titleId}-mod`}>Additional modifier</label>
            <input id={`${titleId}-mod`} type="number" inputMode="numeric" step={1} value={extraMod} disabled={rolling} onChange={(e) => setExtraMod(e.target.value)} />
          </div>
          {!damageLayout && <p className="rl-hint">Added dice are thrown with this roll and added up on their own. They aren’t added to the Dyad total.</p>}
        </div>
      )}
      {!damageLayout && (
        <label className="switch rl-switch rl-row">
          <span className="rl-row-label">Remove Dyad Dice</span>
          <input type="checkbox" role="switch" checked={noDyad} disabled={rolling} onChange={(e) => setNoDyad(e.target.checked)} />
        </label>
      )}
    </section>
  );

  const buttons = (children: React.ReactNode) => <div className="rl-buttons">{children}</div>;

  const configureBody = () => {
    const damageLayout = mode !== "dyad" || panel === "damage";
    return (
      <>
        {damageLayout ? (
          <>
            <div className="rl-values">
              {mode === "die" ? (
                <div className="rl-row rl-value"><span className="rl-row-label">{sentence(req?.label ?? "Die")}</span><span className="tag gold">{Object.entries(req?.dice ?? {}).map(([k, c]) => `${c}${k}`).join("+")}</span></div>
              ) : (
                <>
                  <div className="rl-row rl-value"><span className="rl-row-label">{req?.damage?.weapon ?? "Weapon"}</span><span className="tag gold">{damageText({ dice: weaponDice(), flat: req?.damage?.flat ?? 0 })}</span></div>
                  {(req?.damage?.bonuses ?? []).filter((b) => b.amount).map((b) => <div key={b.name} className="rl-row rl-value"><span className="rl-row-label">{b.name}</span><span className="tag gold">{signed(b.amount)}</span></div>)}
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="rl-values">
              {!noDyad && req?.label ? <div className="rl-row rl-value"><span className="rl-row-label">{modLabel}</span><span className="tag gold">{signed(baseMod)}</span></div> : null}
              {!noDyad && req?.proficiency && req.proficiency.amount > 0 ? <div className="rl-row rl-value"><span className="rl-row-label">{req.proficiency.name}</span><span className="tag gold">{signed(req.proficiency.amount)}</span></div> : null}
              {!noDyad && <div className="rl-row rl-value"><span className="rl-row-label">Willpower adjustment</span><span className="tag gold">{wpAdjust ? `−${wpAdjust}` : "None"}</span></div>}
            </div>
            {!noDyad && wpAdjust > 0 && <p className="rl-hint">{wpUsed} Willpower slots are marked, so every Dyad roll takes off 2 for each past the sixth.</p>}
            {!noDyad && reminders("advantage")}
            {!noDyad && reminders("disadvantage")}
          </>
        )}
        {!(damageLayout ? false : noDyad) && adjustments(damageLayout)}
        {customise(damageLayout)}
        {buttons(
          <>
            <button ref={rollBtnRef} type="button" className="btn" disabled={rolling || nothingToRoll || damageNothing} onClick={() => doRoll()} onKeyDown={(e) => { if (e.repeat) e.preventDefault(); }}>
              {rolling ? "Rolling…" : majorFixed ? "Continue" : "Roll"}
            </button>
            <button type="button" className="btn ghost" onClick={finishRoll}>{panel === "damage" && afterAttack ? "Skip damage" : "Cancel roll"}</button>
          </>,
        )}
        {log.length > 0 && (
          <section aria-label="Recent rolls" className="rl-section">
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
    void total;
    return (
      <>
        {readOnly && <p className="rl-hint">You are reading this sheet, so nothing will be marked.</p>}
        {showDefiant && (
          <section className="rl-defiant">
            <label className="switch rl-switch rl-row">
              <span className="rl-row-label">Defiant</span>
              <input type="checkbox" role="switch" checked={defiantD4 !== null} disabled={defiantD4 !== null || working} onChange={() => void useDefiant()} aria-describedby={`${titleId}-def`} />
            </label>
            <p id={`${titleId}-def`} className="rl-hint">{defiant!.text}</p>
            {defiantD4 !== null && <p className="rl-hint">Defiant is used: you rolled a d4 and got {defiantD4}.</p>}
            {defiantError && <p className="err" role="alert">{defiantError}</p>}
          </section>
        )}
        <p className="sr-only">{sumWords()}</p>
        <div className="rl-dicerow" aria-hidden="true">
          <DieFlat kind="balance" value={roll.balance} />
          <DieFlat kind="despair" value={roll.despair} />
          {mod ? <span className="rl-plus">{signed(mod)}</span> : null}
          {penalty ? <span className="rl-plus">−{penalty}</span> : null}
          {roll.advantage.map((n, i) => <span key={`a${i}`} className="rl-bonus"><span className="rl-plus">+</span><CreamDie value={n} label="Advantage die" /></span>)}
          {roll.disadvantage.map((n, i) => <span key={`d${i}`} className="rl-bonus"><span className="rl-plus">−</span><CreamDie value={n} label="Disadvantage die" /></span>)}
          {pathVals.map((n, i) => <span key={`p${i}`} className="rl-bonus"><span className="rl-plus">+</span><CreamDie value={n} label="Path die" /></span>)}
          {defiantD4 !== null ? <span className="rl-bonus"><span className="rl-plus">+</span><CreamDie value={defiantD4} label="Defiant die" /></span> : null}
          {extraDice.map((d, i) => <span key={`e${i}`} className="rl-bonus"><span className="rl-plus">+</span><CreamDie value={d.value} label={d.key} /></span>)}
        </div>
        <div className={`rl-box ${matching && roll.kind === "major_critical_failure" ? "despair" : tone}`} role="status">
          <p className="rl-box-title">{resultTitle()}</p>
          <p>{matching ? (roll.kind === "major_critical_failure" ? "Both Dyad Dice show 1. You fail, and you roll on the Critical failure table." : `Both Dyad Dice show ${roll.balance}. ${roll.kind === "major_critical_success" ? "You succeed, and clear all your Willpower." : "You succeed, and clear 3 Willpower."}`) : `Your ${tone === "balance" ? "Balance" : "Despair"} die is higher than your ${tone === "balance" ? "Despair" : "Balance"} die.`}</p>
          <p className="sr-only">Total {total}</p>
        </div>
        {!matching && (
          <RadioBoxes
            label="Did this roll succeed or fail?"
            name={`${titleId}-answer`}
            value={answer}
            onChange={(v) => { setAnswer(v); setAnswerError(""); }}
            options={options}
            error={answerError || null}
            invalidRef={firstRadio}
          />
        )}
        {matching && !roll.pending && roll.effects.gmDespair > 0 && null}
        {critBlock()}
        {applyError && <p className="err" role="alert">{applyError}</p>}
        {buttons(
          <>
            <button type="button" className="btn" disabled={working} onClick={() => void mainResult()}>{working ? "Working…" : mainLabel}</button>
            <button type="button" className="btn ghost" onClick={disregard}>Disregard roll</button>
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
            {total.dice.map((d, i) => <span key={i} className="rl-bonus">{i > 0 && <span className="rl-plus">+</span>}<CreamDie value={d.value} label={d.label} /></span>)}
            {total.plain.map((p, i) => <span key={`p${i}`} className="rl-plus">{total.dice.length || i > 0 ? signed(p.amount) : p.amount}</span>)}
          </div>
          <div className={kind === "damage" ? "rl-box dmg" : "rl-box dmg"} role="status">
            <p className="rl-box-title">{kind === "damage" ? total.title : String(total.total)}</p>
            {total.text ? <p>{total.text}</p> : null}
          </div>
        </>
      )}
      {buttons(<button type="button" className="btn" onClick={finishRoll}>Done</button>)}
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
        <div className={`rl-box balance`}>
          <p className="rl-box-title">{dmgCrit === "minor" ? "Minor critical" : "Major critical"}</p>
          <p>{dmgCrit === "minor" ? `Your weapon’s damage dice are doubled. ${damageText({ dice: weaponDice(), flat: req?.damage?.flat ?? 0 })} shows as ${damageText({ dice: crit.dice, flat: crit.flat })}.` : `Your weapon deals its most, doubled: ${crit.fixed}.`}</p>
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
        className={`roller ${open ? "open" : ""}`}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="roller-scroll" ref={bodyRef}>
          <header className="rl-head">
            <p className="rl-aurebesh" aria-hidden="true">{title}</p>
            <div className="rl-head-row">
              <h2 id={titleId} ref={titleRef} tabIndex={-1}>{title}</h2>
              <button type="button" className="rl-icon rl-close" onClick={dismiss} aria-label="Close dice roller">×</button>
            </div>
            {introFor() && <p className="rl-intro">{introFor()}</p>}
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
