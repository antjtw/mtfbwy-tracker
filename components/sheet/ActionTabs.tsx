"use client";

import Link from "next/link";
import { useState } from "react";
import { BASIC_ACTIONS, KIND_LABEL, KIND_ORDER, type AbilityKind } from "@/lib/hero/abilityKind";
import { ARMOUR, TOOLS, WEAPONS, tierLabel } from "@/lib/hero/data/itemSource";
import { carrying } from "@/lib/hero/carrying";
import { MAX_ITEMS } from "@/lib/hero/playData";
import type { Sheet } from "@/lib/hero/sheet";
import type { InventoryItem, Trait, Weapon } from "@/lib/hero/types";
import { Loadout } from "./Loadout";
import type { RollAsk } from "./StatsTab";
import { RichText } from "@/components/RichText";
import type { Play } from "./usePlay";
import { Tabs } from "./parts";

const PER_LABEL = { short: "Per short rest", full: "Per full rest", session: "Per session", encounter: "Per encounter", scene: "Per scene" } as const;

/**
 * A feature with limited uses: a small Use button on the left, "n of N used" and when it resets on the right. One press records
 * one use. The button waits while the save is in flight and stops at the limit; a failed save leaves the confirmed count as it was.
 */
function UseRow({ name, max, used, per, onUse, label = "Use", hold }: { name: string; max: number; used: number; per: keyof typeof PER_LABEL; onUse: () => Promise<boolean>; /** The button's words: "Enter Fury" for Fury */ label?: string; /** Keeps the button off while something else is true (already in Fury) */ hold?: boolean }) {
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
      <button type="button" className="ability-use-btn" disabled={pending || spent || hold} onClick={press} aria-label={`${label}: ${name}`}>{label}</button>
      <p className="ability-count" role="status">{Math.min(used, max)} of {max} used · {PER_LABEL[per]}</p>
      {failed && <p className="ability-count err-text" role="alert">Couldn’t save that use. Try again.</p>}
    </div>
  );
}

