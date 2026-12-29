"use client";

import { useEffect, useId, useRef, useState } from "react";
import { weaponById } from "@/lib/hero/data/itemSource";
import { carriedEntries, entryDescription, entryTags, equipArmour, swapWeapon, unequipArmour, type ItemEntry } from "@/lib/hero/inventoryItems";
import type { Sheet } from "@/lib/hero/sheet";
import type { InventoryItem } from "@/lib/hero/types";
import { Loadout } from "./Loadout";
import type { LoadoutProps } from "./ActionTabs";
import type { Carried } from "./useCarried";

type Slot = "primary" | "secondary" | "armour" | "shield";

/** A card for armour or a shield: the same card as a weapon, without the roll buttons */
function WornCard({ label, entry, empty, change, note }: { label: string; entry?: ItemEntry; empty: string; change: () => void; note?: string }) {
  const tags = entry ? entryTags(entry).filter((t) => !["Armour", "Equipped", "Shield"].includes(t)) : [];
  return (
    <li className="cs-lo-card">
      <div className="cs-lo-head">
        <div className="cs-lo-label">
          <p className="cs-lo-slot">{label}</p>
          <button type="button" className="link-action cs-lo-edit" onClick={change}>Change<span className="sr-only"> {label}</span></button>
        </div>
      </div>
      <h4 className={`cs-lo-name${entry ? "" : " muted"}`}>{entry?.name ?? empty}</h4>
      {entry && entryDescription(entry) && <p className="cs-lo-desc">{entryDescription(entry)}</p>}
      {note && <p className="cs-lo-desc" role="note">{note}</p>}
      {tags.length > 0 && (
        <ul className="cs-lo-tags" aria-label={`${entry?.name} details`}>
          {tags.map((t, k) => <li key={`${t}-${k}`} className="cs-lo-tag">{t}</li>)}
        </ul>
      )}
    </li>
  );
}

