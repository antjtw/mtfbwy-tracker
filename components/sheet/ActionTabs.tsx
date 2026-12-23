"use client";

import { chargeKey, chargeKind, type ChargeKind } from "@/lib/hero/charges";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BASIC_ACTIONS, KIND_LABEL, KIND_ORDER, type AbilityKind } from "@/lib/hero/abilityKind";
import { ARMOUR, TOOLS, WEAPONS, tierLabel } from "@/lib/hero/data/itemSource";
import { carrying } from "@/lib/hero/carrying";
import { MAX_ITEMS } from "@/lib/hero/playData";
import type { Sheet } from "@/lib/hero/sheet";
import type { InventoryItem, Trait, Weapon } from "@/lib/hero/types";
import { Loadout } from "./Loadout";
import { isTriggerMove, useActionLock } from "./actionLock";
import { ItemSheet, type ItemSheetAction } from "./ItemSheet";
import { armourNote, carriedEntries, entryDescription, entryTags, equipArmour, equipWeapon, removeFromSlot, unequipArmour, unequipWeapon, weaponNote, type ItemEntry } from "@/lib/hero/inventoryItems";
import type { RollAsk } from "./StatsTab";
import { RichText } from "@/components/RichText";
import type { Play } from "./usePlay";
import { Tabs } from "./parts";
import { costOf } from "@/lib/hero/playRules";
import { DIFFICULTIES, powerFor, type AreaPower } from "@/lib/hero/areaPowers";

/** What the sheet does when an ability is used: pay, spend, post a line. Built by the character sheet. */
export type Act = (o: { name: string; cost: number; useKey?: string; used?: number; max?: number; also?: () => Promise<boolean>; undoAlso?: () => unknown; /** Asked before an Undo; false stops it, leaving the cost paid */ canUndo?: () => Promise<boolean | "keep">; extra?: string; /** A Countdown the ability starts, named after it */ countdown?: { label: string; value: number }; /** A skill roll the ability calls for, opened once it is used */ roll?: { skill: string; label: string; note: string[] } }) => Promise<boolean>;

const OVER_KEY = "over:paid";
const PER_LABEL = { short: "Per short rest", full: "Per full rest", session: "Per session", encounter: "Per encounter", scene: "Per scene" } as const;

/**
 * A feature with limited uses: a small Use button on the left, "n of N used" and when it resets on the right. One press records
 * one use. The button waits while the save is in flight and stops at the limit; a failed save leaves the confirmed count as it was.
 */
function UseRow({ name, max, used, per, onUse, label = "Use", cost = 0, reason = null, hold, locked }: { /** Willpower marked on press, shown on the button */ cost?: number; /** Why the button is greyed, in words */ reason?: string | null; name: string; max: number; used: number; per: keyof typeof PER_LABEL; onUse: () => Promise<boolean>; /** The button's words: "Enter Fury" for Fury */ label?: string; /** Keeps the button off while something else is true (already in Fury) */ hold?: boolean; /** Reading someone else's sheet: nothing can be spent */ locked?: boolean }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const spent = used >= max;
  const press = async () => {
    if (pending || spent) return;
    setPending(true);
    setFailed(false);
    const ok = await onUse();
    setFailed(!ok);
    setPending(false);
  };
  return (
    <div className="ability-uses">
      <button type="button" className="ability-use-btn" disabled={pending || spent || hold || locked} onClick={press} aria-label={`${label}: ${name}`}>{label}{cost > 0 ? ` · ${cost} Willpower` : ""}</button>
      <p className="ability-count" role="status">{Math.min(used, max)} of {max} used · {PER_LABEL[per]}</p>
      {reason && <p className="ability-count" role="status">Unavailable: {reason}</p>}
      {failed && <p className="ability-count err-text" role="alert">Couldn’t save that use. Try again.</p>}
    </div>
  );
}

/** What the sheet gives an ability that offers something to an ally: who is at the table and how to send it */
export interface AllyProps {
  roster: { id: string; name: string }[];
  /** Offers the effect to that ally; resolves with the offer's id, or null when the table could not be reached */
  send: (to: { id: string; name: string }, kind: "hp" | "wp" | "condition", amount: number, source: string) => Promise<string | null>;
  /** Takes offers back. True when none had been accepted; false when one had; "keep" when the table could not be reached */
  withdraw: (ids: string[]) => Promise<boolean | "keep">;
}

