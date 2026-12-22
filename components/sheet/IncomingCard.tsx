"use client";

import { useEffect, useState } from "react";
import { attackResult, damageMoves, damageResult, evasionMoves, severityOf, markLine, severityWord, type EvasionMove, type Thresholds } from "@/lib/hero/incoming";
import { payWillpower } from "@/lib/hero/playRules";
import type { Character } from "@/lib/types";

/**
 * An adversary's attack coming at this Hero: the Incoming attack card (attack against Evasion, with Evade, Block and Improved evade) and,
 * if it hits, the Incoming damage card (threshold, resistance, reductions, armour, and the Hit Point slots to mark). Nothing changes until
 * the player presses Apply, and Apply posts one line to the feed that can be undone. The GM can send the numbers from the table; players can
 * also type what the GM tells them.
 */
export function IncomingCard({ ch, conditions = [], features, evasion, thresholds, mods, dying, sent, waiting = 0, patch, onApplied, onClearSent, readOnly }: {
  ch: Character;
  /** Condition ids on the Hero, which change how attacks against them are made */
  conditions?: string[];
  /** Names of the features the Hero has, which decide the damage trigger moves offered */
  features: string[];
  evasion: number;
  thresholds: Thresholds;
  mods: { STR: number; FOR: number };
  dying: boolean;
  /** Numbers the GM sent to this Hero, which fill the card */
  sent: { id: string; attack: number; damage: number | null } | null;
  /** Attacks from the GM queued behind this one */
  waiting?: number;
  patch: (id: string, change: Partial<Character>) => void;
  /** `marked` is how many slots each track took, so an Undo can give exactly those back */
  onApplied: (line: string, marked: { wp: number; hp: number; ar: number }, severity?: string) => void;
  onClearSent: () => void;
  readOnly: boolean;
}) {
  const [attack, setAttack] = useState("");
  const [damage, setDamage] = useState("");
  const [picked, setPicked] = useState<EvasionMove[]>([]);
  const [resist, setResist] = useState(false);
  const [reduction, setReduction] = useState("0");
  const [armour, setArmour] = useState(0);
  const [dmgPicked, setDmgPicked] = useState<string[]>([]);
  const [rolls, setRolls] = useState<Record<string, string>>({});
  const sentId = sent?.id;
  useEffect(() => {
    if (!sent) return;
    setAttack(String(sent.attack));
    setDamage(sent.damage === null ? "" : String(sent.damage));
  }, [sentId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (readOnly) return null;
  const moves = evasionMoves(mods);
  const chosen = moves.filter((m) => picked.includes(m.id));
  const atk = attack.trim() === "" ? null : Number(attack);
  const res = atk === null || !Number.isFinite(atk) ? null : attackResult(atk, evasion, chosen);
  const dmg = damage.trim() === "" ? null : Number(damage);
  const armourLeft = Math.max(0, ch.ar_max - ch.ar_used);
  const armourSpent = Math.min(armour, armourLeft);
  const dMoves = damageMoves((n) => features.some((f) => f.toLowerCase() === n.toLowerCase()));
  const startSev = dmg !== null && Number.isFinite(dmg) ? severityOf(resist ? Math.floor(dmg / 2) : dmg, thresholds).severity : "none";
  const usable = (m: (typeof dMoves)[number]) => !m.severeOnly || startSev === "severe" || startSev === "massive" || startSev === "death";
  const dChosen = dMoves.filter((m) => dmgPicked.includes(m.id) && usable(m));
  const rolled = dChosen.filter((m) => m.roll).reduce((n, m) => n + (Number(rolls[m.id]) || 0), 0);
  const tiers = dChosen.filter((m) => !m.roll).length;
  const out = res?.hits && dmg !== null && Number.isFinite(dmg) ? damageResult({ damage: dmg, resist, reduction: (Number(reduction) || 0) + rolled, armour: armourSpent, tiersDown: tiers }, thresholds) : null;

  const reset = () => { setAttack(""); setDamage(""); setPicked([]); setResist(false); setReduction("0"); setArmour(0); setDmgPicked([]); setRolls({}); };
  const apply = () => {
    if (!res) return;
    const pay = payWillpower(ch.wp_used, ch.wp_max, res.willpower + (res.hits && out ? dChosen.reduce((n, m) => n + m.cost, 0) : 0), dying);
    // A Dying Hero marks Willpower, not Hit Points; armour still works
    const track = dying ? { used: pay.used, max: ch.wp_max } : { used: ch.hp_used, max: ch.hp_max };
    const taken = out ? Math.max(0, Math.min(out.slots, track.max - track.used)) : 0;
    const marked = { wp: pay.paid + (dying ? taken : 0), hp: dying ? 0 : taken, ar: out ? armourSpent : 0 };
    patch(ch.id, { wp_used: ch.wp_used + marked.wp, hp_used: ch.hp_used + marked.hp, ar_used: ch.ar_used + marked.ar });
    const bits = [
      chosen.length || (out && dChosen.length) ? `${[...chosen, ...(out ? dChosen : [])].map((m) => m.label).join(" and ")} (marked ${pay.paid} Willpower)` : "",
      res.hits ? (out ? markLine(out.slots, out.severity, dying).replace(/^Mark/, "marked") + (taken < out.slots ? ", the last slot reached" : "") : "hit") : "the attack missed",
      marked.ar ? `${marked.ar} Armour ${marked.ar === 1 ? "slot" : "slots"} spent` : "",
    ].filter(Boolean);
    onApplied(`Incoming ${atk} against Evasion ${res.evasion}: ${bits.join("; ")}`, marked, out?.severity);
    if (sent) onClearSent();
    reset();
  };

  return (
    <details className="cs-incoming" open={!!sent || undefined}>
      <summary>Incoming attack{sent ? ` (sent by the GM${waiting ? `, ${waiting} more waiting` : ""})` : ""}</summary>
      <div className="cs-incoming-body">
        {conditions.includes("prone") && <p className="roller-hint">You are Prone: melee attacks against you have Advantage and ranged attacks have Disadvantage.</p>}
        {conditions.includes("hidden") && <p className="roller-hint">You are Hidden: you cannot be directly targeted until revealed.</p>}
        <label className="cs-inc-field">Attack total <input inputMode="numeric" value={attack} onChange={(e) => setAttack(e.target.value.replace(/[^0-9]/g, ""))} /></label>
        {res && (
          <>
            <p role="status"><strong>Attack {atk} against your Evasion {res.evasion}</strong>{chosen.length ? ` (base ${evasion})` : ""}: {res.hits ? `it hits${res.margin > 0 ? ` by ${res.margin}` : ""}` : "it misses"}.</p>
            <fieldset className="cs-inc-moves">
              <legend>Trigger moves</legend>
              {moves.map((m) => (
                <label key={m.id}><input type="checkbox" checked={picked.includes(m.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, m.id] : p.filter((x) => x !== m.id)))} /> {m.label}: {m.text}, {m.cost} Willpower{dying ? " (doubled, you are Dying)" : ""}</label>
              ))}
            </fieldset>
            {res.hits && (
              <>
                <label className="cs-inc-field">Damage <input inputMode="numeric" value={damage} onChange={(e) => setDamage(e.target.value.replace(/[^0-9]/g, ""))} /></label>
                <label><input type="checkbox" checked={resist} onChange={(e) => setResist(e.target.checked)} /> I resist this damage (halved first)</label>
                <label className="cs-inc-field">Reduction from features (Stand firm and so on) <input inputMode="numeric" value={reduction} onChange={(e) => setReduction(e.target.value.replace(/[^0-9]/g, ""))} /></label>
                {dMoves.length > 0 && (
                  <fieldset className="cs-inc-moves">
                    <legend>Trigger moves on the damage</legend>
                    {dMoves.map((m) => (
                      <label key={m.id}><input type="checkbox" disabled={!usable(m)} checked={dmgPicked.includes(m.id) && usable(m)} onChange={(e) => setDmgPicked((p) => (e.target.checked ? [...p, m.id] : p.filter((x) => x !== m.id)))} /> {m.label}: {m.text}{m.cost ? `, ${m.cost} Willpower${dying ? " (doubled, you are Dying)" : ""}` : ""}
                        {m.roll && dmgPicked.includes(m.id) && <> <input aria-label={`${m.label} die roll`} className="cs-inc-roll" inputMode="numeric" placeholder="die roll" value={rolls[m.id] ?? ""} onChange={(e) => setRolls((r) => ({ ...r, [m.id]: e.target.value.replace(/[^0-9]/g, "") }))} /></>}
                      </label>
                    ))}
                  </fieldset>
                )}
                <p className="cs-inc-armour">Armour slots to spend (each takes 1 off, applied last): <button type="button" className="cs-step" aria-label="One fewer armour slot spent" disabled={armourSpent <= 0} onClick={() => setArmour(armourSpent - 1)}>−</button> <strong>{armourSpent}</strong> <button type="button" className="cs-step" aria-label="One more armour slot spent" disabled={armourSpent >= armourLeft} onClick={() => setArmour(armourSpent + 1)}>+</button> ({armourLeft} left)</p>
                {out && (
                  <p role="status"><strong>{markLine(out.slots, out.severity, dying)}.</strong> {out.severity !== "none" ? `${out.final} damage reaches ${severityWord(out.severity)}.` : ""} {resist || Number(reduction) || armourSpent ? `Worked out: ${dmg}${resist ? `, halved to ${out.afterResist}` : ""}${Number(reduction) ? `, minus ${Number(reduction)} to ${out.afterReduction}` : ""}${armourSpent ? `, minus ${armourSpent} for armour to ${out.final}` : ""}.` : ""}</p>
                )}
              </>
            )}
            <p><button type="button" className="btn" onClick={apply} disabled={res.hits && out === null && damage.trim() !== ""}>Apply</button> <button type="button" className="link-action" onClick={() => { reset(); if (sent) onClearSent(); }}>Clear</button></p>
          </>
        )}
      </div>
    </details>
  );
}