/** The bottom sheet that lists what the Hero carries that fits a slot, plus "Nothing equipped". It looks like the item sheet and behaves like it: a modal dialog. */
function ChangeSheet({ title, options, current, onPick, onClose, inventoryHint, onInventory, pending, error }: { title: string; options: ItemEntry[]; current?: string; onPick: (e: ItemEntry | null) => void; onClose: () => void; inventoryHint: string; onInventory: () => void; pending: boolean; error: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    document.documentElement.classList.add("item-sheet-open");
    return () => {
      document.documentElement.classList.remove("item-sheet-open");
      if (d.open) d.close();
    };
  }, []);
  return (
    <dialog ref={ref} className="item-sheet" aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); if (!pending) onClose(); }} onClick={(e) => { if (e.target === e.currentTarget && !pending) onClose(); }}>
      <div className="item-sheet-in">
        <button type="button" className="item-close" aria-label="Close" onClick={onClose} disabled={pending}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
        <div className="item-head"><h2 id={titleId} className="item-title">{title}</h2></div>
        {options.length === 0 && (
          <>
            <p className="item-desc">{inventoryHint}</p>
            <p className="item-desc"><button type="button" className="link-action" onClick={onInventory}>Go to Inventory</button></p>
          </>
        )}
        <ul className="inv-list cs-change-list">
          {options.map((o) => (
            <li key={o.key}>
              <button type="button" className="inv-row" disabled={pending} onClick={() => onPick(o)}>
                <span className="inv-main">
                  <span className="inv-name">{o.name}</span>
                  <span className="inv-tags">{entryTags(o).filter((t) => !["Weapon", "Armour", "Not equipped", "Shield"].includes(t)).slice(0, 5).map((t, i) => <span key={`${t}-${i}`} className="inv-tag">{t}</span>)}</span>
                </span>
                {o.qty > 1 && <span className="inv-qty"><span aria-hidden="true">× {o.qty}</span><span className="sr-only">Quantity {o.qty}</span></span>}
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="inv-row" disabled={pending || !current} onClick={() => onPick(null)}>
              <span className="inv-main"><span className="inv-name">Nothing equipped</span></span>
            </button>
          </li>
        </ul>
        {error && <p className="err item-note" role="alert">{error}</p>}
      </div>
    </dialog>
  );
}

/**
 * Loadout tab: five cards in this order: Unarmed attack, Primary weapon, Secondary weapon, Armour, Shield. Weapons, armour and the shield
 * each have a Change link that lists only what the Hero carries that fits. A swap is one save, and the old item goes back to the pack.
 */
export function LoadoutTab({ sheet, loadout, carried, tab }: { sheet: Sheet; loadout: LoadoutProps; carried: Carried; tab: (name: "inventory") => void }) {
  const { items, worn, wornShield, sendWorn, setItems } = carried;
  const [slot, setSlot] = useState<Slot | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const proficiencies = sheet.proficiencies.weapons;
  const entries = carriedEntries({ loadout: loadout.weapons, armour: worn, shield: wornShield, inventory: items, weaponProficiencies: proficiencies });
  const armourEntry = entries.find((e) => e.key === "worn-armour");
  const shieldEntry = entries.find((e) => e.key === "worn-shield");
  const carriedOnly = entries.filter((e) => e.origin === "inventory");
  const twoHanded = [1, 2].some((i) => weaponById(loadout.weapons[i]?.id ?? "")?.burden === "Two-handed");

  const options = (s: Slot) =>
    carriedOnly.filter((e) => (s === "primary" || s === "secondary" ? !!e.weapon : s === "shield" ? !!e.armour?.shield : !!e.armour && !e.armour.shield));
  const titles: Record<Slot, string> = { primary: "Change primary weapon", secondary: "Change secondary weapon", armour: "Change armour", shield: "Change shield" };
  const hints: Record<Slot, string> = {
    primary: "You aren’t carrying a weapon to swap in. Add one in the Inventory tab.",
    secondary: "You aren’t carrying a weapon to swap in. Add one in the Inventory tab.",
    armour: "You aren’t carrying any armour to swap in. Add some in the Inventory tab.",
    shield: "You aren’t carrying a shield to swap in. Add one in the Inventory tab.",
  };
  const current = (s: Slot) => (s === "primary" ? loadout.weapons[1]?.name.trim() : s === "secondary" ? loadout.weapons[2]?.name.trim() : s === "armour" ? (armourEntry && !armourEntry.fixed ? armourEntry.name : "") : shieldEntry?.name);

  const close = () => { setSlot(null); setError(""); };
  const pick = async (e: ItemEntry | null) => {
    if (!slot || pending) return;
    setPending(true);
    setError("");
    try {
      if (slot === "primary" || slot === "secondary") {
        const plan = swapWeapon(slot === "primary" ? 1 : 2, e, loadout.weapons, items, proficiencies);
        if (!plan.ok) return setError(plan.reason);
        loadout.onChange(plan.loadout);
        setItems(plan.inventory);
        // One save carries both, so the weapon and the pack never disagree
        carried.save({ loadout: plan.loadout, inventory: plan.inventory });
        return close();
      }
      const plan = e ? equipArmour(e, worn, items, wornShield) : armourOrShieldOff(slot === "shield" ? shieldEntry : armourEntry, items);
      if (!plan.ok) return setError(plan.reason);
      const { inventory, ...change } = plan;
      if (!(await sendWorn(change, inventory))) return setError("That didn’t save. Nothing has changed. Check your connection and try again.");
      close();
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="cs-loadout-tab">
      <h2 className="sr-only">Loadout</h2>
      <Loadout bare {...loadout} changeSlot={(i) => setSlot(i === 1 ? "primary" : "secondary")}>
        <WornCard label="Armour" entry={armourEntry} empty="No armour" change={() => setSlot("armour")} note={armourEntry?.fixed ? "Comes with your career, so it can’t be taken off." : undefined} />
        <WornCard label="Shield" entry={shieldEntry} empty="No shield" change={() => setSlot("shield")} note={shieldEntry && twoHanded ? "A shield needs a free hand, and the weapon you hold needs two." : shieldEntry ? "A shield needs a free hand." : undefined} />
      </Loadout>
      {slot && <ChangeSheet title={titles[slot]} options={options(slot)} current={current(slot)} onPick={pick} onClose={close} inventoryHint={hints[slot]} onInventory={() => { close(); tab("inventory"); }} pending={pending} error={error} />}
    </div>
  );
}

function armourOrShieldOff(e: ItemEntry | undefined, items: readonly InventoryItem[]) {
  if (!e) return { ok: false as const, reason: "Nothing is worn there." };
  return unequipArmour(e, items);
}