/** Abilities that offer a clearing effect to an ally: pay, spend a use, and send the choice to their sheet to accept */
const ALLY_OFFERS: Record<string, { cost: number; kinds: ("hp" | "wp" | "condition")[]; /** Offered to every ally at once (Litany) */ everyone?: boolean; /** Held abilities that raise the amount */ boost?: { name: string; amount: number } }> = {
  "litany": { cost: 0, kinds: ["wp"], everyone: true },
  "patch up": { cost: 1, kinds: ["hp", "condition"], boost: { name: "Bacta Veteran", amount: 2 } },
};

/** A prepared resource: Prepare is a downtime move that sets the count, Use spends one, and what is left expires at the next full rest */
function ChargeRow({ name, kind, left, count, cost, act, play, lock = null }: { /** Why using one is off right now */ lock?: string | null; name: string; kind: ChargeKind; left: number; count: number; /** Willpower marked on using one */ cost: number; act: Act; play: Play }) {
  const [pick, setPick] = useState(kind.options?.[0]?.label ?? "");
  const key = chargeKey(name);
  const word = (n: number) => kind.noun[n === 1 ? 0 : 1];
  if (play.readOnly) return left > 0 ? <p className="ability-meta">{left} {word(left)} prepared</p> : null;
  const opt = kind.options?.find((o) => o.label === pick);
  return (
    <div className="cs-charges">
      <p className="ability-meta">{left > 0 ? `${left} ${word(left)} prepared. Unused ones expire at your next full rest.` : `None prepared. A downtime move prepares ${count}.`}</p>
      {kind.options && left > 0 && (
        <label>Effect <select value={pick} onChange={(e) => setPick(e.target.value)}>{kind.options.map((o) => <option key={o.label} value={o.label}>{o.label}</option>)}</select></label>
      )}
      <p>
        <button type="button" className="link-action" onClick={() => void act({ name: `Prepared ${count} ${word(count)} (${name})`, cost: 0, also: () => play.set(key, count), undoAlso: () => play.set(key, left), extra: left > 0 ? `replacing the ${left} left` : "" })}>Prepare {count} {word(count)}</button>
        {left > 0 && <> <button type="button" className="link-action" disabled={!!lock} title={lock ?? undefined} onClick={() => void act({ name: `${kind.use} (${name})`, cost, also: () => play.set(key, left - 1), undoAlso: () => play.set(key, play.get(key) + 1), ...(opt?.countdown ? { countdown: { label: `${name}: ${opt.label}`, value: opt.countdown } } : {}), extra: `${left - 1} ${word(left - 1)} left${opt ? `. ${opt.label}: ${opt.text}` : ""}` })}>{kind.use} one{cost > 0 ? ` · ${cost} Willpower` : ""}</button></>}
      </p>
      {lock && left > 0 && <p className="ability-count" role="status">Unavailable: {lock}</p>}
    </div>
  );
}

