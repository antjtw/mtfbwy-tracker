"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ConditionNotice, CharacterBuild, WillpowerPenalty } from "@/components/Tracker";
import { DespairChip, usePolledDespair } from "@/components/Despair";
import { RollerDrawer, type RollRequest } from "@/components/roller/RollerDrawer";
import { SlotGrid } from "@/components/SlotGrid";
import { SyncBadge, usePolledCharacters } from "@/components/usePolledCharacters";
import { DAMAGE_SEVERITIES, applyDamage } from "@/lib/damage";
import type { RuleCondition } from "@/lib/rules/conditions";
import type { Sheet } from "@/lib/hero/sheet";
import { TRAIT_NAMES, type ProficiencyStep, type Weapon } from "@/lib/hero/types";
import { despairPool, MAX_SLOTS, type Character } from "@/lib/types";
import { ActionTabs, type Act } from "./ActionTabs";
import { Breakdown } from "./Breakdown";
import { ConditionsTile } from "./ConditionsTile";
import { Panel, Plain, Rollable, sign } from "./parts";
import { stateLabel, withStates } from "@/lib/hero/effectsApply";
import { rollBonuses, type RollAsk } from "./StatsTab";
import { TIMED_PREFIX, timedSteps, conditionCountdown, conditionDisadvantage, conditionReminders, penaltyFactor, speedFactor, focusWarning } from "@/lib/hero/conditionEffects";
import { CharacterLockup } from "./CharacterLockup";
import { ConditionBlocks, SkillList } from "./SkillList";
import { SkillTier } from "./SkillTier";
import { stateGains } from "@/lib/hero/rollModifiers";
import { RestView } from "./RestView";
import { ActionLock, FOCUS_LOCK } from "./actionLock";
import { SectionHeader, SectionOverview, nextSection, useSmallScreen, type SectionKey } from "./SectionCarousel";
import { UseBoxes } from "./AbilitiesTab";
import { usePlay } from "./usePlay";
import { useFeed } from "./useFeed";
import { useSharedState } from "./useSharedState";
import { afterInterrupt, justRanOut, offers, type Interrupt } from "@/lib/hero/interrupts";
import { beatsAny, compareTargets, powerFor, type AreaPower } from "@/lib/hero/areaPowers";
import { attackModifier } from "@/lib/hero/playData";
import { IncomingCard } from "./IncomingCard";
import { furyRiders } from "@/lib/hero/furyDamage";
import { ammoKey, isAmmoKey, isLuckyShot } from "@/lib/hero/ammo";
import { FOCUS_KEY, MAX_COUNTDOWN, countdownKey, countdownLabel, countdownsOf, gmHoldsFocus, tickCountdowns } from "@/lib/hero/focus";
import { costOf, furyBlocked, furyDamage, furyEndedBy, furyEndsOnHp, payWillpower } from "@/lib/hero/playRules";
import { TS_DIFFICULTY, TS_PROGRESS, TS_TARGET, progressFor, toolEffect } from "@/lib/hero/targetScore";
import { useSheetSave } from "./useSheetSave";

/**
 * The character sheet: everything about a Hero on one page. Traits and the slots that change in play run across the top;
 * below, a quarter of the width for bonuses, saving rolls and proficiencies, a quarter for skills, and half for
 * weapons and everything the Hero can do. Anything that can be rolled is a button that opens the dice roller.
 */
/** The order the design lists saving rolls in, two to a row */
const SAVE_ORDER = ["STR", "RES", "AGI", "FOR", "INT", "PRE"] as const;