/** Everything the Hero can do, by how it is used: passives, manoeuvres, moves, trigger moves and rituals */
function TakingAction({ sheet, play, loadout, carousel }: { sheet: Sheet; play: Play; loadout: LoadoutProps; carousel?: boolean }) {
  const hasCasting = sheet.casting.length > 0;
  const tabs = KIND_ORDER.map((k) => ({ key: k, label: KIND_LABEL[k] }));
  return (
    <>
      {!carousel && (
        <>
          <h3 className="cs-sub cs-sub-first">Load out</h3>
          <Loadout bare {...loadout} />
          <h3 className="cs-sub">What you can do</h3>
        </>
      )}
      <Tabs tabs={tabs} initial="passive" label="How you act" small>
        {(kind: AbilityKind) => {
          const mine = sheet.abilities.filter((a) => a.kind === kind);
          const chips = kind === "move" && hasCasting ? ["Attack", "Cast a power", ...BASIC_ACTIONS.move.slice(1)] : [...BASIC_ACTIONS[kind]];
          return (
            <div className="cs-abilities">
              {carousel && kind === "move" && <Loadout bare {...loadout} />}
              {chips.length > 0 && (
                <ul className="chips basic-chips" aria-label={`${KIND_LABEL[kind]} everyone has`}>
                  {chips.map((c) => <li key={c} className="chip">{c}</li>)}
                </ul>
              )}
              {mine.length === 0 && chips.length === 0 && <p className="muted">Nothing here yet.</p>}
              <ul className="ability-list">
                {mine.map((a) => (
                  <li key={a.key} className="ability">
                    <p className="ability-source">{a.source}{a.cost ? ` · Willpower ${a.cost}` : ""}</p>
                    <h3>{a.name}</h3>
                    <div className="ability-text"><RichText text={a.text} /></div>
                    {a.per && (() => {
                      const key = a.resourceKey ?? `ability:${a.key}`;
                      const fury = !!a.resourceKey && sheet.resources.find((r) => r.key === a.resourceKey)?.name === "Fury";
                      const used = play.used[key] ?? 0;
                      // Entering Fury spends a use and puts the Hero in the Fury state, which the sheet shows until they end it
                      const onUse = async () => {
                        const ok = await play.set(key, used + 1);
                        if (ok && fury) await play.set("state:fury", 1);
                        return ok;
                      };
                      return <UseRow name={a.name} max={a.uses ?? 1} used={used} per={a.per!} onUse={onUse} label={fury ? "Enter Fury" : "Use"} hold={fury && !!play.used["state:fury"]} />;
                    })()}
                  </li>
                ))}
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
function Inventory({ characterId, sheet, save, weapons }: { characterId: string; sheet: Sheet; save: (b: Record<string, unknown>) => void; weapons: Weapon[] }) {
  const [credits, setCredits] = useState(String(sheet.credits));
  const [items, setItems] = useState<InventoryItem[]>(sheet.inventory);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [pick, setPick] = useState("");

  const commit = (next: InventoryItem[]) => {
    setItems(next);
    save({ inventory: next });
  };
  const addPicked = () => {
    const [kind, id] = [pick.slice(0, 1), pick.slice(2)];
    const w = kind === "w" ? WEAPONS.find((x) => x.id === id) : undefined;
    const a = kind === "a" ? ARMOUR.find((x) => x.id === id) : undefined;
    const t = kind === "t" ? TOOLS.find((x) => x.id === id) : undefined;
    const entry = w
      ? { name: w.name, note: [`${w.damage} ${w.damageType}`, w.trait, w.distance, ...w.properties].join(", ") }
      : a
        ? { name: a.name, note: `Armour ${a.protection}${a.evasion ? `, Evasion ${a.evasion > 0 ? "+" : "−"}${Math.abs(a.evasion)}` : ""}` }
        : t
          ? { name: t.name, note: "" }
          : null;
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

  return (
    <div className="cs-inventory">
      <div className={`cs-carry${carry.over ? " over" : ""}`} role="status">
        <p className="cs-carry-line"><strong>Carrying {carry.used} of {carry.capacity} slots</strong></p>
        {carry.over > 0 && <p className="hint">{carry.over} over. Carrying beyond your slots costs 1 Willpower for each slot over, paid when you first go over and again each time it grows. Your Games Master rules on it.</p>}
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
      <CareerGearList sheet={sheet} />
      <h3 className="cs-sub">Inventory</h3>
      <p className="cs-add-equipment"><Link className="btn quiet" href={`/c/${characterId}/equipment`}>Add equipment</Link><span className="hint">Choose a weapon and armour for your career and tier</span></p>
      {items.length === 0 ? (
        <p className="muted">Nothing carried yet.</p>
      ) : (
        <ul className="cs-items">
          {items.map((it) => (
            <li key={it.id}>
              <span className="cs-item-name">{it.name}{it.note ? <span className="cs-item-note">{it.note}</span> : null}</span>
              <span className="cs-item-qty">{it.qty > 1 ? `× ${it.qty}` : ""}</span>
              <button type="button" className="link-action" onClick={() => commit(items.filter((x) => x.id !== it.id))}>
                Remove<span className="sr-only"> {it.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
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
    </div>
  );
}

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "");

/** The starter pack, tool and fixed kit a career gives. Read-only: it follows the career. */
function CareerGearList({ sheet }: { sheet: Sheet }) {
  const { pack, tool, toolText, kit } = sheet.gear;
  if (!pack && !tool && !toolText && !kit.length && !sheet.armour) return null;
  return (
    <>
      <h3 className="cs-sub">From your career</h3>
      <ul className="cs-items cs-gear">
        {sheet.armour && <li><span className="cs-item-name">{sheet.armour.name}</span><span className="cs-item-qty">Armour {sheet.armour.protection}{sheet.armour.evasion ? `, Evasion ${sheet.armour.evasion > 0 ? "+" : "−"}${Math.abs(sheet.armour.evasion)}` : ""}</span></li>}
        {tool && <li><span className="cs-item-name">{tool.name}</span></li>}
        {toolText && <li><span className="cs-item-name">{toolText}</span></li>}
        {kit.filter((k) => !sheet.armour || !norm(k).startsWith(norm(sheet.armour.name))).map((k) => <li key={k}><span className="cs-item-name">{k}</span></li>)}
        {pack && <li><span className="cs-item-name">{pack.name}</span><span className="cs-item-qty">{pack.storage.name}, +{pack.storage.capacity} slots</span></li>}
        {pack?.items.map((i) => <li key={i.name} className="cs-gear-sub"><span className="cs-item-name">{i.name}{i.note ? ` (${i.note})` : ""}</span><span className="cs-item-qty">{i.qty > 1 ? `× ${i.qty}` : ""}</span></li>)}
      </ul>
    </>
  );
}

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
}

const TOP_OF = { abilities: "action", inventory: "inventory", notes: "notes" } as const;

/**
 * Everything under the status tiles. On large screens it is three tabs; on small screens the carousel chooses the tab
 * (`section`), the tab bar is hidden and the weapons move under Moves.
 */
export function ActionTabs({ characterId, sheet, play, save, loadout, section, carousel }: { characterId: string; sheet: Sheet; play: Play; save: (b: Record<string, unknown>) => void; loadout: LoadoutProps; section?: "abilities" | "inventory" | "notes"; carousel?: boolean }) {
  return (
    <div className="cs-details" data-sec={section ?? "none"}>
      <Tabs tabs={TOP} initial="action" label="Hero details" value={carousel && section ? TOP_OF[section] : undefined} hideBar={carousel}>
        {(key) =>
          key === "action" ? <TakingAction sheet={sheet} play={play} loadout={loadout} carousel={carousel} /> : key === "inventory" ? <Inventory characterId={characterId} sheet={sheet} save={save} weapons={loadout.weapons} /> : <Notes sheet={sheet} save={save} />
        }
      </Tabs>
    </div>
  );
}