function AllyOfferRow({ name, cfg, held, ally, used, max, per, uses, act, useKey, lock = null }: { /** Why this is off right now */ lock?: string | null; name: string; cfg: (typeof ALLY_OFFERS)[string]; held: string[]; ally: AllyProps; used: number; max: number; per: keyof typeof PER_LABEL; uses: Play["used"]; act: Act; useKey: string }) {
  void uses;
  const [to, setTo] = useState("");
  const [kind, setKind] = useState<"hp" | "wp" | "condition">(cfg.kinds[0]);
  const [pending, setPending] = useState(false);
  const target = ally.roster.find((r) => r.id === (to || ally.roster[0]?.id));
  const amount = kind === "hp" && cfg.boost && held.some((h) => h.toLowerCase() === cfg.boost!.name.toLowerCase()) ? cfg.boost.amount : 1;
  const spent = used >= max;
  return (
    <div className="ability-uses cs-offer">
      {ally.roster.length === 0 ? <p className="ability-count">No allies at the table to offer this to.</p> : cfg.everyone ? (
        <>
          <p className="ability-count">When you enter Fury, each ally within Near range who can hear you clears 1 Willpower. The offer goes to every ally at the table; they accept on their own sheet if they were in range.</p>
          <button type="button" className="ability-use-btn" disabled={pending || spent || !!lock} title={lock ?? undefined} onClick={async () => {
            setPending(true);
            const ids: string[] = [];
            await act({ name, cost: cfg.cost, useKey, used, max, also: async () => { const sent = await Promise.all(ally.roster.map((r) => ally.send(r, "wp", 1, name))); ids.push(...sent.filter((x): x is string => !!x)); return ids.length > 0; }, canUndo: () => ally.withdraw(ids), extra: `offered to ${ally.roster.map((r) => r.name).join(", ")}` });
            setPending(false);
          }}>Offer to every ally</button>
          <p className="ability-count" role="status">{Math.min(used, max)} of {max} used · {PER_LABEL[per]}{lock ? `. Unavailable: ${lock}` : ""}</p>
        </>
      ) : (
        <>
          <label>Ally in Close range <select value={target?.id ?? ""} onChange={(e) => setTo(e.target.value)}>{ally.roster.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <fieldset className="cs-inc-moves">
            <legend>Effect</legend>
            {cfg.kinds.map((k) => <label key={k}><input type="radio" name={`offer-${useKey}`} checked={kind === k} onChange={() => setKind(k)} /> {k === "hp" ? `Clear ${amount} Hit Point ${amount === 1 ? "slot" : "slots"}` : "Clear a condition"}</label>)}
          </fieldset>
          <button type="button" className="ability-use-btn" disabled={pending || spent || !target || !!lock} title={lock ?? undefined} onClick={async () => {
            if (!target) return;
            setPending(true);
            let id: string | null = null;
            await act({ name, cost: cfg.cost, useKey, used, max, also: async () => (id = await ally.send(target, kind, kind === "hp" ? amount : 1, name)) !== null, canUndo: () => ally.withdraw(id ? [id] : []), extra: `offered to ${target.name}` });
            setPending(false);
          }}>Offer · {cfg.cost} Willpower</button>
          <p className="ability-count" role="status">{Math.min(used, max)} of {max} used · {PER_LABEL[per]}{lock ? `. Unavailable: ${lock}` : ""}</p>
        </>
      )}
    </div>
  );
}

/** What the sheet gives an area power: whether it can be cast now, its modifier, and how to start the cast */
export interface AreaProps {
  inFury: boolean;
  gmFocus: boolean;
  /** At a table the GM sets the Difficulties */
  shared?: boolean;
  modifier: (p: AreaPower) => number | null;
  cast: (key: string, p: AreaPower, difficulties: number[]) => Promise<void>;
}

/** An area power: say how many adversaries are in range and their Difficulty, and the one roll is compared with each */
function AreaCastRow({ power, area, onCast, lock = null }: { /** Why casting is off right now */ lock?: string | null; power: AreaPower; area: AreaProps; onCast: (difficulties: number[]) => Promise<void> }) {
  const [targets, setTargets] = useState<number[]>([14]);
  const [pending, setPending] = useState(false);
  const mod = area.modifier(power);
  const reason = power.requires === "fury" && !area.inFury ? "Only while Furious" : mod === null ? `You have no ${power.roll.type === "casting" ? power.roll.kind.toLowerCase() : "attack"}` : null;
  return (
    <div className="ability-uses cs-area">
      <p className="ability-count">Adversaries within {power.range} range ({targets.length}). Allies are never targets.</p>
      <ul className="cs-area-targets">
        {targets.map((d, i) => (
          <li key={i}>
            {area.shared ? <span>Adversary {i + 1}</span> : <label>Adversary {i + 1} <select value={d} onChange={(e) => setTargets((t) => t.map((x, j) => (j === i ? Number(e.target.value) : x)))}>{DIFFICULTIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
            {targets.length > 1 && <button type="button" className="link-action" onClick={() => setTargets((t) => t.filter((_, j) => j !== i))}>Remove<span className="sr-only"> adversary {i + 1}</span></button>}
          </li>
        ))}
      </ul>
      <p>
        {targets.length < 8 && <button type="button" className="link-action" onClick={() => setTargets((t) => [...t, t[t.length - 1] ?? 14])}>Add an adversary</button>}
      </p>
      <button type="button" className="ability-use-btn" disabled={!!reason || pending || !!lock} title={lock ?? undefined} onClick={async () => { setPending(true); await onCast(targets); setPending(false); }}>{area.shared ? `Ask the GM: ${power.name}` : `${power.name}${power.cost > 0 ? ` · ${power.cost} Willpower` : ""} · ${power.range} range`}</button>
      {(reason ?? lock) && <p className="ability-count" role="status">Unavailable: {reason ?? lock}</p>}
    </div>
  );
}

/** An ability with a Willpower cost and no limit on uses: one press marks the cost */
function CostRow({ name, cost, onUse, lock = null }: { lock?: string | null; name: string; cost: number; onUse: () => Promise<boolean> }) {
  const [pending, setPending] = useState(false);
  return (
    <div className="ability-uses">
      <button type="button" className="ability-use-btn" disabled={pending || !!lock} title={lock ?? undefined} aria-label={`Use: ${name}`} onClick={async () => { setPending(true); await onUse(); setPending(false); }}>Use · {cost} Willpower</button>
      {lock && <p className="ability-count" role="status">Unavailable: {lock}</p>}
    </div>
  );
}

/** Everything the Hero can do, by how it is used: passives, manoeuvres, moves, trigger moves and rituals */
function TakingAction({ sheet, play, act, area, ally, furyHeld, furyDmg, loadout, carousel }: { sheet: Sheet; play: Play; act: Act; area?: AreaProps; ally?: AllyProps; furyHeld: string | null; furyDmg: number; loadout: LoadoutProps; carousel?: boolean }) {
  const lock = useActionLock();
  const hasCasting = sheet.casting.length > 0;
  const tabs = KIND_ORDER.map((k) => ({ key: k, label: KIND_LABEL[k] }));
  return (
    <>
      <Tabs tabs={tabs} initial="move" label="How you act" small>
        {(kind: AbilityKind) => {
          const mine = sheet.abilities.filter((a) => a.kind === kind);
          const chips = kind === "move" && hasCasting ? ["Attack", "Cast a power", ...BASIC_ACTIONS.move.slice(1)] : [...BASIC_ACTIONS[kind]];
          return (
            <div className="cs-abilities">
              {kind === "move" && <Loadout bare {...loadout} />}
              {chips.length > 0 && (
                <ul className="chips basic-chips" aria-label={`${KIND_LABEL[kind]} everyone has`}>
                  {chips.map((c) => <li key={c} className="chip">{c}</li>)}
                </ul>
              )}
              {mine.length === 0 && chips.length === 0 && <p className="muted">Nothing here yet.</p>}
              <ul className="ability-list">
                {mine.map((a) => {
                  // Only trigger moves stay open while the GM holds the Focus
                  const gate = isTriggerMove(a.text) ? null : lock;
                  return (
                  <li key={a.key} className="ability">
                    <p className="ability-source">{a.source}{a.cost ? ` · Willpower ${a.cost}` : ""}</p>
                    <h3>{a.name}</h3>
                    <div className="ability-text"><RichText text={a.text} /></div>
                    {a.per && ally && ALLY_OFFERS[a.name.trim().toLowerCase()] && !play.readOnly ? (
                      <AllyOfferRow name={a.name} cfg={ALLY_OFFERS[a.name.trim().toLowerCase()]} held={sheet.abilities.map((x) => x.name)} ally={ally} used={play.used[a.resourceKey ?? `ability:${a.key}`] ?? 0} max={a.uses ?? 1} per={a.per} uses={play.used} act={act} useKey={a.resourceKey ?? `ability:${a.key}`} lock={gate} />
                    ) : a.per && (() => {
                      const key = a.resourceKey ?? `ability:${a.key}`;
                      const fury = !!a.resourceKey && sheet.resources.find((r) => r.key === a.resourceKey)?.name === "Fury";
                      const used = play.used[key] ?? 0;
                      const max = a.uses ?? 1;
                      // Adrenaline surge marks 1 more Willpower on entering Fury
                      const surge = fury && sheet.abilities.some((x) => x.name === "Adrenaline surge");
                      const cost = fury ? 1 + (surge ? 1 : 0) : costOf(a.cost);
                      // "for a Countdown (4)" in the wording: using the ability starts that Countdown
                      const ticking = Number(/Countdown \((\d+)\)/.exec(a.text)?.[1] ?? 0);
                      // Entering Fury marks 1 Willpower, spends a use and puts the Hero in the Fury state until they end it
                      const onUse = () => act({
                        name: fury ? "Entered Fury" : a.name, cost, useKey: key, used, max,
                        ...(!fury && a.name.trim().toLowerCase() === "war cry" && !/enter Fury/i.test(a.text) ? { roll: { skill: "Coercion", label: "War cry (Coercion)", note: ["Compare to the Difficulty of each Adversary within Near range", "On a success mark 1 additional Willpower and they are Frightened of you"] } } : {}),
                        ...(!fury && ticking ? { countdown: { label: a.name, value: ticking } } : {}),
                        ...(fury ? { also: () => play.set("state:fury", 1), undoAlso: () => play.set("state:fury", 0), extra: `+${furyDmg} Fury damage${surge ? ", Speed +3m (Adrenaline surge)" : ""}` } : {}),
                      });
                      return <UseRow name={a.name} max={max} used={used} per={a.per!} onUse={onUse} label={fury ? "Enter Fury" : "Use"} cost={cost} hold={fury && (!!play.used["state:fury"] || !!furyHeld)} reason={(fury ? furyHeld : null) ?? gate} locked={play.readOnly || !!gate} />;
                    })()}
                    {chargeKind(a.name) && (() => {
                      const k = chargeKind(a.name)!;
                      const m = { proficiency: sheet.proficiencyBonus, INT: sheet.traits.find((t) => t.trait === "INT")?.modifier ?? 0 };
                      return <ChargeRow name={a.name} kind={k} left={play.used[chargeKey(a.name)] ?? 0} count={k.count(m)} cost={costOf(a.cost)} act={act} play={play} lock={gate} />;
                    })()}
                    {area && powerFor(a.name) && !play.readOnly && <AreaCastRow power={powerFor(a.name)!} area={area} lock={gate} onCast={(d) => area.cast(a.key, powerFor(a.name)!, d)} />}
                    {!a.per && !powerFor(a.name) && a.name.trim().toLowerCase() !== "adrenaline surge" && !chargeKind(a.name) && costOf(a.cost) > 0 && !play.readOnly && <CostRow name={a.name} cost={costOf(a.cost)} lock={gate} onUse={() => act({ name: a.name, cost: costOf(a.cost) })} />}
                  </li>
                  );
                })}
              </ul>
            </div>
          );
        }}
      </Tabs>
      {play.error && <p className="err-text" role="alert">{play.error}</p>}
    </>
  );
}

/** Credits, and a list of what the Hero carries */
/** One row of the inventory: the whole row opens the item. Tags sit under the name; a count sits on the right. */
function ItemRow({ entry, onOpen }: { entry: ItemEntry; onOpen: () => void }) {
  const tags = entryTags(entry).filter((t) => !t.startsWith("Quantity"));
  return (
    <li>
      <button type="button" className="inv-row" onClick={onOpen} aria-haspopup="dialog">
        <span className="inv-main">
          <span className="inv-name">{entry.name}</span>
          {tags.length > 0 && <span className="inv-tags">{tags.map((t, i) => <span key={`${t}-${i}`} className={`inv-tag${t === "Equipped" ? " equipped" : ""}`}>{t}</span>)}</span>}
        </span>
        {entry.qty > 1 && <span className="inv-qty"><span aria-hidden="true">× {entry.qty}</span><span className="sr-only">Quantity {entry.qty}</span></span>}
      </button>
    </li>
  );
}

type Worn = { id: string; fixed: boolean } | null;

function Inventory({ characterId, sheet, save, loadout, play, act }: { characterId: string; sheet: Sheet; save: (b: Record<string, unknown>) => void; loadout: LoadoutProps; play: Play; act: Act }) {
  const router = useRouter();
  const weapons = loadout.weapons;
  const [credits, setCredits] = useState(String(sheet.credits));
  const [items, setItems] = useState<InventoryItem[]>(sheet.inventory);
  const [worn, setWorn] = useState<Worn>(sheet.armour ? { id: sheet.armour.id, fixed: sheet.armour.fixed } : null);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [pick, setPick] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);

  const commit = (next: InventoryItem[]) => {
    setItems(next);
    save({ inventory: next });
  };
  const addPicked = () => {
    const [kind, id] = [pick.slice(0, 1), pick.slice(2)];
    const w = kind === "w" ? WEAPONS.find((x) => x.id === id) : undefined;
    const a = kind === "a" ? ARMOUR.find((x) => x.id === id) : undefined;
    const t = kind === "t" ? TOOLS.find((x) => x.id === id) : undefined;
    const entry = w ? { name: w.name, note: weaponNote(w), itemId: w.id } : a ? { name: a.name, note: armourNote(a), itemId: a.id } : t ? { name: t.name, note: "", itemId: t.id } : null;
    if (!entry || items.length >= MAX_ITEMS) return;
    commit([...items, { id: `i${Date.now().toString(36)}`, qty: 1, ...entry }]);
    setPick("");
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || items.length >= MAX_ITEMS) return;
    commit([...items, { id: `i${Date.now().toString(36)}`, name: n, qty: Math.max(1, Math.floor(Number(qty)) || 1), note: "" }]);
    setName("");
    setQty("1");
  };

  const carry = carrying(sheet.speciesId, sheet.careerId, sheet.gear, items, weapons);
  // Over capacity: Willpower is owed when you first go over and each time it rises. What has been paid or waved through is kept, and falls with the load
  const paid = play.used[OVER_KEY] ?? 0;
  const owed = paid;
  useEffect(() => {
    if (!play.readOnly && paid > carry.over) void play.set(OVER_KEY, carry.over);
  }, [carry.over, paid]); // eslint-disable-line react-hooks/exhaustive-deps
  const proficiencies = sheet.proficiencies.weapons;
  const entries = carriedEntries({ loadout: weapons, armour: worn, inventory: items, weaponProficiencies: proficiencies });
  const { pack, tool, toolText, kit } = sheet.gear;
  const career: ItemEntry[] = [
    ...(tool ? [{ key: "c-tool", origin: "career" as const, name: tool.name, qty: 1, note: "", category: "Tool" as const, tool, description: tool.description }] : toolText ? [{ key: "c-tooltext", origin: "career" as const, name: toolText, qty: 1, note: "", category: "Tool" as const }] : []),
    ...kit.filter((k) => !ARMOUR.some((a) => norm(k).startsWith(norm(a.name)))).map((k) => ({ key: `c-kit-${k}`, origin: "career" as const, name: k, qty: 1, note: "", category: "Item" as const })),
    // A starter pack isn't an item: it's what you start with. Its storage is, and its contents are listed as the items they are.
    ...(pack ? [{ key: "c-storage", origin: "career" as const, name: pack.storage.name, qty: 1, note: "", category: "Item" as const, extra: [`+${pack.storage.capacity} inventory slots`], description: `Storage from your ${pack.name}. It adds ${pack.storage.capacity} inventory slots.` }] : []),
    ...(pack?.items ?? []).map((i) => ({ key: `c-pack-${i.name}`, origin: "career" as const, name: i.name, qty: i.qty, note: i.note ?? "", category: "Item" as const })),
  ];
  // One list: what's in hand and worn first, then everything else carried, whether the career gave it or the player added it
  const inHand = entries.filter((e) => e.origin !== "inventory");
  const everything = [...inHand, ...career, ...entries.filter((e) => e.origin === "inventory")];
  const open = everything.find((e) => e.key === openKey) ?? null;

  const closeAndLand = () => {
    setOpenKey(null);
    // The row the sheet came from may be gone, so focus lands on the heading rather than on nothing
    setTimeout(() => document.getElementById("cs-inv-h")?.focus(), 0);
  };

  const sendArmour = async (armourId: string, nextItems: InventoryItem[]) => {
    const res = await fetch(`/api/heroes/${characterId}/sheet`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ armourId, inventory: nextItems }) });
    if (!res.ok) return false;
    setItems(nextItems);
    setWorn(armourId ? { id: armourId, fixed: false } : null);
    router.refresh();
    return true;
  };

  const actionsFor = (e: ItemEntry): { main?: ItemSheetAction; remove?: ItemSheetAction; removeConfirm?: string } => {
    const fail = { error: "That didn’t save. Nothing has changed. Check your connection and try again." };
    if (e.origin === "inventory" && e.weapon) {
      const plan = equipWeapon(e, weapons, items, proficiencies);
      return {
        main: { label: "Equip", blocked: plan.ok ? undefined : plan.reason, run: () => {
          if (!plan.ok) return;
          loadout.onChange(plan.loadout);
          commit(plan.inventory);
          setOpenKey(`slot-${[1, 2].find((i) => !weapons[i]?.name.trim())}`);
          return { done: `${e.name} equipped` };
        } },
        ...removeEntry(e),
      };
    }
    if (e.origin === "inventory" && e.armour) {
      const plan = equipArmour(e, worn, items);
      return {
        main: { label: "Equip", blocked: plan.ok ? undefined : plan.reason, run: async () => {
          if (!plan.ok) return;
          if (!(await sendArmour(plan.armourId, plan.inventory))) return fail;
          setOpenKey("worn-armour");
          return { done: `${e.name} equipped` };
        } },
        ...removeEntry(e),
      };
    }
    if (e.origin === "loadout") {
      const plan = unequipWeapon(e, weapons, items);
      return {
        ...(e.weapon ? { main: { label: "Un-equip", run: () => {
          if (!plan.ok) return { error: plan.reason };
          loadout.onChange(plan.loadout);
          commit(plan.inventory);
          const back = plan.inventory.find((x) => x.itemId === e.weapon!.id);
          if (back) setOpenKey(back.id);
          return { done: `${e.name} un-equipped` };
        } } } : {}),
        remove: { label: "Remove", run: () => {
          loadout.onChange(removeFromSlot(e, weapons));
          return { done: `${e.name} removed` };
        } },
      };
    }
    if (e.origin === "worn" && !e.fixed) {
      const plan = unequipArmour(e, items);
      return {
        main: { label: "Un-equip", run: async () => {
          if (!plan.ok) return { error: plan.reason };
          if (!(await sendArmour(plan.armourId, plan.inventory))) return fail;
          const back = plan.inventory[plan.inventory.length - 1];
          setOpenKey(back.id);
          return { done: `${e.name} taken off` };
        } },
        remove: { label: "Remove", run: async () => {
          if (!(await sendArmour("", items))) return fail;
          return { done: `${e.name} removed` };
        } },
      };
    }
    if (e.origin === "inventory") return removeEntry(e);
    return {};
  };
  const removeEntry = (e: ItemEntry): { remove: ItemSheetAction; removeConfirm?: string } => ({
    remove: { label: e.qty > 1 ? "Remove all" : "Remove", run: () => {
      commit(items.filter((x) => x.id !== e.invId));
      return { done: `${e.name} removed` };
    } },
    // How many to remove from a stack isn't decided yet, so a stack goes whole, and only after asking
    ...(e.qty > 1 ? { removeConfirm: `Remove all ${e.qty} from your inventory? This takes the whole stack.` } : {}),
  });

  const acts = open ? actionsFor(open) : null;

  return (
    <div className="cs-inventory">
      <div className={`cs-carry${carry.over ? " over" : ""}`} role="status">
        <p className="cs-carry-line"><strong>Carrying {carry.used} of {carry.capacity} slots</strong></p>
        {carry.over > 0 && <p className="hint">{carry.over} over. Carrying beyond your slots costs 1 Willpower for each slot over, paid when you first go over and again each time it grows. Your Games Master rules on it.</p>}
        {!play.readOnly && carry.over > owed && (
          <p className="cs-over-ask" role="alert">
            You are {carry.over} over capacity{paid > 0 ? `, and have paid for ${paid}` : ""}. Mark {carry.over - paid} Willpower?{" "}
            <button type="button" className="link-action" onClick={() => void act({ name: "Over capacity", cost: carry.over - paid, also: () => play.set(OVER_KEY, carry.over), undoAlso: () => play.set(OVER_KEY, Math.max(0, play.get(OVER_KEY) - (carry.over - paid))), extra: `carrying ${carry.over} slots over` })}>Mark {carry.over - paid} Willpower</button>{" "}
            <button type="button" className="link-action" onClick={() => void play.set(OVER_KEY, carry.over)}>Not now</button>
          </p>
        )}
        <details className="cs-carry-detail">
          <summary>What counts</summary>
          <p className="hint">Capacity: {carry.capacityRows.map((r) => `${r.label} ${r.slots}`).join(", ")}. A stack of the same item is one slot. Power cells and ammunition take none. Armour takes none. Worn clothing and robes aren’t counted.</p>
          <ul className="cs-items cs-carry-rows">
            {carry.rows.map((r, n) => <li key={n}><span className="cs-item-name">{r.label}{r.note ? <span className="cs-item-note">{r.note}</span> : null}</span><span className="cs-item-qty">{r.slots}</span></li>)}
          </ul>
        </details>
      </div>
      <div className="field">
        <label htmlFor="cs-credits">Credits</label>
        <input
          id="cs-credits"
          inputMode="numeric"
          value={credits}
          onChange={(e) => setCredits(e.target.value.replace(/[^\d]/g, ""))}
          onBlur={() => {
            const n = Math.max(0, Number(credits) || 0);
            setCredits(String(n));
            save({ credits: n });
          }}
        />
      </div>
      <h3 className="cs-sub" id="cs-inv-h" tabIndex={-1}>Inventory</h3>
      <p className="cs-add-equipment"><Link className="btn quiet" href={`/c/${characterId}/equipment`}>Add equipment</Link><span className="hint">Choose a weapon and armour for your career and tier</span></p>
      {everything.length === 0 ? <p className="muted">Nothing carried yet.</p> : <ul className="inv-list">{everything.map((e) => <ItemRow key={e.key} entry={e} onOpen={() => setOpenKey(e.key)} />)}</ul>}
      <form onSubmit={add} className="cs-add-item">
        <div className="field">
          <label htmlFor="cs-item-name">Add an item</label>
          <input id="cs-item-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <div className="field cs-qty">
          <label htmlFor="cs-item-qty">Quantity</label>
          <input id="cs-item-qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ""))} />
        </div>
        <button type="submit" className="btn quiet" disabled={!name.trim()}>Add</button>
      </form>
      <div className="cs-add-item">
        <div className="field">
          <label htmlFor="cs-item-list">Add from the item list</label>
          <select id="cs-item-list" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose a weapon, armour or tool</option>
            <optgroup label="Weapons">{WEAPONS.map((w) => <option key={w.id} value={`w:${w.id}`}>{w.name} ({tierLabel(w.tier)})</option>)}</optgroup>
            <optgroup label="Armour">{ARMOUR.map((a) => <option key={a.id} value={`a:${a.id}`}>{a.name} ({tierLabel(a.tier)})</option>)}</optgroup>
            <optgroup label="Tools">{TOOLS.map((t) => <option key={t.id} value={`t:${t.id}`}>{t.name}</option>)}</optgroup>
          </select>
        </div>
        <button type="button" className="btn quiet" disabled={!pick || items.length >= MAX_ITEMS} onClick={addPicked}>Add</button>
      </div>
      {open && acts && <ItemSheet key="item-sheet" title={open.name} tags={entryTags(open)} description={entryDescription(open)} main={acts.main} remove={acts.remove} removeConfirm={acts.removeConfirm} onClose={() => setOpenKey(null)} onRemoved={closeAndLand} />}
    </div>
  );
}

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "");

