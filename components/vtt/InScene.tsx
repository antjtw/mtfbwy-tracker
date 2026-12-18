"use client";

import { useState } from "react";
import { conditionList, StatBlock } from "@/components/vtt/StatBlock";
import type { Adversary, InScene as Placed } from "@/lib/groups/adversaries";
import { encounterBudget, hpText, slotsMarked, typeDef, type BudgetFlags } from "@/lib/vtt/adversaries";

const send = (url: string, method: string, body?: unknown) => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);

const FLAGS: { key: keyof BudgetFlags; label: string }[] = [
  { key: "quicker", label: "A quicker fight (-1)" },
  { key: "extraDamage", label: "Extra damage on every adversary (-2)" },
  { key: "lowerTier", label: "Mostly from a lower tier (+1)" },
  { key: "longer", label: "A longer or more dramatic fight (+2)" },
];

/** What the Games Master has placed in a scene: mini sheets, HP slots, and the Battle Points budget (advice only, never a block) */
export function InScene({ adventureId, scene, heroes, library, initial }: { adventureId: string; scene: { id: string; name: string }; heroes: number; library: Adversary[]; initial: Placed[] }) {
  const [items, setItems] = useState(initial);
  const [pick, setPick] = useState(library[0]?.id ?? "");
  const [qty, setQty] = useState("1");
  const [numbered, setNumbered] = useState(true);
  const [flags, setFlags] = useState<Partial<BudgetFlags>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const base = `/api/adventures/${adventureId}`;
  const adversaries = items.filter((i) => i.kind === "adversary");
  const counts = new Map<string, number>();
  for (const i of adversaries) counts.set(i.sheet.type, (counts.get(i.sheet.type) ?? 0) + 1);
  const budget = encounterBudget(heroes, [...counts].map(([type, count]) => ({ type, count })), flags);

  async function place() {
    const n = Number(qty);
    if (!pick || !Number.isInteger(n) || n < 1 || n > 100) return setStatus("How many: a whole number from 1 to 100.");
    const res = await send(`${base}/scenes/${scene.id}/place`, "POST", { adversaryId: pick, quantity: n, numbered });
    if (!res?.ok) return setStatus("That did not place. Try again.");
    setItems(((await res.json()) as { items: Placed[] }).items);
    setStatus("");
  }

  async function mark(i: Placed, next: number) {
    const clamped = Math.min(i.sheet.hp, Math.max(0, next));
    setItems((all) => all.map((x) => (x.tokenId === i.tokenId ? { ...x, hpMarked: clamped } : x)));
    const res = await send(`${base}/tokens/${i.tokenId}/hp`, "PATCH", { marked: clamped });
    if (!res?.ok) setStatus("That did not save. Try again.");
  }

  async function take(i: Placed) {
    const res = await send(`${base}/tokens/${i.tokenId}`, "DELETE");
    if (res?.ok) setItems((all) => all.filter((x) => x.tokenId !== i.tokenId));
    else setStatus("That did not remove. Try again.");
  }

  return (
    <div className="in-scene">
      <p className="hint">Scene: <strong>{scene.name}</strong>. Anything placed here also appears as a token on the map.</p>

      <h2 className="dash-h">Battle Points</h2>
      <p className={`budget budget-${budget.state}`} role="status">
        <strong>{budget.spent}</strong> of <strong>{budget.budget}</strong> spent for {heroes} Hero{heroes === 1 ? "" : "es"}. {budget.note}
      </p>
      <p className="hint">Budget is 3 per Hero plus 2{budget.adjustments.length ? `. Adjusted for: ${budget.adjustments.map((a) => `${a.label.toLowerCase()} (${a.value > 0 ? "+" : ""}${a.value})`).join(", ")}` : ""}. It is advice only; nothing is blocked.</p>
      <div className="adv-row">
        {FLAGS.map((f) => (
          <label className="toggle-row" key={f.key}><input type="checkbox" checked={flags[f.key] === true} onChange={(e) => setFlags({ ...flags, [f.key]: e.target.checked })} /> <span>{f.label}</span></label>
        ))}
      </div>

      <h2 className="dash-h">Place from your lists</h2>
      {library.length === 0 ? <p className="hint">Build an adversary or environment first, then place it here.</p> : (
        <form className="scene-row-btns" onSubmit={(e) => { e.preventDefault(); void place(); }}>
          <label className="sr-only" htmlFor="place-pick">What to place</label>
          <select id="place-pick" className="dash-input wide" value={pick} onChange={(e) => setPick(e.target.value)}>
            {library.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.kind === "environment" ? "environment" : `${typeDef(a.sheet.type)?.label}, Tier ${a.sheet.tier}`})</option>)}
          </select>
          <label className="dash-label" htmlFor="place-qty">How many</label>
          <input id="place-qty" className="dash-input marker-qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
          <label className="toggle-row"><input type="checkbox" checked={numbered} onChange={(e) => setNumbered(e.target.checked)} /> <span>Number each one</span></label>
          <button type="submit" className="btn quiet">Place</button>
        </form>
      )}
      <p className="hint" role="status">{status}</p>

      <h2 className="dash-h">In this scene</h2>
      {items.length === 0 ? <p className="hint">Nothing placed yet.</p> : (
        <ul className="scene-list">
          {items.map((i) => {
            const label = `${i.name}${i.number ? ` ${i.number}` : ""}`;
            const defeated = i.kind === "adversary" && i.hpMarked >= i.sheet.hp;
            return (
              <li className="scene-row" key={i.tokenId}>
                <div className="scene-row-head">
                  <p className="scene-row-name">
                    <span className={defeated ? "adv-defeated" : undefined}>{label}</span>
                    <span className="adv-meta">
                      {i.kind === "adversary" ? ` ${typeDef(i.sheet.type)?.label} · Difficulty ${i.sheet.difficulty} · ${i.sheet.major}/${i.sheet.severe}/${i.sheet.massive}` : " Environment"}
                      {i.conditions.length ? ` · ${conditionList(i.conditions)}` : ""}
                      {defeated ? " · Defeated" : ""}
                    </span>
                  </p>
                  <div className="scene-row-btns">
                    <button type="button" className="btn quiet" aria-expanded={open === i.tokenId} onClick={() => setOpen(open === i.tokenId ? null : i.tokenId)}>{open === i.tokenId ? "Hide" : "Sheet"}<span className="sr-only"> {label}</span></button>
                    <button type="button" className="btn quiet" onClick={() => void take(i)}>Remove<span className="sr-only"> {label} from the scene</span></button>
                  </div>
                </div>
                {i.kind === "adversary" ? (
                  <div className="adv-hp">
                    <span className="adv-hp-label">HP {hpText(i.hpMarked, i.sheet.hp)}</span>
                    <div className="adv-slots" role="group" aria-label={`HP slots for ${label}`}>
                      {Array.from({ length: i.sheet.hp }, (_, n) => (
                        <button key={n} type="button" className={`adv-slot${n < i.hpMarked ? " marked" : ""}`} aria-pressed={n < i.hpMarked} aria-label={`Slot ${n + 1}`} onClick={() => void mark(i, n < i.hpMarked ? n : n + 1)} />
                      ))}
                    </div>
                    <span className="hint adv-hit">Any hit marks {slotsMarked(1, i.sheet)}; {i.sheet.major}+ marks 2; {i.sheet.severe}+ marks 3; {i.sheet.massive}+ marks 4.</span>
                  </div>
                ) : null}
                {open === i.tokenId ? <StatBlock name={label} kind={i.kind} sheet={i.sheet} marked={i.kind === "adversary" ? i.hpMarked : undefined} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