export function CharacterSheet({ initial, despair, sheet, conditions, readOnly = false, readerNote, pool: shared }: { /** The adventure whose Despair this Hero feeds, when it is in one */ pool?: { key: string; label: string }; initial: Character; despair: Record<string, number>; playerName: string; sheet: Sheet; conditions: RuleCondition[]; /** Someone reading another player's sheet: nothing they do here is saved, and the edit and rest links are left out */ readOnly?: boolean; readerNote?: string }) {
  const { chars, patch, sync } = usePolledCharacters([initial], `/api/characters/${initial.id}`, 2000, readOnly);
  const ch = chars[0] ?? initial;
  const pool = shared?.key ?? despairPool(ch);
  const poolLabel = shared?.label ?? pool;
  const { values, add: addDespair } = usePolledDespair(despair);
  const play = usePlay(initial.id, sheet.used, readOnly);
  const { save, error: saveError } = useSheetSave(initial.id, readOnly);
  const feed = useFeed();
  const [view, setView] = useState<"sheet" | "breakdown" | "short" | "full">("sheet");
  const [section, setSection] = useState<SectionKey>("stats"); // the open section of the small-screen sheet
  const [overview, setOverview] = useState(false); // the small-screen dashboard of sections
  const small = useSmallScreen();
  const [notes, setNotes] = useState(sheet.notes); // kept here so a rest can write into them
  const [flash, setFlash] = useState(0);
  const [damageMsg, setDamageMsg] = useState("");
  const [weapons, setWeapons] = useState<Weapon[]>(sheet.loadout);
  const [activeConditions, setActiveConditions] = useState<string[]>(sheet.conditions);
  const [rollRequest, setRollRequest] = useState<RollRequest | null>(null);
  const askRoll = (ask: RollAsk) => setRollRequest((r) => {
    // Conditions apply to action rolls on their own; damage dice and other plain dice are left alone
    const actionRoll = ask.kind !== "die";
    const sure = actionRoll ? conditionDisadvantage(activeConditions).filter((s) => !(ask.disadvantage ?? []).includes(s)) : [];
    const maybe = [...(ask.maybe ?? []), ...conditionReminders(activeConditions, ask.kind)];
    return { ...ask, disadvantage: [...(ask.disadvantage ?? []), ...sure], maybe, id: (r?.id ?? 0) + 1 };
  });

  const traitMods = Object.fromEntries(sheet.traits.map((t) => [t.trait, t.modifier])) as Record<(typeof sheet.traits)[number]["trait"], number>;
  const linked = new Set(sheet.abilities.map((a) => a.resourceKey)); // uses shown on their feature, not as boxes
  const spendable = sheet.resources.filter((r) => r.spendable && !linked.has(r.key));
  const dice = sheet.resources.filter((r) => !r.spendable);
  const fury = sheet.resources.find((r) => r.name === "Fury");

  const buzz = (marking: boolean) => {
    try {
      navigator.vibrate?.(marking ? 20 : 10);
    } catch {
      /* no vibration */
    }
  };
  const takeDamage = (severity: (typeof DAMAGE_SEVERITIES)[number]["key"]) => {
    // A Dying Hero marks Willpower, not Hit Points
    const [used, max, word] = dying ? [ch.wp_used, ch.wp_max, "Willpower slot"] : [ch.hp_used, ch.hp_max, "hit point"];
    const r = applyDamage(used, max, severity);
    endAssessOnDamage(severity);
    if (r.marked === 0) return setDamageMsg(max === 0 ? `No ${word}s are unlocked.` : `No ${word}s left to mark.`);
    buzz(true);
    setFlash((n) => n + 1);
    patch(ch.id, dying ? { wp_used: r.used } : { hp_used: r.used });
    setDamageMsg(`${r.marked} ${word}${r.marked === 1 ? "" : "s"} marked${dying ? " (you are Dying)" : ""}; ${r.remaining} remaining.`);
  };

  const inFury = !!play.used["state:fury"];
  const dying = activeConditions.includes("dying");
  const sp = speedFactor(activeConditions);
  // Speed abilities that hold only in a state (Adrenaline surge in Fury) are added while the state is on, then conditions halve or stop it
  const speedBonus = sheet.effects.filter((r) => r.target === "speed" && (!r.state || !!play.used[`state:${r.state}`])).reduce((n, r) => n + r.amount, 0);
  const speedBase = sheet.speed.metres + speedBonus;
  const speed = { metres: Math.floor(speedBase * sp.factor * 10) / 10, squares: Math.floor(Math.round(speedBase / 1.5) * sp.factor), why: sp.why };
  const unconscious = activeConditions.includes("unconscious");

  // Timed conditions run on a Countdown (6): it starts when the condition is added, and the condition goes when the Countdown ends
  const conditionName = (id: string) => conditions.find((x) => x.id === id)?.name ?? id;
  // Conditions are changed from the latest list, so an Undo pressed later keeps whatever has happened since
  const putConditions = (next: string[]) => { latest.current.conds = next; setActiveConditions(next); save({ conditions: next }); };
  const addConditions = (ids: string[]) => putConditions([...latest.current.conds, ...ids.filter((c) => !latest.current.conds.includes(c))]);
  const dropConditions = (ids: string[]) => putConditions(latest.current.conds.filter((c) => !ids.includes(c)));
  /** Ends this Hero's own Countdown of that name, leaving another Hero's alone */
  const endOwnCountdown = async (label: string) => {
    if (!sh) { await play.set(countdownKey(label), 0); return; }
    for (const c of sh.countdowns.filter((x) => x.by === ch.id && x.label.toLowerCase() === label.toLowerCase())) await group.send({ type: "countdown.end", id: c.id });
  };
  const changeConditions = async (ids: string[]) => {
    const added = ids.filter((c) => !latest.current.conds.includes(c));
    const gone = latest.current.conds.filter((c) => !ids.includes(c));
    putConditions(ids);
    // Gaining Dying or Unconscious ends Fury, unless Deathless Fury or Juggernaut's Resolve carries it on
    const fell = inFury ? furyEndedBy(added, { deathless, juggernaut, wpUsed: ch.wp_used, wpMax: ch.wp_max }) : null;
    if (fell) await endFury(`Fury ended: you fell ${fell === "dying" ? "Dying" : "Unconscious"}`);
    for (const id of added) {
      const n = conditionCountdown(id);
      if (!n) continue;
      const stop = await beginCountdown(conditionName(id), n);
      if (stop) feed.post(`${conditionName(id)}: Countdown (${n}) started`, async () => { dropConditions([id]); await stop(); });
    }
    for (const id of gone) if (conditionCountdown(id)) await endOwnCountdown(conditionName(id));
  };
  /** Starts a Countdown for an ability and hands back the way to take it off again, with no feed line of its own */
  const lastCountdownId = useRef("");
  const beginCountdown = async (label: string, n: number): Promise<(() => Promise<void>) | null> => {
    if (sh) {
      const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `c${Date.now()}`;
      if ((await group.send({ type: "countdown.add", id, label, value: n, by: ch.id })) === null) return null;
      lastCountdownId.current = id;
      return async () => { await group.send({ type: "countdown.end", id }); };
    }
    const key = countdownKey(label);
    if (!(await play.set(key, n))) return null;
    return async () => { await play.set(key, 0); };
  };

  // Assess (Vanguard): on taking the Focus, mark 1 Willpower and spend a use to hold a stance for a Countdown (4), or (6) with Steady Read
  const assessRes = sheet.resources.find((r) => r.name === "Assess" && r.spendable);
  const steadyRead = sheet.abilities.some((a) => a.name.trim().toLowerCase() === "steady read");
  const [assessStance, setAssessStance] = useState<"target" | "threat" | "weakness">("target");
  const [assessSubject, setAssessSubject] = useState("");
  const assessNow = async () => {
    if (!assessRes) return;
    const used = play.used[assessRes.key] ?? 0;
    const n = steadyRead ? 6 : 4;
    const subject = assessSubject.trim();
    if (sh?.assess && sh.assess.heroId === ch.id) await group.send({ type: "countdown.end", id: sh.assess.cdId });
    const label = `Assess: ${assessStance[0].toUpperCase()}${assessStance.slice(1)}`;
    const ok = await act({ name: `Assessed (${assessStance}${subject ? `: ${subject}` : ""})`, cost: 1, useKey: assessRes.key, used, max: assessRes.count, countdown: { label, value: n } });
    if (ok && sh && lastCountdownId.current) await group.send({ type: "assess.set", assess: { heroId: ch.id, heroName: ch.name, stance: assessStance, subject, bonus: traitMods.PRE, cdId: lastCountdownId.current } });
    setAssessSubject("");
  };
  const endAssess = async () => { if (sh?.assess) { await group.send({ type: "countdown.end", id: sh.assess.cdId }); feed.post("Assess stance ended by hand"); } };
  /** Severe or Massive damage ends the stance early; with Steady Read only Massive does */
  const endAssessOnDamage = (severity?: string) => {
    if (!myAssess || !severity) return;
    if (severity === "massive" || severity === "death" || (severity === "severe" && !steadyRead)) { void group.send({ type: "countdown.end", id: myAssess.cdId }); feed.post("Assess stance ended: you took heavy damage"); }
  };

  /** Using an ability: pays its Willpower (doubled when Dying), spends the use, runs the extra step, posts a line the player can undo */
  const act = async (o: Parameters<Act>[0]): Promise<boolean> => {
    const pay = payWillpower(ch.wp_used, ch.wp_max, o.cost, dying);
    if (o.useKey && !(await play.set(o.useKey, (o.used ?? 0) + 1))) return false;
    if (o.also && !(await o.also())) { if (o.useKey) await play.set(o.useKey, o.used ?? 0); return false; }
    if (pay.paid > 0) markSlots({ wp: pay.paid });
    if (o.roll) {
      const sk = sheet.skills.find((x) => x.skill === o.roll!.skill);
      if (sk) askRoll({ kind: "skill", label: o.roll.label, modifier: sk.modifier, ...rollBonuses(sheet.rollMods.skills[sk.skill], active), note: o.roll.note });
    }
    const stopCountdown = o.countdown ? await beginCountdown(o.countdown.label, Math.min(MAX_COUNTDOWN, o.countdown.value)) : null;
    const bits = [
      o.countdown ? `Countdown (${Math.min(MAX_COUNTDOWN, o.countdown.value)}) started` : "",
      pay.paid > 0 ? `marked ${pay.paid} Willpower${dying ? " (doubled, you are Dying)" : ""}` : "",
      pay.paid < pay.owed ? `${pay.owed - pay.paid} Willpower short, no slots left` : "",
      o.useKey && o.max ? `${(o.used ?? 0) + 1} of ${o.max} uses spent` : "",
      o.extra ?? "",
    ].filter(Boolean);
    // An Undo takes back what this press did and nothing that has happened since
    feed.post(`${o.name}: ${bits.join(", ") || "used"}`, async () => {
      const may = o.canUndo ? await o.canUndo() : true;
      if (may === "keep") { feed.post("Couldn’t reach the table, so nothing was undone"); return false; }
      if (!may) { feed.post(`${o.name}: already accepted, so it can’t be undone`); return; }
      if (pay.paid > 0) markSlots({ wp: -pay.paid });
      if (o.useKey) await play.set(o.useKey, Math.max(0, play.get(o.useKey) - 1));
      await stopCountdown?.();
      await o.undoAlso?.();
    });
    return true;
  };
  const furyHeld = furyBlocked({ dying, unconscious, hpUsed: ch.hp_used, hpMax: ch.hp_max });
  const furyDmg = furyDamage(sheet.level);
  // Marking the last Hit Point slot ends Fury, and says so

  // Focus, Countdowns and rests are shared by the whole table when this Hero is in an adventure; on its own the sheet keeps its own
  const group = useSharedState(readOnly ? undefined : shared?.key);
  const sh = group.state;
  const attacks = sh?.incoming.filter((i) => i.heroId === ch.id) ?? [];
  const myAssess = sh?.assess && sh.assess.heroId === ch.id ? sh.assess : null;
  const theirAssess = sh?.assess && sh.assess.heroId !== ch.id ? sh.assess : null;
  const gmFocus = sh ? sh.focus.holder === "gm" : gmHoldsFocus(play.used);
  const cds: { key: string; label: string; value: number; theirs?: boolean }[] = sh ? sh.countdowns.map((c) => ({ key: c.id, label: c.label, value: c.value, theirs: c.by !== ch.id && !group.gm })) : countdownsOf(play.used);
  const attacked = useRef(false); // an attack or casting roll was made during this Focus
  // Kept with the Hero, so a reload doesn't lose the question
  const sustain = !!play.used["state:sustain"];
  const setSustain = (on: boolean) => { if (!!play.get("state:sustain") !== on) void play.set("state:sustain", on ? 1 : 0); };
  const [cdLabel, setCdLabel] = useState("");
  const [cdValue, setCdValue] = useState("4");
  const latest = useRef({ used: play.used, inFury, gmFocus, conds: activeConditions, hp: ch.hp_used, wp: ch.wp_used, ar: ch.ar_used });
  latest.current = { used: play.used, inFury, gmFocus, conds: activeConditions, hp: ch.hp_used, wp: ch.wp_used, ar: ch.ar_used };
  /** Marks (or, with a minus, clears) slots on top of whatever is marked now */
  const markSlots = (by: { hp?: number; wp?: number; ar?: number }) => {
    const change: Partial<Character> = {};
    for (const [t, max] of [["hp", ch.hp_max], ["wp", ch.wp_max], ["ar", ch.ar_max]] as const) {
      if (by[t]) change[`${t}_used`] = latest.current[t] = Math.max(0, Math.min(max, latest.current[t] + by[t]));
    }
    if (Object.keys(change).length) patch(ch.id, change);
  };
  const holderLine = (toGM: boolean) => (toGM ? "the GM holds the Focus" : "the Heroes hold the Focus");
  const moveFocus = async (toGM: boolean) => (sh ? (await group.send({ type: "focus", holder: toGM ? "gm" : "heroes" })) !== null : play.set(FOCUS_KEY, toGM ? 1 : 0));
  const setFocus = async (toGM: boolean, why: string) => {
    if (!(await moveFocus(toGM))) return;
    feed.post(`${why}: ${holderLine(toGM)}`, async () => { await moveFocus(!toGM); });
  };
  // Taking the Focus back ends last Focus's stance, so the Hero picks again
  const stanceReset = useRef<() => void>(() => undefined);
  // Losing the Focus in Fury without an attack asks to sustain it; getting the Focus back starts a fresh count
  const ready = !shared?.key || sh !== null || group.refused;
  const prevGm = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    const was = prevGm.current;
    prevGm.current = gmFocus;
    if (was === null || was === gmFocus) return;
    if (gmFocus) { if (inFury && !attacked.current && !readOnly) setSustain(true); }
    else {
      attacked.current = false; setSustain(false); stanceReset.current();
      // Ignited: each time you take the Focus, take 1d6 Fire damage
      if (!readOnly && activeConditions.includes("ignited")) askRoll({ kind: "die", label: "Ignited: 1d6 Fire damage", modifier: 0, dice: { d6: 1 }, note: ["You took the Focus while Ignited. Mark the damage as a hit", "Mark off a Willpower to douse yourself and end the condition"] });
    }
  }, [gmFocus, ready, inFury, readOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  // A timed condition ends with the Hero's own Countdown: run down by anyone's roll, or ended by hand
  const ownCountdowns = (sh ? sh.countdowns.filter((c) => c.by === ch.id) : countdownsOf(play.used)).map((c) => c.label);
  const marking = useRef(new Set<string>()); // each mark is tried once, so a failed save can't loop
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!ready || readOnly || play.saving) return;
    const steps = timedSteps(activeConditions, play.used, ownCountdowns, conditionName);
    for (const id of marking.current) if (!activeConditions.includes(id)) marking.current.delete(id);
    for (const id of steps.unmark) void play.set(`${TIMED_PREFIX}${id}`, 0);
    for (const id of steps.mark) if (!marking.current.has(id)) {
      marking.current.add(id);
      // A mark that didn't save is tried again shortly, or the condition would outlast its Countdown
      void play.set(`${TIMED_PREFIX}${id}`, 1).then((ok) => { if (!ok) setTimeout(() => { marking.current.delete(id); setRetry((n) => n + 1); }, 10000); });
    }
    for (const id of steps.end) {
      void play.set(`${TIMED_PREFIX}${id}`, 0);
      dropConditions([id]);
      feed.post(`${conditionName(id)} ended with its Countdown`, () => addConditions([id]));
    }
  }, [ready, readOnly, play.saving, retry, JSON.stringify([activeConditions, ownCountdowns])]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!inFury && !readOnly) setSustain(false); }, [inFury]); // eslint-disable-line react-hooks/exhaustive-deps
  // What others did that changed this sheet or the table: a line each, from the moment the sheet opened
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (!sh) return;
    const from = seen.current;
    seen.current = sh.seq;
    if (from === null || readOnly) return;
    for (const e of sh.log) {
      if (e.n <= from || e.by === group.me || (e.to && e.to !== ch.id)) continue;
      const back = e.restore?.by === ch.id ? e.restore : null;
      // A timed condition's own line says it better, and can be undone
      if (back && conditions.some((c) => conditionCountdown(c.id) && c.name.toLowerCase() === back.label.toLowerCase())) continue;
      feed.post(e.text, back ? async () => { await group.send({ type: "countdown.add", ...back }); } : undefined);
    }
  }, [sh?.seq]); // eslint-disable-line react-hooks/exhaustive-deps
  stanceReset.current = () => {
    if (readOnly || stanceStates.length === 0) return;
    for (const x of stanceStates) if (play.used[`state:${x}`]) void play.set(`state:${x}`, 0);
    setStancePrompt(true);
  };
  const startCountdown = async () => {
    const label = cdLabel.trim();
    const n = Math.max(1, Math.min(MAX_COUNTDOWN, parseInt(cdValue, 10) || 0));
    if (!label || !n) return;
    if (sh) {
      const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `c${Date.now()}`;
      if ((await group.send({ type: "countdown.add", id, label, value: n, by: ch.id })) === null) return;
      setCdLabel("");
      feed.post(`Countdown started: ${label} (${n})`, async () => { await group.send({ type: "countdown.end", id }); });
      return;
    }
    const key = countdownKey(label);
    if (await play.set(key, n)) {
      setCdLabel("");
      feed.post(`Countdown started: ${label} (${n})`, async () => { await play.set(key, 0); });
    }
  };
  const endCountdown = async (c: { key: string; label: string; value: number }) => {
    if (sh) {
      const mine = sh.countdowns.find((x) => x.id === c.key);
      if ((await group.send({ type: "countdown.end", id: c.key })) === null) return;
      feed.post(`${c.label} ended by hand`, async () => { if (mine) await group.send({ type: "countdown.add", id: mine.id, label: mine.label, value: mine.value, by: mine.by }); });
    } else {
      await play.set(c.key, 0);
      feed.post(`${c.label} ended by hand`, async () => { await play.set(c.key, c.value); });
    }
  };
  // Area powers: one roll against every adversary in range, then one damage roll for the ones it beat
  const areaPending = useRef<{ power: AreaPower; key: string; difficulties: number[] } | null>(null);
  const [areaResult, setAreaResult] = useState<{ power: AreaPower; total: number; kind: string; difficulties: number[]; hits: boolean[] } | null>(null);
  const areaKey = useRef("");
  const areaModifier = (p: AreaPower): number | null => {
    if (p.roll.type === "attack") return weapons[0] ? attackModifier(weapons[0], traitMods, sheet.proficiencyBonus) : null;
    const kind = p.roll.kind;
    return sheet.casting.find((c) => c.kind === kind)?.modifier ?? null;
  };
  const castArea = async (key: string, power: AreaPower, difficulties: number[]) => {
    const mod = areaModifier(power);
    if (mod === null || difficulties.length === 0) return;
    if (sh) {
      // At the table the GM sets the Difficulties, so the Hero only says how many adversaries are in range
      const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `a${Date.now()}`;
      areaKey.current = key;
      const ok = await group.send({ type: "area.open", id, heroId: ch.id, power: power.name, range: power.range, count: difficulties.length });
      if (ok === null) feed.post(`${power.name}: couldn’t reach the table. Try again.`);
      return;
    }
    if (power.cost > 0 && !(await act({ name: power.name, cost: power.cost }))) return;
    areaPending.current = { power, key, difficulties };
    setAreaResult(null);
    askRoll({ kind: power.roll.type === "casting" ? "casting" : "attack", label: power.name, modifier: mod, difficulty: Math.min(...difficulties), ref: `area:${key}` });
  };
  const settleArea = (out: { total: number; kind: string; label: string }) => {
    const pend = areaPending.current;
    areaPending.current = null;
    if (!pend) return;
    const hits = compareTargets(out.total, pend.difficulties, out.kind);
    const n = hits.filter(Boolean).length;
    if (sh) {
      if (beatsAny(hits) && pend.power.costOnHit) void act({ name: `${pend.power.name} (on a hit)`, cost: pend.power.costOnHit });
      feed.post(`${pend.power.name}: ${out.total} (${out.label}), the GM confirms the hits`);
      void group.send({ type: "area.result", total: out.total, outcome: out.label, hits });
      return;
    }
    if (beatsAny(hits) && pend.power.costOnHit) void act({ name: `${pend.power.name} (on a hit)`, cost: pend.power.costOnHit });
    feed.post(`${pend.power.name}: ${out.total} (${out.label}), hit ${n} of ${hits.length}${n ? `, each ${pend.power.rider}` : ""}`);
    setAreaResult({ power: pend.power, total: out.total, kind: out.label, difficulties: pend.difficulties, hits });
  };
  // The cast the table is running for this Hero, once the GM has set the targets
  const tableArea = sh?.area && sh.area.heroId === ch.id ? sh.area : null;
  const tablePower = tableArea ? powerFor(tableArea.power) : undefined;
  const rollTableArea = async () => {
    if (!tableArea?.difficulties || !tablePower) return;
    const mod = areaModifier(tablePower);
    if (mod === null) return;
    if (tablePower.cost > 0 && !(await act({ name: tablePower.name, cost: tablePower.cost }))) return;
    areaPending.current = { power: tablePower, key: areaKey.current, difficulties: tableArea.difficulties };
    askRoll({ kind: tablePower.roll.type === "casting" ? "casting" : "attack", label: tablePower.name, modifier: mod, difficulty: Math.min(...tableArea.difficulties), ref: `area:${areaKey.current || "table"}` });
  };
  const areaView = tableArea?.hits && tablePower ? { power: tablePower, total: tableArea.total ?? 0, hits: tableArea.hits } : areaResult && !sh ? areaResult : null;
  const closeArea = () => { if (sh) void group.send({ type: "area.clear" }); else setAreaResult(null); };
  const rollAreaDamage = () => {
    if (!areaView) return;
    const p = areaView.power;
    if (p.damage === "sentinel") {
      const die = sheet.resources.find((r) => r.name === "Sentinel Die");
      const count = die?.count ?? 1;
      const flat = traitMods.FOR;
      askRoll({ kind: "die", label: `${p.name} damage`, modifier: flat, dice: { d4: count }, note: [`${count}d4 Sentinel dice + ${flat} FOR to each adversary hit`, `Each adversary hit ${p.rider}`] });
    }
  };
  // Offers from allies: accepting changes this sheet and tells the table
  const [offerPick, setOfferPick] = useState("");
  const acceptOffer = async (o: { id: string; kind: "hp" | "wp" | "condition"; amount: number; source: string; fromName: string }) => {
    const pick = offerPick;
    // The table is told first: an offer its sender has taken back gives nothing
    if ((await group.send({ type: "offer.resolve", id: o.id, accepted: true })) === null) return feed.post(`${o.source} from ${o.fromName}: withdrawn, or the table could not be reached. Nothing changed`);
    setOfferPick("");
    const line = `${o.source} from ${o.fromName}: accepted`;
    if (o.kind === "condition") {
      if (!pick) return;
      dropConditions([pick]);
      if (conditionCountdown(pick)) void endOwnCountdown(conditionName(pick));
      feed.post(line, () => addConditions([pick]));
    } else {
      const t = o.kind;
      const cleared = Math.min(o.amount, latest.current[t]);
      markSlots({ [t]: -cleared });
      feed.post(line, () => markSlots({ [t]: cleared }));
    }
  };
  // Resourceful: once per full rest, after failing a Dyad roll, reroll both dice and use the new result
  const resourcefulAbility = sheet.abilities.find((a) => a.name.trim().toLowerCase() === "resourceful");
  const resourcefulKey = resourcefulAbility ? `ability:${resourcefulAbility.key}` : "";
  const resourcefulUsed = resourcefulAbility ? play.used[resourcefulKey] ?? 0 : 0;
  const resourcefulLeft = resourcefulAbility ? (resourcefulAbility.uses ?? 1) - resourcefulUsed : 0;
  const resourceful = resourcefulAbility && !readOnly && resourcefulLeft > 0
    ? { name: "Resourceful", left: resourcefulLeft, use: async () => { const ok = await play.set(resourcefulKey, resourcefulUsed + 1); if (ok) feed.post(`Resourceful: rerolled both dice, ${resourcefulLeft - 1} left`, async () => { await play.set(resourcefulKey, Math.max(0, play.get(resourcefulKey) - 1)); }); return ok; } }
    : null;
  // Every roll the Hero settles: an attack counts for Fury, a failure passes the Focus, and each Countdown ticks down
  // Target Score work: set the Target and Difficulty, each roll adds progress by the rules table
  const [tsTarget, setTsTarget] = useState("");
  const [tsDiff, setTsDiff] = useState("");
  const [tsTool, setTsTool] = useState<"none" | "proficient" | "expertise">("proficient");
  // A ritual adds a casting modifier (Security spike); a downtime project adds none
  const [tsCast, setTsCast] = useState("");
  const tsGoal = play.used[TS_TARGET] ?? 0;
  const tsHave = play.used[TS_PROGRESS] ?? 0;
  const startTargetScore = async () => {
    const t = Number(tsTarget), d = Number(tsDiff);
    if (!Number.isInteger(t) || t < 1 || !Number.isInteger(d) || d < 1) return;
    await play.set(TS_TARGET, t); await play.set(TS_DIFFICULTY, d); await play.set(TS_PROGRESS, 0);
    feed.post(`Target Score ${t} / ${d} started`, async () => { await play.set(TS_TARGET, 0); await play.set(TS_DIFFICULTY, 0); await play.set(TS_PROGRESS, 0); });
    setTsTarget(""); setTsDiff("");
  };
  const workTargetScore = () => {
    const fx = toolEffect(tsTool);
    const cast = sheet.casting.find((c) => c.kind === tsCast);
    askRoll({ kind: cast ? "casting" : "skill", label: cast ? `Target Score work (${cast.kind})` : "Target Score work", modifier: fx.modifier + (cast?.modifier ?? 0), difficulty: play.used[TS_DIFFICULTY] ?? undefined, ref: "ts", note: [fx.note, `Target ${tsGoal}, ${tsHave} so far`] });
  };
  const settleTargetScore = (out: { kind: string | null; total: number }) => {
    if (!out.kind || !tsGoal) return;
    const r = progressFor(out.kind, out.total, tsGoal);
    const before = play.get(TS_PROGRESS);
    const next = Math.min(tsGoal, before + r.added);
    void play.set(TS_PROGRESS, next);
    const done = next >= tsGoal && before < tsGoal;
    // Security spike: completing the ritual gives control of the system until the Hero lets go or the GM spends 3 Despair to end it
    const takes = done && sheet.abilities.some((a) => a.name.trim().toLowerCase() === "security spike");
    if (takes) { if (sh) void group.send({ type: "control.set", heroId: ch.id, heroName: ch.name }); else void play.set("state:controls-system", 1); }
    feed.post(`Target Score: ${r.note}. ${next} of ${tsGoal}${next >= tsGoal ? ". Complete" : ""}${takes ? ". You now control the system. The GM can spend 3 Despair to end it early" : ""}`, async () => { await play.set(TS_PROGRESS, Math.max(0, play.get(TS_PROGRESS) - (next - before))); if (takes) { if (sh) await group.send({ type: "control.end", heroId: ch.id }); else await play.set("state:controls-system", 0); } });
  };
  const onSettled = async (out: { effects: { focusToGM: boolean } }, about: { kind: string; label: string; ref?: string }) => {
    if (readOnly) return;
    if (about.ref === "ts") settleTargetScore(out as unknown as { kind: string | null; total: number });
    if (about.ref?.startsWith("area:")) settleArea(out as unknown as { total: number; kind: string; label: string });
    if (about.kind === "attack" || about.kind === "casting") attacked.current = true;
    if (about.ref && isAmmoKey(about.ref) && sh?.ammo !== false) {
      const o = out as unknown as { balance: number; despair: number };
      const before = play.get(about.ref);
      if (isLuckyShot(o.balance, o.despair)) feed.post(`${about.label}: Lucky shot, no shot marked`);
      else { void play.set(about.ref, before + 1); feed.post(`${about.label}: 1 shot marked`, async () => { await play.set(about.ref!, Math.max(0, play.get(about.ref!) - 1)); }); }
    }
    if (sh) {
      const notes = await group.send({ type: "roll", failed: out.effects.focusToGM });
      for (const n of notes ?? []) feed.post(n);
      return;
    }
    const { next, ended, ticked } = tickCountdowns(latest.current.used);
    for (const k of ticked) void play.set(k, next[k]);
    for (const k of ended) { feed.post(`${countdownLabel(k)} ended`, async () => { await play.set(k, 1); }); }
    if (out.effects.focusToGM && !latest.current.gmFocus) void setFocus(true, "Roll failed");
  };
  // A rest the table voted for, or the GM called
  const rest = sh?.rest ?? null;
  const restOpen: "short" | "full" | null = rest?.status === "started" ? rest.kind : rest?.status === "interrupted" && rest.gives === "short" ? "short" : null;
  const voter = !!sh && !group.gm && !readOnly;
  const voted = rest?.votes ? Object.keys(rest.votes).length : 0;
  const tookRest = !!rest && rest.status !== "voting" && rest.done.includes(group.me);
  const [restLost, setRestLost] = useState(false);
  /** A rest the table is running, or the GM's own, opens; otherwise a Hero at the table proposes it */
  const openRest = (kind: "short" | "full") => {
    setRestLost(false);
    if (!sh || group.gm || restOpen === kind) setView(kind);
    else void group.send({ type: "rest.propose", kind }).then((n) => n?.forEach((x) => feed.post(x)));
  };
  // Interrupted while the player is still choosing: a full rest becomes a short one, a short rest gives nothing
  useEffect(() => {
    if (!rest || rest.status !== "interrupted" || view !== rest.kind || tookRest) return;
    if (rest.gives === "short") { setView("short"); feed.post("The full rest was interrupted: it counts as a short rest"); }
    else setRestLost(true);
  }, [rest?.kind, rest?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // Watched interrupts: when the last Hit Point or Willpower slot is marked, ask before using an ability that steps in
  type Offer = Interrupt & { key: string; left: number };
  const [offered, setOffered] = useState<Offer[]>([]);
  const prevSlots = useRef({ hp: ch.hp_used, wp: ch.wp_used });
  useEffect(() => {
    const before = prevSlots.current;
    prevSlots.current = { hp: ch.hp_used, wp: ch.wp_used };
    if (readOnly) return;
    const found: Offer[] = [];
    if (justRanOut({ used: before.hp, max: ch.hp_max }, { used: ch.hp_used, max: ch.hp_max })) found.push(...offers("hp", sheet.abilities, play.used));
    if (justRanOut({ used: before.wp, max: ch.wp_max }, { used: ch.wp_used, max: ch.wp_max })) found.push(...offers("wp", sheet.abilities, play.used));
    // Once a slot on the track is free again, nothing is left for the others to step in on
    const full = { hp: ch.hp_used >= ch.hp_max, wp: ch.wp_used >= ch.wp_max };
    setOffered((o) => [...o.filter((x) => full[x.track]), ...found.filter((f) => !o.some((x) => x.name === f.name))]);
  }, [ch.hp_used, ch.wp_used]); // eslint-disable-line react-hooks/exhaustive-deps
  const useInterrupt = async (o: Offer) => {
    setOffered((x) => x.filter((y) => y.name !== o.name));
    const t = o.track;
    const spentKey = `ability:${o.key}`;
    if (!(await play.set(spentKey, play.get(spentKey) + 1))) return;
    const by = afterInterrupt(t === "hp" ? ch.hp_max : ch.wp_max, o) - latest.current[t];
    markSlots({ [t]: by });
    feed.post(`${o.name}: ${o.ask}${o.note ? ` ${o.note}` : ""} ${o.left - 1} left`, async () => { markSlots({ [t]: -by }); await play.set(spentKey, Math.max(0, play.get(spentKey) - 1)); });
  };
  // Deathless Fury: Fury does not end on the last Hit Point slot, and you do not fall Dying until it ends
  const warCry = sheet.abilities.some((a) => a.name === "War cry" && /enter Fury/i.test(a.text));
  const coercion = sheet.skills.find((x) => x.skill === "Coercion");
  const deathless = sheet.abilities.some((a) => a.name === "Deathless Fury");
  const juggernaut = sheet.abilities.some((a) => a.name.replace(/[’']/g, "'") === "Juggernaut's Resolve");
  const endFury = async (why: string) => {
    const { conds, hp, wp } = latest.current;
    const atZero = furyEndsOnHp({ hpUsed: hp, hpMax: ch.hp_max });
    const falls = deathless && atZero && !conds.includes("dying");
    // Juggernaut's Resolve: if Fury ends while on 0 Willpower, the Hero falls Unconscious
    const out = juggernaut && ch.wp_max > 0 && wp >= ch.wp_max && !conds.includes("unconscious");
    await play.set("state:fury", 0);
    const added = [...(falls ? ["dying"] : []), ...(out ? ["unconscious"] : [])];
    if (added.length) addConditions(added);
    feed.post(`${why}${falls ? ". Deathless Fury is over: you are now Dying" : ""}${out ? ". Juggernaut's Resolve is over: you fall Unconscious" : ""}`, () => {
      void play.set("state:fury", 1);
      if (added.length) dropConditions(added);
    });
  };
  const lastHp = useRef(ch.hp_used);
  useEffect(() => {
    const was = lastHp.current;
    lastHp.current = ch.hp_used;
    if (was !== ch.hp_used && inFury && !readOnly && !deathless && furyEndsOnHp({ hpUsed: ch.hp_used, hpMax: ch.hp_max })) {
      void play.set("state:fury", 0);
      feed.post("Fury ended: the last Hit Point slot was marked", () => { void play.set("state:fury", 1); });
    }
  }, [ch.hp_used, ch.hp_max, inFury, readOnly, play, feed, deathless]);
  const active = inFury ? ["fury"] : [];
  // Abilities that add to Evasion or the thresholds only in a state: the ones switched on count, the rest wait
  const effectStates = [...new Set(sheet.effects.map((r) => r.state).filter((x): x is string => !!x))];
  const onStates = effectStates.filter((x) => !!play.used[`state:${x}`]);
  const evasion = withStates(sheet.evasion, sheet.effects, "evasion", onStates);
  const major = withStates(sheet.thresholds.major, sheet.effects, "threshold.major", onStates);
  const thresholds = { minor: withStates(sheet.thresholds.minor, sheet.effects, "threshold.minor", onStates), major, severe: major * 2, massive: major * 4 };
  // Stances (Form mastery, Battle harmony) are chosen when you take the Focus: one at a time, free the first time, 1 Willpower to switch
  const isStance = (x: string) => x.startsWith("stance:") || x.startsWith("form:");
  const stanceStates = effectStates.filter(isStance);
  const toggleStates = effectStates.filter((x) => x !== "fury" && !isStance(x));
  const activeStance = stanceStates.find((x) => !!play.used[`state:${x}`]);
  const attackBonus = withStates(0, sheet.effects, "attack", onStates);
  const [stancePrompt, setStancePrompt] = useState(false);
  const chooseStance = async (x: string) => {
    if (readOnly || x === activeStance) return;
    const switching = !!activeStance && !gmFocus;
    if (activeStance) await play.set(`state:${activeStance}`, 0);
    const ok = await play.set(`state:${x}`, 1);
    if (!ok) return;
    const prev = activeStance;
    if (switching) await act({ name: `Switched to ${stateLabel(x)}`, cost: 1, undoAlso: async () => { await play.set(`state:${x}`, 0); if (prev) await play.set(`state:${prev}`, 1); } });
    else feed.post(`${stateLabel(x)} chosen`, async () => { await play.set(`state:${x}`, 0); if (prev) await play.set(`state:${prev}`, 1); });
  };
  const gains = inFury ? sheet.abilities.map((a) => stateGains(a.text)).find((g) => g?.state.toLowerCase() === "fury")?.items : undefined;
  const rollRow = (kind: "skill" | "saving", name: string, modifier: number, mods?: Parameters<typeof rollBonuses>[0]) => () =>
    askRoll({ kind, label: name, modifier, ...rollBonuses(mods, active) });

  return (
    <ActionLock.Provider value={gmFocus && !readOnly ? FOCUS_LOCK : null}>
    <div className="cs" data-readonly={readOnly || undefined} data-fury={inFury || undefined} data-active={view === "sheet" && overview ? "overview" : section}>
      <CharacterLockup name={ch.name} portrait={sheet.portrait} build={<CharacterBuild ch={ch} />} editHref={readOnly ? undefined : `/c/${ch.id}/edit`} />

      {readOnly && <p className="note cs-readonly-note" role="note">{readerNote ?? "You are reading this sheet. You can look around and roll, but nothing you do here is saved."}</p>}

      <section className="cs-despair-solo" aria-label="Despair">
        <h2 className="sr-only">Despair</h2>
        <DespairChip value={values[pool] ?? 0} adventure={poolLabel} />
      </section>

      {inFury && (
        <div className="cs-fury" role="status">
          <div>
            <p><strong>Furious · +{furyDmg} Fury damage</strong> on eligible attacks. {deathless ? "Deathless Fury: you keep fighting at 0 Hit Points, then fall Dying when Fury ends. Fury also ends if you fail to maintain it, or rest." : "Fury ends if you run out of Hit Points, fall unconscious, fail to maintain it, or rest."}</p>
            {gains && (
              <ul>{gains.map((g) => <li key={g}>{g}</li>)}</ul>
            )}
            {warCry && coercion && !readOnly && (
              <p><button type="button" className="link-action" onClick={() => askRoll({ kind: "skill", label: "War cry (Coercion)", modifier: coercion.modifier, ...rollBonuses(sheet.rollMods.skills.Coercion, active), note: ["Compare to the Difficulty of each Adversary within Near range who can hear you", "On a success they are Frightened of you until your Fury ends"] })}>Roll War cry (Coercion {sign(coercion.modifier)})</button></p>
            )}
          </div>
          <button type="button" className="cs-fury-end" onClick={() => void endFury("Fury ended by hand")}>End Fury</button>
        </div>
      )}

      <section className="cs-table" aria-label="Focus and Countdowns">
        <div className="cs-table-focus" role="status" data-holder={gmFocus ? "gm" : "heroes"}>
          <span className="cs-focus-pill"><span className="cs-focus-dot" aria-hidden="true" />Focus: {gmFocus ? "the GM" : "the Heroes"}</span>
          {sh && <span className="cs-table-note">Shared with the table</span>}
          {!readOnly && (
            <span className="cs-table-actions">
              <button type="button" className="cs-act" onClick={() => void setFocus(!gmFocus, gmFocus ? "Focus returned" : "Focus passed")}>{gmFocus ? "I take the Focus" : "Pass the Focus"}</button>
              {gmFocus && <button type="button" className="cs-act" title="Mark 3 Willpower to take the Focus from the GM" onClick={() => void act({ name: "Interrupted the GM", cost: 3, also: () => moveFocus(false), undoAlso: () => moveFocus(true), extra: holderLine(false) })}>Interrupt the GM · 3 Willpower</button>}
              {activeConditions.includes("ignited") && <button type="button" className="cs-act" title="Mark 1 Willpower to submerge or douse yourself" onClick={() => void act({ name: "Doused the flames", cost: 1, also: async () => { dropConditions(["ignited"]); return true; }, undoAlso: () => addConditions(["ignited"]) })}>Douse the flames · 1 Willpower</button>}
            </span>
          )}
        </div>
        {gmFocus && !readOnly && <p className="cs-table-note cs-table-hint">The GM has the Focus. You can use trigger moves (1 Willpower each) and make saving rolls. Everything else waits until you take the Focus.</p>}
        {gmFocus && focusWarning(activeConditions) && <p className="cs-table-note cs-table-hint">{focusWarning(activeConditions)}. Check with the GM before you take it.</p>}

        <div className="cs-block">
          <h3 className="cs-block-title">Countdowns</h3>
          {cds.length > 0 ? (
            <ul className="cs-countdowns" aria-label="Countdowns">
              {cds.map((c) => (
                <li key={c.key} className="cs-chip"><span className="cs-chip-label">{c.label}</span><strong className="cs-chip-value">{c.value}</strong>
                  {!readOnly && !c.theirs && <button type="button" className="cs-chip-end" aria-label={`End ${c.label}`} onClick={() => void endCountdown(c)}>End</button>}
                </li>
              ))}
            </ul>
          ) : <p className="cs-table-note">None running. A Countdown loses 1 for every Hero roll and ends at 0.</p>}
          {!readOnly && (
            <form className="cs-form" onSubmit={(e) => { e.preventDefault(); void startCountdown(); }}>
              <label className="cs-fld cs-fld-grow"><span>Name</span><input className="cs-input" value={cdLabel} onChange={(e) => setCdLabel(e.target.value)} placeholder="What is running down" maxLength={30} /></label>
              <label className="cs-fld cs-fld-num"><span>Hero rolls</span><input className="cs-input" type="number" inputMode="numeric" min={1} max={MAX_COUNTDOWN} value={cdValue} onChange={(e) => setCdValue(e.target.value)} /></label>
              <button type="submit" className="cs-act primary" disabled={!cdLabel.trim()}>Start Countdown</button>
            </form>
          )}
        </div>

        {(sh ? sh.controls.some((c) => c.heroId === ch.id) : !!play.used["state:controls-system"]) && (
          <div className="cs-block cs-callout" role="status">
            <h3 className="cs-block-title">Controls the system</h3>
            <p>You have temporary control of the system you spiked. The GM can spend 3 Despair to end it early.</p>
            {!readOnly && <p className="cs-table-actions"><button type="button" className="cs-act" onClick={() => { if (sh) { void group.send({ type: "control.end", heroId: ch.id }); feed.post("Control of the system ended", () => { void group.send({ type: "control.set", heroId: ch.id, heroName: ch.name }); }); } else { void play.set("state:controls-system", 0); feed.post("Control of the system ended", () => { void play.set("state:controls-system", 1); }); } }}>Let go</button></p>}
          </div>
        )}

        {assessRes && !readOnly && (
          <div className="cs-block">
            <h3 className="cs-block-title">Assess</h3>
            <form className="cs-form" onSubmit={(e) => { e.preventDefault(); void assessNow(); }}>
              <label className="cs-fld"><span>Stance</span><select className="cs-select" value={assessStance} disabled={gmFocus} onChange={(e) => setAssessStance(e.target.value as typeof assessStance)}><option value="target">Target</option><option value="threat">Threat</option><option value="weakness">Weakness</option></select></label>
              <label className="cs-fld cs-fld-grow"><span>{assessStance === "target" ? "Priority Target" : assessStance === "threat" ? "Threat" : "Opening"}</span><input className="cs-input" value={assessSubject} disabled={gmFocus} onChange={(e) => setAssessSubject(e.target.value)} maxLength={60} placeholder={assessStance === "target" ? "The sniper" : assessStance === "threat" ? "The reactor" : "A gap in the armour"} /></label>
              <button type="submit" className="cs-act primary" title={gmFocus ? FOCUS_LOCK : undefined} disabled={gmFocus || (play.used[assessRes.key] ?? 0) >= assessRes.count}>Assess · 1 Willpower</button>
            </form>
            <p className="cs-table-note">{Math.max(0, assessRes.count - (play.used[assessRes.key] ?? 0))} uses left. {gmFocus ? "You can only Assess when you take the Focus." : ""}</p>
          </div>
        )}
        {myAssess && (
          <div className="cs-block cs-callout" role="status">
            <h3 className="cs-block-title">Assess: {myAssess.stance}{myAssess.subject ? ` (${myAssess.subject})` : ""}</h3>
            <p>Holds for its Countdown, or until you Assess again. {myAssess.stance === "target" ? `Each ally adds +${myAssess.bonus} damage to their first hit on the Priority Target, which cannot use Hidden against your allies.` : myAssess.stance === "threat" ? "Allies have Advantage on saves against it and need no Perception roll to notice it." : "The next ally to exploit the opening you described has Advantage. If it succeeds with Balance, they clear 1 Willpower."}</p>
            {!readOnly && (
              <p className="cs-table-actions">
                {myAssess.stance === "threat" && <button type="button" className="cs-act" onClick={() => void act({ name: "Delay the threat", cost: 2, extra: "it loses its next action and the Focus passes to an ally of your choice. Tell the GM" })}>Delay it · 2 Willpower</button>}
                {myAssess.stance === "weakness" && <button type="button" className="cs-act" onClick={() => void act({ name: "Asked the GM about the opening", cost: 1, extra: "ask: its most significant vulnerability, what would make it stop or hesitate, or what it is hiding" })}>Ask the GM · 1 Willpower</button>}
                <button type="button" className="cs-act quiet" onClick={() => void endAssess()}>End the stance</button>
              </p>
            )}
          </div>
        )}
        {theirAssess && (
          <div className="cs-block cs-callout" role="status">
            <h3 className="cs-block-title">{theirAssess.heroName} has Assessed: {theirAssess.stance}{theirAssess.subject ? ` (${theirAssess.subject})` : ""}</h3>
            <p>{theirAssess.stance === "target" ? (theirAssess.spent.includes(ch.id) ? "You have used the Priority Target bonus." : `Priority target: +${theirAssess.bonus} damage on your first hit.`) : theirAssess.stance === "threat" ? "You have Advantage on saves against it and need no Perception roll to notice it." : "The next ally to exploit the opening has Advantage."}</p>
            {!readOnly && theirAssess.stance === "target" && !theirAssess.spent.includes(ch.id) && <p className="cs-table-actions"><button type="button" className="cs-act" onClick={() => void group.send({ type: "assess.spend", heroId: ch.id })}>I used it</button></p>}
          </div>
        )}

        {(tsGoal > 0 || !readOnly) && (
          <div className="cs-block">
            <h3 className="cs-block-title">Target Score</h3>
            {tsGoal > 0 ? (
              <>
                <p role="status" className="cs-ts-line"><strong>{tsHave} of {tsGoal}</strong> <span className="cs-table-note">Difficulty {play.used[TS_DIFFICULTY] ?? 0}{tsHave >= tsGoal ? ". Complete" : ""}</span></p>
                <progress className="cs-progress" max={tsGoal} value={tsHave} aria-label="Progress towards the Target" />
                {!readOnly && (
                  <div className="cs-form">
                    {tsHave < tsGoal && <>
                      <label className="cs-fld"><span>Tool</span><select className="cs-select" value={tsTool} onChange={(e) => setTsTool(e.target.value as typeof tsTool)}><option value="proficient">Proficient (+1d6)</option><option value="expertise">Expertise (+2d6)</option><option value="none">None (-12)</option></select></label>
                      {sheet.casting.length > 0 && <label className="cs-fld"><span>Add</span><select className="cs-select" value={tsCast} onChange={(e) => setTsCast(e.target.value)}><option value="">No modifier</option>{sheet.casting.map((c) => <option key={c.kind} value={c.kind}>{c.kind} {sign(c.modifier)}</option>)}</select></label>}
                      <button type="button" className="cs-act primary" disabled={gmFocus} title={gmFocus ? FOCUS_LOCK : undefined} onClick={workTargetScore}>Work on it</button>
                    </>}
                    <button type="button" className="cs-act quiet" onClick={() => { const g = tsGoal, d = play.used[TS_DIFFICULTY] ?? 0, h = tsHave; void play.set(TS_TARGET, 0); void play.set(TS_DIFFICULTY, 0); void play.set(TS_PROGRESS, 0); feed.post("Target Score cleared", async () => { await play.set(TS_TARGET, g); await play.set(TS_DIFFICULTY, d); await play.set(TS_PROGRESS, h); }); }}>{tsHave >= tsGoal ? "Done" : "Abandon"}</button>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="cs-table-note">Long work you build up over several rolls: a repair, a slice, a ritual. Your GM gives you the Target and the Difficulty.</p>
                <form className="cs-form" onSubmit={(e) => { e.preventDefault(); void startTargetScore(); }}>
                  <label className="cs-fld cs-fld-num"><span>Target</span><input className="cs-input" type="number" inputMode="numeric" min={1} max={999} value={tsTarget} onChange={(e) => setTsTarget(e.target.value)} placeholder="48" /></label>
                  <label className="cs-fld cs-fld-num"><span>Difficulty</span><input className="cs-input" type="number" inputMode="numeric" min={1} max={999} value={tsDiff} onChange={(e) => setTsDiff(e.target.value)} placeholder="12" /></label>
                  <button type="submit" className="cs-act primary" disabled={!tsTarget || !tsDiff}>Start Target Score</button>
                </form>
              </>
            )}
          </div>
        )}
      </section>

      <IncomingCard
        ch={ch}
        conditions={activeConditions}
        features={sheet.abilities.map((a) => a.name)}
        evasion={evasion}
        thresholds={thresholds}
        mods={{ STR: traitMods.STR, FOR: traitMods.FOR }}
        dying={dying}
        sent={attacks[0] ?? null}
        waiting={Math.max(0, attacks.length - 1)}
        patch={patch}
        onApplied={(line, took, severity) => { feed.post(line, () => markSlots({ wp: -took.wp, hp: -took.hp, ar: -took.ar })); endAssessOnDamage(severity); }}
        onClearSent={() => { if (attacks[0]) void group.send({ type: "incoming.clear", id: attacks[0].id }); }}
        readOnly={readOnly}
      />

      {!readOnly && sh && sh.offers.filter((o) => o.to === ch.id).map((o) => (
        <div className="cs-fury cs-offer-card" role="alert" key={o.id}>
          <div>
            <p><strong>{o.fromName} offers {o.source}:</strong> {o.kind === "hp" ? `clear ${o.amount} Hit Point ${o.amount === 1 ? "slot" : "slots"}` : o.kind === "wp" ? `clear ${o.amount} Willpower ${o.amount === 1 ? "slot" : "slots"}` : "clear a condition"}.</p>
            {o.kind === "condition" && (activeConditions.length > 0
              ? <label>Condition to clear <select value={offerPick} onChange={(e) => setOfferPick(e.target.value)}><option value="">Choose one</option>{activeConditions.map((c) => <option key={c} value={c}>{conditions.find((x) => x.id === c)?.name ?? c}</option>)}</select></label>
              : <p>You have no conditions to clear.</p>)}
          </div>
          <button type="button" className="cs-fury-end" disabled={o.kind === "condition" && !offerPick} onClick={() => void acceptOffer(o)}>Accept</button>
          <button type="button" className="cs-fury-end" onClick={() => void group.send({ type: "offer.resolve", id: o.id, accepted: false })}>Decline</button>
        </div>
      ))}

      {rest && sh && (
        <section className="cs-rest-banner" aria-label="Rest" role="status">
          {rest.status === "voting" && (
            <>
              <p><strong>A {rest.kind} rest has been proposed.</strong> {voted} of {group.electorate} players have voted. It starts on a majority or a tie.</p>
              {voter && !(group.me in rest.votes) && (
                <p><button type="button" className="link-action" onClick={() => void group.send({ type: "rest.vote", yes: true })}>Vote yes</button> <button type="button" className="link-action" onClick={() => void group.send({ type: "rest.vote", yes: false })}>Vote no</button></p>
              )}
            </>
          )}
          {rest.status === "started" && <p><strong>A {rest.kind} rest has started.</strong> {rest.done.length > 0 && <>{rest.done.length} of {group.electorate} have taken it. </>}{tookRest ? "You have taken it." : !readOnly && <button type="button" className="link-action" onClick={() => openRest(rest.kind)}>Take the {rest.kind} rest</button>}</p>}
          {rest.status === "interrupted" && <p><strong>The {rest.kind} rest was interrupted.</strong> {rest.gives === "short" ? "It counts as a short rest." : "It gives nothing."} {restOpen && !readOnly && (tookRest ? "You have taken it." : <button type="button" className="link-action" onClick={() => openRest("short")}>Take the short rest</button>)}</p>}
        </section>
      )}

      {offered.length > 0 && !readOnly && offered.map((o) => (
        <div className="cs-fury" role="alert" key={o.name}>
          <div><p><strong>Use {o.name}?</strong> {o.ask} {o.left} left.</p></div>
          <button type="button" className="cs-fury-end" onClick={() => void useInterrupt(o)}>Use {o.name}</button>
          <button type="button" className="cs-fury-end" onClick={() => setOffered((x) => x.filter((y) => y.name !== o.name))}>No</button>
        </div>
      ))}

      {sustain && inFury && !readOnly && (
        <div className="cs-fury" role="alert">
          <div><p><strong>Sustain Fury?</strong> You lost the Focus without attacking. Mark 1 Willpower to stay Furious, or Fury ends.</p></div>
          <button type="button" className="cs-fury-end" onClick={async () => { setSustain(false); await act({ name: "Sustained Fury", cost: 1 }); }}>Mark 1 Willpower</button>
          <button type="button" className="cs-fury-end" onClick={() => { setSustain(false); void endFury("Fury ended: not sustained"); }}>End Fury</button>
        </div>
      )}

      {tableArea && !areaView && !readOnly && (
        <section className="cs-area-result" aria-label="Area power" role="status">
          {!tableArea.difficulties ? (
            <p><strong>{tableArea.power}:</strong> waiting for the GM to set the {tableArea.count} {tableArea.count === 1 ? "adversary" : "adversaries"} within {tableArea.range} range. <button type="button" className="link-action" onClick={() => void group.send({ type: "area.clear" })}>Withdraw</button></p>
          ) : (
            <p><strong>{tableArea.power}:</strong> the GM has set the targets. <button type="button" className="btn" onClick={() => void rollTableArea()} disabled={!tablePower}>Roll {tableArea.power}{tablePower?.cost ? ` · ${tablePower.cost} Willpower` : ""}</button> <button type="button" className="link-action" onClick={() => void group.send({ type: "area.clear" })}>Withdraw</button></p>
          )}
        </section>
      )}

      {areaView && !readOnly && (
        <section className="cs-area-result" aria-label={`${areaView.power.name} result`} role="status">
          <p><strong>{areaView.power.name}: {areaView.total}, hit {areaView.hits.filter(Boolean).length} of {areaView.hits.length}.</strong> {areaView.hits.some(Boolean) ? `Each adversary hit ${areaView.power.rider}.` : "Nothing was hit."}</p>
          <ul>{areaView.hits.map((h, i) => <li key={i}>Adversary {i + 1}: {h ? "hit" : "missed"}</li>)}</ul>
          <p>
            {areaView.hits.some(Boolean) && areaView.power.damage === "sentinel" && <button type="button" className="btn" onClick={rollAreaDamage}>Roll damage</button>}
            {areaView.hits.some(Boolean) && areaView.power.damage === "fury" && <span>Each adversary hit takes {furyDmg} Fury damage.</span>}
            {" "}<button type="button" className="link-action" onClick={closeArea}>Done</button>
          </p>
        </section>
      )}

      {feed.lines.length > 0 && (
        <ul className="cs-feed" aria-label="Recent changes" aria-live="polite">
          {feed.lines.map((l) => (
            <li key={l.id}>
              <span>{l.text}</span>
              {l.undo && !readOnly && <button type="button" className="link-action" onClick={() => feed.undo(l.id)}>Undo</button>}
              <button type="button" className="link-action" onClick={() => feed.dismiss(l.id)} aria-label="Dismiss">Dismiss</button>
            </li>
          ))}
        </ul>
      )}

      {!sheet.complete && !readOnly && (
        <div className="note unfinished" role="note">
          This Hero isn’t finished, so some numbers may be missing. <Link className="standalone" href={`/c/${ch.id}/edit`}>Finish {sheet.name || "your Hero"}</Link>
        </div>
      )}

      {view === "short" || view === "full" ? (
        <RestView
          key={view}
          warning={tookRest && restOpen === view ? "You have already taken this rest. Taking it again clears more slots, so check with your GM first." : null}
          lost={restLost}
          kind={view}
          sheet={sheet}
          ch={ch}
          patch={patch}
          play={play}
          notes={notes}
          onNotes={(text) => { setNotes(text); save({ notes: text }); }}
          onTaken={() => {
            // Read from the render the rest was taken in, before it cleared the state
            if (inFury) feed.post("Fury ended with the rest", () => play.set("state:fury", 1));
            // A rest is far longer than any Countdown, so timed conditions are over
            const over = latest.current.conds.filter((c) => c === "weakened" || conditionCountdown(c));
            if (over.length) {
              dropConditions(over);
              for (const id of over) if (conditionCountdown(id)) void endOwnCountdown(conditionName(id));
              feed.post(`${over.map(conditionName).join(" and ")} ended with the rest`, () => addConditions(over));
            }
            if (restOpen === view) void group.send({ type: "rest.done" });
          }}
          onDone={() => { setRestLost(false); setView("sheet"); setOverview(true); }}
        />
      ) : view === "breakdown" ? (
        <>
          <p className="cs-back"><button type="button" className="link-action" onClick={() => { setView("sheet"); setOverview(true); }}>Back to the hero sheet</button></p>
          <Breakdown sheet={sheet} />
        </>
      ) : (
        <>
          <ConditionNotice ch={ch} />

          <SectionHeader active={section} onNext={() => setSection(nextSection(section))} onOverview={() => setOverview(true)} />
          <SectionOverview onOpen={(k) => { setSection(k); setOverview(false); }} onBreakdown={() => { setOverview(false); setView("breakdown"); }} onRest={(k) => { setOverview(false); openRest(k); }} readOnly={readOnly} />

          <div className="cs-layout">
            <div className="cs-left">
              <ul className="cs-traits" aria-label="Trait scores" data-sec="stats">
                {sheet.traits.map((t) => (
                  <li key={t.trait}>
                    <button type="button" className="cs-trait" onClick={() => askRoll({ kind: "trait", label: TRAIT_NAMES[t.trait], modifier: t.modifier })} aria-label={`Roll ${TRAIT_NAMES[t.trait]}, ${sign(t.modifier)}`}>
                      <span className="cs-trait-name">{t.trait}</span>
                      <span className="cs-trait-value">{sign(t.modifier)}</span>
                    </button>
                  </li>
                ))}
              </ul>

              <div className="cs-left-cols">
                <div className="cs-col" data-sec="stats">
                  <Panel title="Saving rolls" id="cs-saves">
                    <ul className="cs-save-grid">
                      {SAVE_ORDER.map((t) => sheet.saves.find((x) => x.trait === t)).filter((x): x is (typeof sheet.saves)[number] => !!x).map((s) => {
                        const mods = sheet.rollMods.saves[s.trait];
                        return (
                          <li key={s.trait} className="cs-save">
                            <SkillTier step={s.proficient ? 2 : 0} />
                            <b className="cs-skill-trait" aria-hidden="true">{s.trait}</b>
                            <Rollable target value={sign(s.modifier)} label={`Roll ${TRAIT_NAMES[s.trait]} saving roll, ${sign(s.modifier)}`} onRoll={rollRow("saving", TRAIT_NAMES[s.trait], s.modifier, mods)} />
                            <span className="sr-only">{TRAIT_NAMES[s.trait]} saving roll, {s.proficient ? "proficient" : "not proficient"}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <ConditionBlocks all active={active} effects={Object.values(sheet.rollMods.saves).flatMap((m) => m?.effects ?? [])} />
                  </Panel>

                  <Panel title="Bonuses" id="cs-bonuses">
                    <ul className="cs-rows cs-bonus-rows">
                      <li><span>Proficiency bonus</span><Plain value={sign(sheet.proficiencyBonus)} /></li>
                      {dice.map((r) => (
                        <li key={r.key}>
                          <span>{r.name}</span>
                          <Rollable target value={`${r.count}d4`} label={`Roll ${r.name}, ${r.count}d4`} onRoll={() => askRoll({ kind: "die", label: r.name, modifier: 0, dice: { d4: r.count } })} />
                        </li>
                      ))}
                      {fury && <li className={inFury ? "cs-fury-row" : undefined}><span>Fury damage bonus</span><Plain value={sign(Number((fury.note ?? "").match(/\d+/)?.[0] ?? 0))} /></li>}
                      {sheet.casting.map((c) => (
                        <li key={c.kind}>
                          <span>{c.kind} modifier</span>
                          <Rollable action target value={sign(c.modifier)} label={`Roll ${c.kind}, ${sign(c.modifier)}`} onRoll={() => askRoll({ kind: "casting", label: c.kind, modifier: c.modifier })} />
                        </li>
                      ))}
                    </ul>
                    {spendable.map((r) => (
                      <div key={r.key} className="use-row">
                        <p className="use-name">{r.name === "Fury" ? "Fury usages" : r.name}{r.refresh ? <span className="muted"> · back after a {r.refresh === "short" ? "short" : "full"} rest</span> : null}</p>
                        <UseBoxes label={r.name} count={r.count} used={play.used[r.key] ?? 0} onChange={(n) => play.set(r.key, n)} />
                      </div>
                    ))}
                  </Panel>

                  <Panel title="Passive senses" id="cs-passives">
                    <ul className="cs-rows cs-passive-rows">
                      {sheet.passives.map((p) => (
                        <li key={p.name}><b className="cs-skill-trait" aria-hidden="true">{p.trait}</b><span className="cs-value-box"><span className="cs-roll-face cs-static-face">{p.value}</span></span><span className="cs-passive-name">{p.name}<span className="sr-only">, {TRAIT_NAMES[p.trait]}</span></span></li>
                      ))}
                    </ul>
                  </Panel>

                  <Panel title="Proficiencies and languages" id="cs-prof">
                    <dl className="cs-prof">
                      <div><dt>Weapons and armour</dt><dd>{sheet.proficiencies.weapons.join(", ") || "None yet"}</dd></div>
                      <div><dt>Tools and kits</dt><dd>{sheet.proficiencies.tools.join(", ") || "None yet"}</dd></div>
                      <div>
                        <dt>Languages</dt>
                        <dd>
                          {[...sheet.proficiencies.speaks, ...sheet.proficiencies.understands.map((l) => `${l} (understands only)`)].join(", ") || "None yet"}
                          {sheet.proficiencies.other && !sheet.proficiencies.speaks.length ? sheet.proficiencies.other : ""}
                        </dd>
                      </div>
                    </dl>
                  </Panel>
                </div>

                <div className="cs-col" data-sec="skills">
                  <SkillList sheet={sheet} onRoll={askRoll} active={active} />
                </div>
              </div>
            </div>

            <div className="cs-right">
              <div className="cs-status" aria-label="Status" data-sec="slots">
                <section className="cs-tile cs-wp" aria-labelledby="cs-wp-h">
                  <div className="cs-tile-head"><h2 id="cs-wp-h" className="cs-tile-title">Willpower</h2><span className="count" aria-hidden>{ch.wp_max - ch.wp_used} / {ch.wp_max}</span></div>
                  <SlotGrid penalties label="Willpower slots" max={ch.wp_max} used={ch.wp_used} onChange={(n) => { buzz(n > ch.wp_used); patch(ch.id, { wp_used: n }); }} />
                  <WillpowerPenalty used={ch.wp_used} />
                </section>

                <ConditionsTile all={conditions} active={activeConditions} immunities={sheet.immunities} resistances={sheet.resistances} onChange={(ids) => { if (readOnly) return; void changeConditions(ids); }} />

                <div className="cs-stack">
                  <section className="cs-tile cs-evasion" aria-labelledby="cs-eva-h">
                    <h2 id="cs-eva-h" className="cs-tile-title">Evasion</h2>
                    <p className="cs-big">{evasion}</p>
                    {stanceStates.length > 0 && (
                      <div className="cs-states" role="radiogroup" aria-label="Combat stance">
                        {stanceStates.map((x) => {
                          const rows = sheet.effects.filter((r) => r.state === x);
                          const tip = rows.map((r) => `${r.source}: ${r.amount > 0 ? "+" : ""}${r.amount} ${r.target === "attack" ? "attack rolls" : r.target.replace("threshold.", "").replace("evasion", "Evasion")}`).join(", ");
                          return <button key={x} type="button" role="radio" aria-checked={activeStance === x} className="cs-state" aria-pressed={activeStance === x} title={tip} disabled={readOnly} onClick={() => { setStancePrompt(false); void chooseStance(x); }}>{stateLabel(x)}{activeStance && activeStance !== x && !gmFocus ? " (1 Willpower)" : ""}</button>;
                        })}
                      </div>
                    )}
                    {stancePrompt && !activeStance && stanceStates.length > 0 && !readOnly && <p className="cs-tile-note" role="status">You hold the Focus: choose a stance.</p>}
                    {toggleStates.length > 0 && (
                      <div className="cs-states" role="group" aria-label="States that change Evasion and thresholds">
                        {toggleStates.map((x) => {
                          const on = !!play.used[`state:${x}`];
                          const rows = sheet.effects.filter((r) => r.state === x);
                          const tip = rows.map((r) => `${r.source}: ${r.amount > 0 ? "+" : ""}${r.amount} ${r.target.replace("threshold.", "").replace("evasion", "Evasion")}`).join(", ");
                          return <button key={x} type="button" className="cs-state" aria-pressed={on} title={tip} disabled={readOnly} onClick={() => play.set(`state:${x}`, on ? 0 : 1)}>{stateLabel(x)}</button>;
                        })}
                      </div>
                    )}
                  </section>

                  <section className="cs-tile cs-speed" aria-labelledby="cs-speed-h">
                    <h2 id="cs-speed-h" className="cs-tile-title">Speed</h2>
                    <p className="cs-big" title={`${sheet.speed.note}. One grid square is 1.5m.`}>{speed.metres}m</p>
                    <p className="cs-tile-note">{speed.squares} squares{speed.why.length ? ` (${speed.why.join(", ")})` : ""}</p>
                  </section>
                </div>

                <section className="cs-tile cs-armour" aria-labelledby="cs-arm-h">
                  <h2 id="cs-arm-h" className="cs-tile-title">Armour</h2>
                  {sheet.armour && <p className="cs-tile-note">{sheet.armour.name}</p>}
                  {ch.ar_max > 0 ? (
                    <SlotGrid onlyMax label="Armour slots" max={ch.ar_max} used={ch.ar_used} onChange={(n) => { buzz(n > ch.ar_used); patch(ch.id, { ar_used: n }); }} />
                  ) : (
                    <p className="cs-tile-note">No armour slots</p>
                  )}
                  <span className="cs-stepper" role="group" aria-label="Armour slots you have">
                    <button type="button" className="cs-step" aria-label="One fewer armour slot" disabled={ch.ar_max <= 0} onClick={() => patch(ch.id, { ar_max: ch.ar_max - 1, ar_used: Math.min(ch.ar_used, ch.ar_max - 1) })}>−</button>
                    <span aria-hidden>{ch.ar_max}</span>
                    <button type="button" className="cs-step" aria-label="One more armour slot" disabled={ch.ar_max >= MAX_SLOTS} onClick={() => patch(ch.id, { ar_max: ch.ar_max + 1 })}>+</button>
                  </span>
                </section>

                <section className="cs-tile cs-hp" aria-labelledby="cs-hp-h">
                  <div className="cs-tile-head"><h2 id="cs-hp-h" className="cs-tile-title">Hit points</h2><span className="count" aria-hidden>{ch.hp_max - ch.hp_used} / {ch.hp_max}</span></div>
                  <SlotGrid label="Hit point slots" max={ch.hp_max} used={ch.hp_used} onChange={(n) => { buzz(n > ch.hp_used); if (n > ch.hp_used) setFlash((f) => f + 1); patch(ch.id, { hp_used: n }); }} />
                  <div className="cs-damage">
                    {DAMAGE_SEVERITIES.map((d) => (
                      <button key={d.key} type="button" className="cs-hit" aria-label={`${d.label} damage, threshold ${thresholds[d.key]}. Mark ${d.cost} ${dying ? "Willpower" : "hit point"} ${dying ? (d.cost === 1 ? "slot" : "slots") : ""}${dying ? "" : d.cost === 1 ? "" : "s"}.`} onClick={() => takeDamage(d.key)}>
                        <span>{d.label}</span>
                        <b>{thresholds[d.key]}</b>
                      </button>
                    ))}
                  </div>
                  <p className="cs-tile-note">Press a damage level to mark its hit points. Twice your Massive threshold in one hit kills you.</p>
                  <p className="sr-only" role="status">{damageMsg}</p>
                </section>
              </div>

              <ActionTabs
                carousel={small}
                section={section === "abilities" || section === "inventory" || section === "notes" ? section : undefined}
                characterId={ch.id}
                sheet={{ ...sheet, notes }}
                play={play}
                act={act}
                ally={sh ? { roster: group.roster.filter((r) => r.id !== ch.id), send: async (to, kind, amount, source) => {
                  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `o${Date.now()}`;
                  return (await group.send({ type: "offer.send", offer: { id, from: ch.id, fromName: ch.name, to: to.id, toName: to.name, kind, amount, source } })) !== null ? id : null;
                }, withdraw: async (ids) => {
                  let taken = false;
                  for (const id of ids) {
                    const notes = await group.send({ type: "offer.withdraw", id });
                    if (notes === null) return "keep";
                    taken ||= notes.includes("accepted");
                  }
                  return !taken;
                } } : undefined}
                area={{ inFury, gmFocus, shared: !!sh, modifier: areaModifier, cast: castArea }}
                furyHeld={furyHeld}
                furyDmg={furyDmg}
                save={(b) => { if (readOnly) return; if (typeof b.notes === "string") setNotes(b.notes); save(b); }}
                loadout={{ weapons, traits: traitMods, proficiencyBonus: sheet.proficiencyBonus, onChange: (next) => { if (readOnly) return; setWeapons(next); save({ loadout: next }); }, onRoll: askRoll, attackBonus, fury: inFury ? { damage: furyDmg, riders: furyRiders(sheet.abilities.map((a) => a.name), furyDmg), bonuses: sheet.damageBonuses.filter((b) => b.dice && (!b.state || b.state === "fury" || onStates.includes(b.state))).map((b) => ({ source: b.source, dice: b.dice!, scope: b.scope })) } : undefined, ammo: sh?.ammo === false ? undefined : play.used, onReload: (id, name, marked) => { const k = ammoKey(id); void play.set(k, 0); feed.post(`${name}: reloaded (manoeuvre). Needs ammunition or a power cell in your inventory or within Close range`, async () => { await play.set(k, marked); }); } }}
              />
            </div>
          </div>
          <p className="cs-more-links">
            {!readOnly && <button type="button" className="link-action" onClick={() => openRest("short")}>{sh && !group.gm && restOpen !== "short" ? "Propose a short rest" : "Short rest"}</button>}
            {!readOnly && <button type="button" className="link-action" onClick={() => openRest("full")}>{sh && !group.gm && restOpen !== "full" ? "Propose a full rest" : "Full rest"}</button>}
            <button type="button" className="link-action" onClick={() => setView("breakdown")}>Breakdown</button>
          </p>
          <section className="cs-imagery" data-sec="imagery" aria-labelledby="cs-imagery-h">
            <h2 id="cs-imagery-h" className="sr-only">Imagery</h2>
            <p className="muted">No images for this Hero yet.</p>
          </section>
          {saveError && <p className="err-text" role="alert">{saveError}</p>}
        </>
      )}

      <SyncBadge sync={sync} />
      <RollerDrawer penaltyFactor={penaltyFactor(activeConditions)} reroll={resourceful} onSettled={onSettled} characterId={ch.id} wpUsed={ch.wp_used} wpMax={ch.wp_max} request={rollRequest} setWillpower={(n) => patch(ch.id, { wp_used: n })} addDespair={(body) => addDespair(body, pool)} />
      {flash > 0 && <div className="mark-flash" key={flash} aria-hidden="true" />}
    </div>
    </ActionLock.Provider>
  );
}