function Notes({ sheet, save }: { sheet: Sheet; save: (b: Record<string, unknown>) => void }) {
  const [text, setText] = useState(sheet.notes);
  return (
    <div className="field">
      <label htmlFor="cs-notes">Background and notes</label>
      <p className="hint">Backstory, contacts, anything to remember. Saved when you click away.</p>
      <textarea id="cs-notes" rows={12} value={text} maxLength={10000} onChange={(e) => setText(e.target.value)} onBlur={() => save({ notes: text })} />
    </div>
  );
}

const TOP = [
  { key: "action", label: "Taking action" },
  { key: "inventory", label: "Inventory" },
  { key: "notes", label: "Background" },
] as const;

export interface LoadoutProps {
  weapons: Weapon[];
  traits: Record<Trait, number>;
  proficiencyBonus: number;
  onChange: (next: Weapon[]) => void;
  onRoll: (ask: RollAsk) => void;
  ammo?: Record<string, number>;
  attackBonus?: number;
  fury?: { damage: number; riders: string[]; bonuses?: { source: string; dice: string; scope?: string }[] };
  onReload?: (weaponId: string, name: string, marked: number) => void;
}

const TOP_OF = { abilities: "action", inventory: "inventory", notes: "notes" } as const;

/**
 * Everything under the status tiles. On large screens it is three tabs; on small screens the carousel chooses the tab
 * (`section`), the tab bar is hidden and the weapons move under Moves.
 */
export function ActionTabs({ characterId, sheet, play, act, area, ally, furyHeld, furyDmg, save, loadout, section, carousel }: { characterId: string; sheet: Sheet; play: Play; act: Act; area?: AreaProps; ally?: AllyProps; furyHeld: string | null; furyDmg: number; save: (b: Record<string, unknown>) => void; loadout: LoadoutProps; section?: "abilities" | "inventory" | "notes"; carousel?: boolean }) {
  return (
    <div className="cs-details" data-sec={section ?? "none"}>
      <Tabs tabs={TOP} initial="action" label="Hero details" value={carousel && section ? TOP_OF[section] : undefined} hideBar={carousel}>
        {(key) =>
          key === "action" ? <TakingAction sheet={sheet} play={play} act={act} area={area} ally={ally} furyHeld={furyHeld} furyDmg={furyDmg} loadout={loadout} carousel={carousel} /> : key === "inventory" ? <Inventory characterId={characterId} sheet={sheet} save={save} loadout={loadout} play={play} act={act} /> : <Notes sheet={sheet} save={save} />
        }
      </Tabs>
    </div>
  );
}
