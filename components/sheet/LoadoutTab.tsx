"use client";

import { IconButton } from "@/components/ui/IconButton";
import { Stepper } from "@/components/ui/Stepper";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { weaponById } from "@/lib/hero/data/itemSource";
import { carriedEntries, entryDescription, entryTags, equipArmour, removeFromSlot, swapWeapon, unequipArmour, type ItemEntry } from "@/lib/hero/inventoryItems";
import type { Sheet } from "@/lib/hero/sheet";
import type { InventoryItem } from "@/lib/hero/types";
import { Loadout } from "./Loadout";
import type { LoadoutProps } from "./ActionTabs";
import type { Carried } from "./useCarried";

type Slot = "primary" | "secondary" | "armour" | "shield";

/** A card for armour or a shield: the same card as a weapon, without the roll buttons */
function WornCard({ label, entry, empty, change, note, slots }: { label: string; entry?: ItemEntry; empty: string; change: () => void; note?: string; /** The Armour card carries how many armour slots the Hero has, with a stepper 12px under the tags */ slots?: ReactNode }) {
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
      {slots}
    </li>
  );
}

/** The bottom sheet that lists what the Hero carries that fits a slot, plus "Nothing equipped". It looks like the item sheet and behaves like it: a modal dialog. */
function ChangeSheet({ title, options, current, onPick, onClose, inventoryHint, onInventory, pending, error, onRemove, removeLabel, noNothing }: { title: string; options: ItemEntry[]; current?: string; onPick: (e: ItemEntry | null) => void; onClose: () => void; inventoryHint: string; onInventory: () => void; pending: boolean; error: string; onRemove?: () => void; removeLabel?: string; noNothing?: boolean }) {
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
        <IconButton icon="cross" label="Close" className="item-close" onClick={onClose} disabled={pending} />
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
          {!noNothing && (
            <li>
              <button type="button" className="inv-row" disabled={pending || !current} onClick={() => onPick(null)}>
                <span className="inv-main"><span className="inv-name">Nothing equipped</span></span>
              </button>
            </li>
          )}
        </ul>
        {onRemove && <button type="button" className="btn ghost-danger cs-change-remove" disabled={pending} onClick={onRemove}>{removeLabel}</button>}
        {error && <p className="err item-note" role="alert">{error}</p>}
      </div>
    </dialog>
  );
}

/**
 * Loadout tab: five cards in this order: Unarmed attack, Primary weapon, Secondary weapon, Armour, Shield. Weapons, armour and the shield
 * each have a Change link that lists only what the Hero carries that fits. A swap is one save, and the old item goes back to the pack.
 */
export function LoadoutTab({ sheet, loadout, carried, tab, armourSlots }: { sheet: Sheet; loadout: LoadoutProps; carried: Carried; tab: (name: "inventory") => void; /** How many armour slots the Hero has. Left out on someone else's sheet. */ armourSlots?: { value: number; max: number; onChange: (n: number) => void } }) {
  const { items, worn, wornShield, sendWorn, setItems } = carried;
  const [slot, setSlot] = useState<Slot | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const proficiencies = sheet.proficiencies.weapons;
  const entries = carriedEntries({ loadout: loadout.weapons, armour: worn, shield: wornShield, inventory: items, weaponProficiencies: proficiencies, weaponLevels: loadout.levels });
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
  // What sits in the open slot, for Remove: a weapon's entry has a slot number, armour and the shield are the worn entries
  const inSlot = (s: Slot) => (s === "primary" ? entries.find((e) => e.origin === "loadout" && e.slot === 1) : s === "secondary" ? entries.find((e) => e.origin === "loadout" && e.slot === 2) : s === "armour" ? armourEntry : shieldEntry);
  // Throws it away: the slot is emptied and nothing goes back to the Inventory. Career armour can't come off, and an empty slot has nothing to remove.
  const remove = async () => {
    const e = slot && inSlot(slot);
    if (!slot || !e || e.fixed || pending) return;
    setPending(true);
    setError("");
    try {
      if (slot === "primary" || slot === "secondary") {
        const gone = removeFromSlot(e, loadout.weapons, loadout.levels);
        loadout.onChange(gone.loadout, gone.weaponLevels);
        return close();
      }
      if (!(await sendWorn(slot === "shield" ? { shieldId: "" } : { armourId: "" }, [...items]))) return setError("That didn’t save. Nothing has changed. Check your connection and try again.");
      close();
    } finally {
      setPending(false);
    }
  };
  const pick = async (e: ItemEntry | null) => {
    if (!slot || pending) return;
    setPending(true);
    setError("");
    try {
      if (slot === "primary" || slot === "secondary") {
        const plan = swapWeapon(slot === "primary" ? 1 : 2, e, loadout.weapons, items, proficiencies, loadout.levels);
        if (!plan.ok) return setError(plan.reason);
        setItems(plan.inventory);
        // One save carries the weapons, their levels and the pack, so they never disagree
        loadout.onChange(plan.loadout, plan.weaponLevels, plan.inventory);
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
        <WornCard label="Armour" entry={armourEntry} empty="No armour" change={() => setSlot("armour")} note={armourEntry?.fixed ? "Comes with your career, so it can’t be taken off." : undefined}
          slots={armourSlots && <Stepper group="Armour slots you have" value={armourSlots.value} max={armourSlots.max} fewer="One fewer armour slot" more="One more armour slot" onChange={armourSlots.onChange} />} />
        <WornCard label="Shield" entry={shieldEntry} empty="No shield" change={() => setSlot("shield")} note={shieldEntry && twoHanded ? "Your shield needs a free hand, and the weapon you carry needs both." : undefined} />
      </Loadout>
      {slot && <ChangeSheet title={titles[slot]} options={options(slot)} current={current(slot)} onPick={pick} onClose={close} inventoryHint={hints[slot]} onInventory={() => { close(); tab("inventory"); }} pending={pending} onRemove={slot && inSlot(slot) && !inSlot(slot)?.fixed ? remove : undefined} removeLabel={`Remove ${inSlot(slot)?.name ?? ""}`} noNothing={(slot === "primary" || slot === "secondary") && !!inSlot(slot) && !inSlot(slot)?.weapon} error={error} />}
    </div>
  );
}

function armourOrShieldOff(e: ItemEntry | undefined, items: readonly InventoryItem[]) {
  if (!e) return { ok: false as const, reason: "Nothing is worn there." };
  return unequipArmour(e, items);
}
