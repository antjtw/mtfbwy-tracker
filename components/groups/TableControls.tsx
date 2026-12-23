"use client";

import { useState } from "react";
import { DIFFICULTIES } from "@/lib/hero/areaPowers";
import { useSharedState } from "@/components/sheet/useSharedState";

/**
 * The table's shared state as the Games Master sees it: who holds the Focus, the Countdowns, a rest in progress and the ammunition switch.
 * Players see the same numbers on their sheets and can propose a rest; only the Games Master can hand the Focus back to the Heroes, start or
 * interrupt a rest and turn ammunition tracking off.
 */
export function TableControls({ adventureId, heroes }: { adventureId: string; heroes: { id: string; name: string }[] }) {
  const { state, gm, electorate, send } = useSharedState(adventureId);
  const [target, setTarget] = useState("");
  const [attack, setAttack] = useState("");
  const [damage, setDamage] = useState("");
  const [tiers, setTiers] = useState<number[]>([]);
  if (!state || !gm) return null;
  const rest = state.rest;
  const area = state.area;
  const who = (id: string) => heroes.find((h) => h.id === id)?.name ?? "A Hero";
  const tier = (i: number) => tiers[i] ?? 14;
  return (
    <section className="group-block table-controls" aria-labelledby="table-h">
      <h2 id="table-h">At the table</h2>
      <div className="cs-table-focus" role="status" data-holder={state.focus.holder}>
        <span className="cs-focus-pill"><span className="cs-focus-dot" aria-hidden="true" />Focus: {state.focus.holder === "gm" ? "the GM" : "the Heroes"}</span>
        <span className="cs-table-actions">
          <button type="button" className="cs-act" onClick={() => void send({ type: "focus", holder: state.focus.holder === "gm" ? "heroes" : "gm" })}>
            {state.focus.holder === "gm" ? "Hand it to the Heroes" : "Take the Focus"}
          </button>
        </span>
      </div>
      {state.countdowns.length > 0 && (
        <ul className="cs-countdowns" aria-label="Countdowns">
          {state.countdowns.map((c) => (
            <li key={c.id} className="cs-chip"><span className="cs-chip-label">{c.label}</span><strong className="cs-chip-value">{c.value}</strong><button type="button" className="cs-chip-end" onClick={() => void send({ type: "countdown.end", id: c.id })} aria-label={`End ${c.label}`}>End</button></li>
          ))}
        </ul>
      )}
      {state.controls.length > 0 && (
        <ul className="cs-countdowns" aria-label="Systems under a Hero's control">
          {state.controls.map((c) => (
            <li key={c.heroId} className="cs-chip"><span className="cs-chip-label">{c.heroName} controls a system</span><button type="button" className="cs-chip-end" onClick={() => void send({ type: "control.end", heroId: c.heroId })}>End their control · 3 Despair</button></li>
          ))}
        </ul>
      )}
      <p role="status">
        <strong>Rest:</strong>{" "}
        {!rest && "none"}
        {rest?.status === "voting" && `${rest.kind} rest proposed, ${Object.keys(rest.votes).length} of ${electorate} voted`}
        {rest?.status === "started" && `${rest.kind} rest in progress, ${rest.done.length} of ${electorate} done`}
        {rest?.status === "interrupted" && `${rest.kind} rest interrupted`}
      </p>
      <p className="table-actions">
        {!rest && (
          <>
            <button type="button" className="cs-act" onClick={() => void send({ type: "rest.start", kind: "short" })}>Start a short rest</button>
            <button type="button" className="cs-act" onClick={() => void send({ type: "rest.start", kind: "full" })}>Start a full rest</button>
          </>
        )}
        {rest?.status === "started" && <button type="button" className="cs-act" onClick={() => void send({ type: "rest.interrupt" })}>Interrupt the rest</button>}
        {rest && <button type="button" className="cs-act" onClick={() => void send({ type: "rest.clear" })}>{rest.status === "voting" ? "Call off" : "Close the rest"}</button>}
      </p>
      {area && (
        <div className="table-area" role="status">
          <p><strong>{who(area.heroId)}: {area.power}</strong> against {area.count} {area.count === 1 ? "adversary" : "adversaries"} within {area.range} range.</p>
          {!area.difficulties && (
            <form onSubmit={(e) => { e.preventDefault(); void send({ type: "area.targets", difficulties: Array.from({ length: area.count }, (_, i) => tier(i)) }); }}>
              <ul className="cs-area-targets">
                {Array.from({ length: area.count }, (_, i) => (
                  <li key={i}><label className="cs-fld"><span>Adversary {i + 1}</span><select className="cs-select" value={tier(i)} onChange={(e) => setTiers((t) => Array.from({ length: area.count }, (_, j) => (j === i ? Number(e.target.value) : t[j] ?? 14)))}>{DIFFICULTIES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label></li>
                ))}
              </ul>
              <button type="submit" className="cs-act primary">Set the targets</button>
            </form>
          )}
          {area.difficulties && !area.hits && <p>Targets set ({area.difficulties.join(", ")}). Waiting for the roll.</p>}
          {area.hits && (
            <>
              <p>Rolled {area.total} ({area.outcome}). Tick the adversaries who were hit; the Hero sees only who was hit.</p>
              <ul className="cs-area-targets">
                {area.hits.map((h, i) => (
                  <li key={i}><label><input type="checkbox" checked={h} onChange={(e) => void send({ type: "area.override", hits: area.hits!.map((x, j) => (j === i ? e.target.checked : x)) })} /> Adversary {i + 1} (Difficulty {area.difficulties![i]})</label></li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className="cs-act" onClick={() => { setTiers([]); void send({ type: "area.clear" }); }}>Clear</button>
        </div>
      )}
      <form className="cs-form" onSubmit={(e) => { e.preventDefault(); const a = parseInt(attack, 10); const d = damage.trim() === "" ? null : parseInt(damage, 10); const hero = target || heroes[0]?.id; if (!hero || !Number.isInteger(a)) return; void send({ type: "incoming.send", id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `i${Date.now()}`, heroId: hero, attack: a, damage: Number.isInteger(d) ? d : null }).then(() => { setAttack(""); setDamage(""); }); }}>
        <label className="cs-fld cs-fld-grow"><span>Send an attack at</span><select className="cs-select" value={target || heroes[0]?.id || ""} onChange={(e) => setTarget(e.target.value)}>{heroes.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
        <label className="cs-fld cs-fld-num"><span>Attack</span><input className="cs-input" inputMode="numeric" value={attack} onChange={(e) => setAttack(e.target.value.replace(/[^0-9]/g, ""))} /></label>
        <label className="cs-fld cs-fld-num"><span>Damage</span><input className="cs-input" inputMode="numeric" value={damage} onChange={(e) => setDamage(e.target.value.replace(/[^0-9]/g, ""))} /></label>
        <button type="submit" className="cs-act primary" disabled={!attack}>Send attack</button>
      </form>
      {state.incoming.length > 0 && (
        <ul className="cs-countdowns" aria-label="Attacks waiting">
          {state.incoming.map((i) => (
            <li key={i.id} className="cs-chip"><span className="cs-chip-label">Waiting on {who(i.heroId)}: attack {i.attack}{i.damage === null ? "" : `, damage ${i.damage}`}</span><button type="button" className="cs-chip-end" onClick={() => void send({ type: "incoming.clear", id: i.id })}>Withdraw</button></li>
          ))}
        </ul>
      )}
      <label className="switch">
        <input type="checkbox" role="switch" checked={state.ammo} onChange={(e) => void send({ type: "ammo", on: e.target.checked })} />
        <span>Track ammunition</span>
      </label>
    </section>
  );
}
