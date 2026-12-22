"use client";

import { useState } from "react";
import { keysToClear, type Sheet } from "@/lib/hero/sheet";
import type { Character } from "@/lib/types";
import type { Play } from "./usePlay";
import { TS_DIFFICULTY, TS_PROGRESS, TS_TARGET } from "@/lib/hero/targetScore";

type Target = "hp" | "ar" | "wp";
interface Move {
  id: string;
  label: string;
  text: string;
  /** Clears slots: a die on a short rest, everything on a full rest */
  clears?: Target;
}

const TARGET_WORD: Record<Target, string> = { hp: "Hit Point", ar: "Armour", wp: "Willpower" };

/** The moves from the rules, as written: each player picks two */
const MOVES: Record<"short" | "full", Move[]> = {
  short: [
    { id: "wounds", label: "Tend to wounds", clears: "hp", text: "Describe how you temporarily patch yourself up and clear 1d4 Hit Point slots. You may do this on an ally instead." },
    { id: "armour", label: "Repair armour", clears: "ar", text: "Describe how you spend time quickly repairing your armour and clear 1d4 Armour Slots. You may do this to an ally’s armour instead." },
    { id: "will", label: "Restore Willpower", clears: "wp", text: "Describe how to find a moment to rest, recover and clear 1d4 Willpower slots." },
    { id: "strategise", label: "Strategise", text: "Put together a plan for an upcoming quest, encounter or conversation. If you stick to your plan, you gain advantage on rolls that follow your strategy." },
    { id: "repair", label: "Repair", text: "Repair an item, weapon, or piece of technology. Repairs need a specific tool; without it you repair at a -12 penalty to your roll." },
  ],
  full: [
    { id: "wounds", label: "Tend to all wounds", clears: "hp", text: "Describe how you patch yourself up and remove all marked Hit Points. You may do this on an ally instead." },
    { id: "armour", label: "Repair all armour", clears: "ar", text: "Describe how you repair your armour and clear all Armour Slots. You may do this to an ally’s armour instead." },
    { id: "will", label: "Recover all Willpower", clears: "wp", text: "Find the mental will to continue your adventure and clear all Willpower slots." },
    { id: "strategise", label: "Strategise", text: "Put together a plan for an upcoming quest, encounter or conversation. If you stick to your plan, you gain advantage on rolls that follow your strategy." },
    { id: "repair", label: "Repair", text: "Repair an item, weapon, or piece of technology. Repairs need a specific tool; without it you repair at a -12 penalty to your roll." },
    { id: "project", label: "Work on a project", text: "Start or continue a long task with your GM: a Target Score, rolled with your Dyad Dice and no trait or proficiency modifier. Only tools, kits, trainers and features add to the roll. It is written into your notes." },
  ],
};

const d4 = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] % 4) + 1;
};

const SLOT_FIELD = { hp: "hp_used", ar: "ar_used", wp: "wp_used" } as const;

/**
 * A short or full rest, as its own page of the sheet. The player picks two moves; recovery moves clear slots (1d4 on a short rest,
 * all of them on a full rest), and the features that come back with that kind of rest are restored. What was done is written into
 * the Hero's notes, so a long project keeps its history.
 */
