"use client";

import { useState } from "react";
import { conditionList, StatBlock } from "@/components/vtt/StatBlock";
import type { Adversary, InScene as Placed } from "@/lib/groups/adversaries";
import { encounterBudget, hpText, typeDef, type BudgetFlags } from "@/lib/vtt/adversaries";

const send = (url: string, method: string, body?: unknown) => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);

const FLAGS: { key: keyof BudgetFlags; label: string }[] = [
  { key: "quicker", label: "A quicker fight (-1)" },
  { key: "extraDamage", label: "Extra damage on every adversary (-2)" },
  { key: "lowerTier", label: "Mostly from a lower tier (+1)" },
  { key: "longer", label: "A longer or more dramatic fight (+2)" },
];

/** What the Games Master has placed in a scene: a Battle Points summary, then each one with its HP slots, then one way to add more */
export function InScene({ adventureId, scene, heroes, library, initial }: { adventureId: string; scene: { id: string; name: string }; heroes: number; library: Adversary[]; initial: Placed[] }) {
  const [items, setItems] = useState(initial);
  const [pick, setPick] = useState(library[0]?.id ?? "");
  const [qty, setQty] = useState("1");
  const [numbered, setNumbered] = useState(true);
  const [flags, setFlags] = useState<Partial<BudgetFlags>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const base = `/api/adventures/${adventureId}`;
  const counts = new Map<string, number>();
  for (const i of items) if (i.kind === "adversary") counts.set(i.sheet.type, (counts.get(i.sheet.type) ?? 0) + 1);
  const budget = encounterBudget(heroes, [...counts].map(([type, count]) => ({ type, count })), flags);

  async function place() {
    const n = Number(qty);
    if (!pick || !Number.isInteger(n) || n < 1 || n > 100) return setStatus("Enter how many, as a whole number from 1 to 100.");
    const res = await send(`${base}/scenes/${scene.id}/place`, "POST", { adversaryId: pick, quantity: n, numbered });
    if (!res?.ok) return setStatus("That did not add. Try again.");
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
    <div className="opp-page stack">
      <section aria-labelledby="bp-h" className="opp-block">
        <h2 id="bp-h" className="opp-h">Battle Points</h2>
        <p className={`budget budget-${budget.state}`} role="status">
          <strong>{budget.spent} of {budget.budget}</strong> spent for {heroes} Hero{heroes === 1 ? "" : "es"}. {budget.note}
        </p>
        <details className="opp-details">
          <summary>Adjust for this fight</summary>
          <p className="note">The budget is 3 for each Hero, plus 2.{budget.adjustments.length ? ` Now adjusted for: ${budget.adjustments.map((a) => `${a.label.toLowerCase()} (${a.value > 0 ? "+" : ""}${a.value})`).join(", ")}.` : ""} It is advice only; nothing is blocked.</p>
          {FLAGS.map((f) => (
            <label className="check" key={f.key}><input type="checkbox" checked={flags[f.key] === true} onChange={(e) => setFlags({ ...flags, [f.key]: e.target.checked })} /> <span>{f.label}</span></label>
          ))}
        </details>
      </section>

      <section aria-labelledby="in-h" className="opp-block">
        <h2 id="in-h" className="opp-h">In {scene.name}</h2>
        {items.length === 0 ? <p className="note">Nothing placed yet.</p> : (
          <>
            <p className="note">Tick a slot for each HP marked. Any hit marks 1 slot; a hit at the Major threshold marks 2, Severe 3, Massive 4.</p>
            <ul className="opp-list">
              {items.map((i) => {
                const label = `${i.name}${i.number ? ` ${i.number}` : ""}`;
                const defeated = i.kind === "adversary" && i.hpMarked >= i.sheet.hp;
                return (
                  <li key={i.tokenId}>
                    <div className="opp-row">
                      <p className="opp-name"><span className={defeated ? "opp-defeated" : undefined}>{label}</span></p>
                      <p className="opp-links">
                        <button type="button" className="link-action" aria-expanded={open === i.tokenId} onClick={() => setOpen(open === i.tokenId ? null : i.tokenId)}>{open === i.tokenId ? "Hide sheet" : "Sheet"}<span className="sr-only"> for {label}</span></button>
                        <button type="button" className="link-action" onClick={() => void take(i)}>Remove<span className="sr-only"> {label} from the scene</span></button>
                      </p>
                    </div>
                    <p className="opp-facts">
                      {i.kind === "adversary" ? `${typeDef(i.sheet.type)?.label} · Difficulty ${i.sheet.difficulty} · Thresholds ${i.sheet.major}/${i.sheet.severe}/${i.sheet.massive}` : "Environment"}
                      {i.conditions.length ? ` · ${conditionList(i.conditions)}` : ""}
                      {defeated ? " · Defeated" : ""}
                    </p>
                    {i.kind === "adversary" ? (
                      <div className="opp-hp">
                        <span className="opp-hp-label">HP {hpText(i.hpMarked, i.sheet.hp)}</span>
                        <div className="opp-slots" role="group" aria-label={`HP slots for ${label}`}>
                          {Array.from({ length: i.sheet.hp }, (_, n) => (
                            <button key={n} type="button" className={`opp-slot${n < i.hpMarked ? " marked" : ""}`} aria-pressed={n < i.hpMarked} aria-label={`Slot ${n + 1}`} onClick={() => void mark(i, n < i.hpMarked ? n : n + 1)} />
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {open === i.tokenId ? <StatBlock name={label} kind={i.kind} sheet={i.sheet} marked={i.kind === "adversary" ? i.hpMarked : undefined} /> : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <form className="opp-block stack" onSubmit={(e) => { e.preventDefault(); void place(); }} noValidate>
        <h2 className="opp-h">Add to the scene</h2>
        {library.length === 0 ? <p className="note">Build an adversary or environment first, then add it here.</p> : (
          <>
            <div className="field">
              <label htmlFor="place-pick">What to add</label>
              <select id="place-pick" value={pick} onChange={(e) => setPick(e.target.value)}>
                {library.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.kind === "environment" ? "environment" : `${typeDef(a.sheet.type)?.label}, Tier ${a.sheet.tier}`})</option>)}
              </select>
            </div>
            <div className="field num">
              <label htmlFor="place-qty">How many</label>
              <input id="place-qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
            <label className="check"><input type="checkbox" checked={numbered} onChange={(e) => setNumbered(e.target.checked)} /> <span>Number each one, so you can tell them apart</span></label>
            {status ? <p className="err-text" role="status">{status}</p> : null}
            <div className="actions opp-actions"><button type="submit" className="btn">Add to scene</button></div>
          </>
        )}
      </form>
    </div>
  );
}
