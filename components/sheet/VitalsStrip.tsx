"use client";

import { useState, type ReactNode } from "react";
import { WillpowerPenalty } from "@/components/Tracker";
import { SlotGrid } from "@/components/SlotGrid";
import { DAMAGE_SEVERITIES } from "@/lib/damage";
import { MAX_SLOTS, type Character } from "@/lib/types";

type Open = "hp" | "ar" | "wp" | null;

/** A row of small bars, one for each slot: filled where marked. Willpower draws all twelve, the ones not unlocked dimmed. */
function Bars({ max, used, all }: { max: number; used: number; all?: boolean }) {
  const n = all ? MAX_SLOTS : max;
  return (
    <span className="cs-vt-bars" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <i key={i} className={i < used ? "used" : i < max ? "avail" : "locked"} />)}
    </span>
  );
}

/**
 * The phone's vitals (Luminous: Vitals). Hit Points, Armour and Willpower are pressable tiles in one row, pinned to the top while the
 * page scrolls. Pressing one opens its slots underneath; only one is open at a time and pressing it again closes it. Evasion and Speed
 * are read-only tiles in a second row, with the Evasion state buttons directly under them. The marking, saving, vibration and flash
 * are the sheet's own (`mark`), so this only draws.
 */
export function VitalsStrip({ ch, mark, setArmourMax, thresholds, onDamage, damageMsg, evasion, speed, evasionStates }: {
  ch: Character;
  /** Marks slots as the sheet does: vibration, flash and save */
  mark: (kind: "hp" | "wp" | "ar", used: number) => void;
  setArmourMax: (max: number) => void;
  thresholds: Record<(typeof DAMAGE_SEVERITIES)[number]["key"], number>;
  onDamage: (key: (typeof DAMAGE_SEVERITIES)[number]["key"]) => void;
  damageMsg: string;
  evasion: number;
  speed: { metres: number; squares: number; note: string };
  evasionStates: ReactNode;
}) {
  const [open, setOpen] = useState<Open>(null);
  const toggle = (k: Exclude<Open, null>) => setOpen((o) => (o === k ? null : k));
  const tiles = [
    { key: "hp" as const, title: "Hit Points", max: ch.hp_max, used: ch.hp_used },
    { key: "ar" as const, title: "Armour", max: ch.ar_max, used: ch.ar_used },
    { key: "wp" as const, title: "Willpower", max: ch.wp_max, used: ch.wp_used },
  ];
  const current = tiles.find((t) => t.key === open);
  return (
    <div className="cs-vitals">
      <div className="cs-vt-pin">
        <ul className="cs-vt-row" aria-label="Hit Points, Armour and Willpower">
          {tiles.map((t) => (
            <li key={t.key}>
              <button type="button" className="cs-vt" aria-expanded={open === t.key} aria-controls={`cs-vt-panel-${t.key}`} onClick={() => toggle(t.key)}>
                <span className="cs-vt-title">{t.title}</span>
                <span className="cs-vt-value">{t.max - t.used} left</span>
                <Bars max={t.max} used={t.used} all={t.key === "wp"} />
                <span className="sr-only">, {t.used} of {t.max} marked. {open === t.key ? "Open" : "Press to open its slots"}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {current && (
        <section className="cs-vt-panel" id={`cs-vt-panel-${current.key}`} aria-labelledby={`cs-vt-h-${current.key}`}>
          <div className="cs-vt-panel-head">
            <h2 id={`cs-vt-h-${current.key}`}>{current.title}</h2>
            <p>{current.used} of {current.max} marked</p>
          </div>
          {current.key === "hp" && (
            <>
              <SlotGrid onlyMax label="Hit point slots" max={ch.hp_max} used={ch.hp_used} onChange={(n) => mark("hp", n)} />
              <h3 className="cs-vt-sub">Damage thresholds</h3>
              <div className="cs-damage cs-vt-damage">
                {DAMAGE_SEVERITIES.map((d) => (
                  <button key={d.key} type="button" className="cs-hit" aria-label={`${d.label} damage, threshold ${thresholds[d.key]}. Mark ${d.cost} hit ${d.cost === 1 ? "point" : "points"}.`} onClick={() => onDamage(d.key)}>
                    <span>{d.label}</span>
                    <b>{thresholds[d.key]}+</b>
                    <span aria-hidden="true">Mark {d.cost}</span>
                  </button>
                ))}
              </div>
              <p className="cs-tile-note">Press a damage level to mark its hit points. Twice your Massive threshold in one hit kills you.</p>
              <p className="sr-only" role="status">{damageMsg}</p>
            </>
          )}
          {current.key === "ar" && (
            <>
              {ch.ar_max > 0 ? <SlotGrid onlyMax label="Armour slots" max={ch.ar_max} used={ch.ar_used} onChange={(n) => mark("ar", n)} /> : <p className="cs-tile-note">No armour slots</p>}
              <span className="cs-stepper" role="group" aria-label="Armour slots you have">
                <button type="button" className="cs-step" aria-label="One fewer armour slot" disabled={ch.ar_max <= 0} onClick={() => setArmourMax(ch.ar_max - 1)}>−</button>
                <span aria-hidden>{ch.ar_max}</span>
                <button type="button" className="cs-step" aria-label="One more armour slot" disabled={ch.ar_max >= MAX_SLOTS} onClick={() => setArmourMax(ch.ar_max + 1)}>+</button>
              </span>
            </>
          )}
          {current.key === "wp" && (
            <>
              <SlotGrid onlyMax penalties label="Willpower slots" max={ch.wp_max} used={ch.wp_used} onChange={(n) => mark("wp", n)} />
              <WillpowerPenalty used={ch.wp_used} />
            </>
          )}
        </section>
      )}

      <ul className="cs-vt-row cs-vt-row-static" aria-label="Evasion and Speed">
        <li>
          <div className="cs-vt cs-vt-static">
            <span className="cs-vt-title">Evasion</span>
            <span className="cs-vt-value">{evasion}</span>
          </div>
        </li>
        <li>
          <div className="cs-vt cs-vt-static" title={`${speed.note}. One grid square is 1.5m.`}>
            <span className="cs-vt-title">Speed</span>
            <span className="cs-vt-value">{speed.metres}m<span className="sr-only">, {speed.squares} squares</span></span>
          </div>
        </li>
      </ul>
      {evasionStates}
    </div>
  );
}