export function RestView({ kind, sheet, ch, patch, play, notes, warning, lost, onNotes, onTaken, onDone }: {
  kind: "short" | "full";
  sheet: Sheet;
  ch: Character;
  patch: (id: string, change: Partial<Character>) => void;
  play: Play;
  notes: string;
  /** Something to read before taking it, such as having taken this rest already */
  warning?: string | null;
  /** The table's rest was interrupted and gives nothing */
  lost?: boolean;
  onNotes: (text: string) => void;
  /** Called once the rest has actually been taken, not when the player backs out */
  onTaken?: () => void;
  onDone: () => void;
}) {
  const moves = MOVES[kind];
  const [picks, setPicks] = useState<[string, string]>(["", ""]);
  const [project, setProject] = useState("");
  const [target, setTarget] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const running = play.used[TS_TARGET] ?? 0;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ lines: string[]; renewed: string[] } | null>(null);
  const title = kind === "short" ? "Short rest" : "Full rest";
  const chosen = picks.map((id) => moves.find((m) => m.id === id));
  const ready = chosen.every(Boolean);
  const usesProject = picks.includes("project");

  async function take() {
    if (!ready || busy) return;
    setBusy(true);
    const used = { hp: ch.hp_used, ar: ch.ar_used, wp: ch.wp_used };
    const lines: string[] = [];
    const log: string[] = [];
    for (const m of chosen as Move[]) {
      if (m.clears) {
        const before = used[m.clears];
        if (kind === "short") {
          const roll = d4();
          used[m.clears] = Math.max(0, before - roll);
          const cleared = before - used[m.clears];
          lines.push(`${m.label}: rolled ${roll}, cleared ${cleared} ${TARGET_WORD[m.clears]} ${cleared === 1 ? "slot" : "slots"}.`);
          log.push(`${m.label} (rolled ${roll}, cleared ${cleared})`);
        } else {
          used[m.clears] = 0;
          lines.push(`${m.label}: cleared ${before} ${TARGET_WORD[m.clears]} ${before === 1 ? "slot" : "slots"}.`);
          log.push(`${m.label} (cleared ${before})`);
        }
      } else if (m.id === "project") {
        // Opens the Target Score tracker on the sheet unless one is already running
        const t = Number(target), d = Number(difficulty);
        if (!running && Number.isInteger(t) && t > 0 && Number.isInteger(d) && d > 0) {
          await play.set(TS_TARGET, t); await play.set(TS_DIFFICULTY, d); await play.set(TS_PROGRESS, 0);
          log.push(`Target Score ${t} / ${d} started`);
        }
        lines.push(project.trim() ? `Working on a project: ${project.trim()}. Roll your Dyad Dice against its Target Score.` : "Working on a project. Roll your Dyad Dice against its Target Score.");
        log.push(project.trim() ? `Worked on a project: ${project.trim()}` : "Worked on a project");
      } else {
        lines.push(`${m.label}.`);
        log.push(m.label);
      }
    }
    patch(ch.id, { hp_used: used.hp, ar_used: used.ar, wp_used: used.wp });
    const ok = await play.rest(kind);
    // What comes back with this rest, named for the player
    const renewed = keysToClear(sheet, kind).flatMap((k) => {
      const a = sheet.abilities.find((x) => `ability:${x.key}` === k);
      const r = sheet.resources.find((x) => x.key === k);
      return a ? [a.name] : r ? [r.name === "Fury" ? "Fury usages" : r.name] : [];
    });
    const entry = `${title}: ${log.join("; ")}.`;
    const next = notes.trim() ? `${notes.replace(/\s+$/, "")}\n${entry}` : entry;
    onNotes(next);
    onTaken?.();
    setResult({ lines, renewed: ok ? [...new Set(renewed)] : [] });
    setBusy(false);
  }

  return (
    <section className="cs-rest" aria-labelledby="cs-rest-h">
      <p className="cs-back"><button type="button" className="link-action" onClick={onDone}>Back to the hero sheet</button></p>
      <h2 id="cs-rest-h" className="cs-rest-title">{title}</h2>
      <p className="cs-rest-lede">
        {kind === "short"
          ? "You stop and catch your breath for about an hour. Pick two moves. If the rest is interrupted, you gain none of it."
          : "You find shelter, relax for a few hours and sleep. Pick two moves, and no more. If the rest is interrupted, you gain a short rest instead."}
      </p>

      {warning && !result && <p className="note" role="alert">{warning}</p>}

      {lost && !result ? (
        <p className="note" role="alert">The rest was interrupted: it gives nothing.</p>
      ) : result ? (
        <div className="cs-rest-result" role="status">
          <h3>Rest taken</h3>
          <ul>{result.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          {result.renewed.length > 0 && <p><b>Renewed:</b> {result.renewed.join(", ")}.</p>}
          <p className="hint">Written into your notes.</p>
          <button type="button" className="btn" onClick={onDone}>Done</button>
        </div>
      ) : (
        <form className="cs-rest-form" onSubmit={(e) => { e.preventDefault(); void take(); }}>
          {([0, 1] as const).map((i) => (
            <div className="field" key={i}>
              <label htmlFor={`rest-move-${i}`}>{i === 0 ? "First move" : "Second move"}</label>
              <select id={`rest-move-${i}`} value={picks[i]} onChange={(e) => setPicks((p) => (i === 0 ? [e.target.value, p[1]] : [p[0], e.target.value]))}>
                <option value="">Choose a move</option>
                {moves.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
              {chosen[i] && <p className="hint">{chosen[i]!.text}</p>}
            </div>
          ))}
          {usesProject && (
            <div className="field">
              <label htmlFor="rest-project">Project (optional)</label>
              <input id="rest-project" value={project} maxLength={120} onChange={(e) => setProject(e.target.value)} autoComplete="off" />
              {running > 0 ? (
                <p className="hint">You already have a Target Score running ({play.used[TS_PROGRESS] ?? 0} of {running}). Work on it from the sheet after the rest.</p>
              ) : (
                <>
                  <label htmlFor="rest-target">Target (from your GM, optional)</label>
                  <input id="rest-target" type="number" min={1} max={999} value={target} onChange={(e) => setTarget(e.target.value)} />
                  <label htmlFor="rest-difficulty">Difficulty</label>
                  <input id="rest-difficulty" type="number" min={1} max={999} value={difficulty} onChange={(e) => setDifficulty(e.target.value)} />
                  <p className="hint">With both filled in, the Target Score tracker opens on your sheet.</p>
                </>
              )}
            </div>
          )}
          <p className="hint">Features that come back with a {title.toLowerCase()} are restored when you take it.</p>
          <button type="submit" className="btn" disabled={!ready || busy}>{busy ? "Resting…" : `Take the ${title.toLowerCase()}`}</button>
        </form>
      )}
    </section>
  );
}
