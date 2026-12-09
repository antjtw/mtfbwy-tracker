"use client";

import { useState } from "react";
import { BASIC_ACTIONS, KIND_LABEL, KIND_ORDER, type AbilityKind } from "@/lib/hero/abilityKind";
import { MAX_ITEMS } from "@/lib/hero/playData";
import type { Sheet } from "@/lib/hero/sheet";
import type { InventoryItem, Trait, Weapon } from "@/lib/hero/types";
import { Loadout } from "./Loadout";
import type { RollAsk } from "./StatsTab";
import { RichText } from "@/components/RichText";
import { RestButtons } from "./AbilitiesTab";
import type { Play } from "./usePlay";
import { Tabs } from "./parts";

const PER_LABEL = { short: "once per short rest", full: "once per full rest", session: "once per session", encounter: "once per encounter", scene: "once per scene" } as const;

/** Everything the Hero can do, by how it is used: passives, manoeuvres, moves, trigger moves and rituals */
function TakingAction({ sheet, play, loadout }: { sheet: Sheet; play: Play; loadout: LoadoutProps }) {
  const hasCasting = sheet.casting.length > 0;
  const tabs = KIND_ORDER.map((k) => ({ key: k, label: KIND_LABEL[k] }));
  return (
    <>
      <h3 className="cs-sub cs-sub-first">Load out</h3>
      <Loadout bare {...loadout} />
      <h3 className="cs-sub">What you can do</h3>
      <Tabs tabs={tabs} initial="passive" label="How you act" small>
        {(kind: AbilityKind) => {
          const mine = sheet.abilities.filter((a) => a.kind === kind);
          const chips = kind === "move" && hasCasting ? ["Attack", "Cast a power", ...BASIC_ACTIONS.move.slice(1)] : [...BASIC_ACTIONS[kind]];
          return (
            <div className="cs-abilities">
              {chips.length > 0 && (
                <ul className="chips basic-chips" aria-label={`${KIND_LABEL[kind]} everyone has`}>
                  {chips.map((c) => <li key={c} className="chip">{c}</li>)}
                </ul>
              )}
              {mine.length === 0 && chips.length === 0 && <p className="muted">Nothing here yet.</p>}
              <ul className="ability-list">
                {mine.map((a) => {
                  const k = `ability:${a.key}`;
                  return (
                    <li key={a.key} className="ability">
                      <div className="ability-head">
                        <h3>{a.name}</h3>
                        {a.per && (
                          <label className="ability-use">
                            <input type="checkbox" className="use-box" checked={!!play.used[k]} onChange={(e) => play.set(k, e.target.checked ? 1 : 0)} />
                            <span>Used <span className="muted">({PER_LABEL[a.per]})</span></span>
                          </label>
                        )}
                      </div>
                      <p className="ability-source">{a.source}{a.cost ? ` · Willpower ${a.cost}` : ""}</p>
                      <div className="ability-text"><RichText text={a.text} /></div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        }}
      </Tabs>
      {sheet.abilities.some((a) => a.per) && (
        <div className="cs-rests">
          <p className="hint">Clears the once-per abilities that come back after a rest.</p>
          <RestButtons play={play} />
        </div>
      )}
      {play.error && <p className="err-text" role="alert">{play.error}</p>}
    </>
  );
}

/** Credits, and a list of what the Hero carries */
function Inventory({ sheet, save }: { sheet: Sheet; save: (b: Record<string, unknown>) => void }) {
  const [credits, setCredits] = useState(String(sheet.credits));
  const [items, setItems] = useState<InventoryItem[]>(sheet.inventory);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");

  const commit = (next: InventoryItem[]) => {
    setItems(next);
    save({ inventory: next });
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || items.length >= MAX_ITEMS) return;
    commit([...items, { id: `i${Date.now().toString(36)}`, name: n, qty: Math.max(1, Math.floor(Number(qty)) || 1), note: "" }]);
    setName("");
    setQty("1");
  };

  return (
    <div className="cs-inventory">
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
      <h3 className="cs-sub">Inventory</h3>
      {items.length === 0 ? (
        <p className="muted">Nothing carried yet.</p>
      ) : (
        <ul className="cs-items">
          {items.map((it) => (
            <li key={it.id}>
              <span className="cs-item-name">{it.name}</span>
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
    </div>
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

export function ActionTabs({ sheet, play, save, loadout }: { sheet: Sheet; play: Play; save: (b: Record<string, unknown>) => void; loadout: LoadoutProps }) {
  return (
    <Tabs tabs={TOP} initial="action" label="Hero details">
      {(key) =>
        key === "action" ? <TakingAction sheet={sheet} play={play} loadout={loadout} /> : key === "inventory" ? <Inventory sheet={sheet} save={save} /> : <Notes sheet={sheet} save={save} />
      }
    </Tabs>
  );
}
