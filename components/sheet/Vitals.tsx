"use client";

import { useState, type ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { DAMAGE_SEVERITIES, type Severity } from "@/lib/damage";
import type { Character } from "@/lib/types";
import { KIND_NAME, helpLine, type VitalKind } from "@/lib/vitals";
import { SectionHeading } from "./parts";
import { VitalGauge } from "./VitalGauge";

/** The shapes of the damage levels and the stat shield: the same outline as the trait scores, drawn in an 80 x 96 box with a 14px gap in the bottom line */
const HEXAGON = "M47 95.5L52.8 95.5C57.22 95.5 62.11 92.17 63.73 88.06L78.03 51.72C78.84 49.67 78.84 46.33 78.03 44.28L63.73 7.94C62.11 3.83 57.22 0.5 52.8 0.5L27.2 0.5C22.78 0.5 17.89 3.83 16.27 7.94L1.97 44.28C1.16 46.33 1.16 49.67 1.97 51.72L16.27 88.06C17.89 92.17 22.78 95.5 27.2 95.5L33 95.5";
const SHIELD = "M47 95.5L52.3 95.5C67.32 95.5 79.5 83.32 79.5 68.3L79.5 12.5C79.5 5.87 74.13 0.5 67.5 0.5L12.5 0.5C5.87 0.5 0.5 5.87 0.5 12.5L0.5 68.3C0.5 83.32 12.68 95.5 27.7 95.5L33 95.5";

type Speed = { metres: number | string; squares: number | string; note: string };

const slotWord = (kind: VitalKind) => (kind === "hp" ? "Hit Point" : kind === "ar" ? "armour" : "Willpower");

/** Minus marks one slot, plus clears one. The shared icon buttons: 44px to press, 24px to see. They move the number you can see, which is how many are left. */
function MarkButtons({ kind, max, used, onMark }: { kind: VitalKind; max: number; used: number; onMark: (n: number) => void }) {
  const word = slotWord(kind);
  return (
    <div className="vmarks">
      <IconButton icon="minus" label={`Mark 1 ${word} slot`} disabled={used >= max} onClick={() => onMark(Math.min(max, used + 1))} />
      <IconButton icon="plus" label={`Clear 1 ${word} slot`} disabled={used <= 0} onClick={() => onMark(Math.max(0, used - 1))} />
    </div>
  );
}

/** A damage level: press to take that much damage. Pointing at it, or focusing it with the keyboard, shows on the gauge what it would mark. */
function DamageHex({ level, least, off, readOnly, onPress, onPreview }: {
  level: (typeof DAMAGE_SEVERITIES)[number];
  least: number;
  off: boolean;
  readOnly: boolean;
  onPress: () => void;
  onPreview: (on: boolean) => void;
}) {
  const slots = level.cost === 1 ? "1 Hit Point slot" : `${level.cost} Hit Point slots`;
  const inner = (
    <>
      <svg viewBox="0 0 80 96" aria-hidden="true" focusable="false"><path d={HEXAGON} /></svg>
      <span className="vhex-words">
        <span className="vhex-name">{level.label}</span>
        <b className="vhex-number">{least}</b>
        {!readOnly && <span className="vhex-cost">Mark {level.cost}</span>}
      </span>
    </>
  );
  if (readOnly) return <div className="vhex" data-readonly="true" role="group" aria-label={`${level.label} damage, ${least} or more`}>{inner}</div>;
  return (
    <button
      type="button"
      className="vhex"
      aria-disabled={off || undefined}
      aria-label={`${level.label} damage, ${least} or more. Marks ${slots}`}
      onClick={onPress}
      // A mouse or pen previews on hover; a finger goes straight to marking. Keyboard focus previews too.
      onPointerEnter={(e) => onPreview(e.pointerType !== "touch" && !off)}
      onPointerLeave={() => onPreview(false)}
      onFocus={(e) => onPreview(!off && e.currentTarget.matches(":focus-visible"))}
      onBlur={() => onPreview(false)}
    >
      {inner}
    </button>
  );
}

/** A number you read but can't press: Evasion or speed, as a shield on large screens */
function StatShield({ label, value, unit, note, title }: { label: string; value: ReactNode; unit?: string; note?: string; title?: string }) {
  return (
    <div className="vshield" title={title}>
      <svg viewBox="0 0 80 96" aria-hidden="true" focusable="false"><path d={SHIELD} /></svg>
      <span className="vshield-words">
        <span className="vshield-label">{label}</span>
        <span className="vshield-value"><b>{value}</b>{unit && <i>{unit}</i>}</span>
        {note && <span className="vshield-note">{note}</span>}
      </span>
    </div>
  );
}

/** A number you read but can't press, as a row on small screens */
function StatRow({ label, value, note, title }: { label: string; value: string; note?: string; title?: string }) {
  return (
    <div className="vrow" title={title}>
      <span className="vrow-label">{label}{note && <span className="vrow-note"> · {note}</span>}</span>
      <b className="vrow-value">{value}</b>
    </div>
  );
}

/**
 * The vitals: three gauges with the buttons that mark them, one sentence about Willpower, the damage levels, then Evasion and speed.
 * Drawn once, outside every tab panel, so choosing a tab never redraws or moves it. Large and small screens share the markup and the stylesheet lays it out.
 * Gauges spec sections 2 to 9.
 */
export function Vitals({ ch, mark, thresholds, onDamage, announce, evasion, speed, evasionStates, readOnly }: {
  ch: Pick<Character, "hp_max" | "hp_used" | "ar_max" | "ar_used" | "wp_max" | "wp_used">;
  mark: (kind: VitalKind, n: number) => void;
  thresholds: Record<Severity, number>;
  onDamage: (severity: Severity) => void;
  /** What the polite live region says: "Hit Points: 3 of 6 left" */
  announce: string;
  evasion: number;
  speed: Speed;
  evasionStates: ReactNode;
  readOnly: boolean;
}) {
  const [preview, setPreview] = useState(0);
  // With no Hit Points left, damage marks Willpower instead, so the levels only turn off when both are gone
  const noHp = ch.hp_used >= ch.hp_max;
  const off = noHp && ch.wp_used >= ch.wp_max;
  const gauges: { kind: VitalKind; max: number; used: number }[] = [
    { kind: "hp", max: ch.hp_max, used: ch.hp_used },
    { kind: "ar", max: ch.ar_max, used: ch.ar_used },
    { kind: "wp", max: ch.wp_max, used: ch.wp_used },
  ];
  const speedTitle = `${speed.note}. One grid square is 1.5m.`;

  return (
    <section className="vitals" aria-labelledby="vitals-h">
      <SectionHeading title="Vitals" id="vitals-h" focusable />

      <div className="vitals-gauges" id="vitals-gauges">
        {gauges.map((g) => (
          <div key={g.kind} className="vgroup" role="group" aria-label={KIND_NAME[g.kind]}>
            <VitalGauge kind={g.kind} max={g.max} used={g.used} preview={g.kind === (noHp ? "wp" : "hp") ? preview : 0} />
            {!readOnly && <MarkButtons kind={g.kind} max={g.max} used={g.used} onMark={(n) => mark(g.kind, n)} />}
          </div>
        ))}
      </div>

      <p className="vitals-help" id="vitals-help">{helpLine(ch.wp_max, ch.wp_used)}</p>

      <div className="vitals-lower">
        <section className="vitals-damage" aria-labelledby="vitals-damage-h">
          <SectionHeading title="Damage" id="vitals-damage-h" />
          <div className="vitals-hexes">
            {DAMAGE_SEVERITIES.map((d) => (
              <DamageHex key={d.key} level={d} least={thresholds[d.key]} off={off} readOnly={readOnly} onPress={() => onDamage(d.key)} onPreview={(on) => setPreview(on ? d.cost : 0)} />
            ))}
          </div>
          <p className="vitals-death">{thresholds.massive * 2} or more in one hit is instant death.</p>
        </section>

        <section className="vitals-move" aria-labelledby="vitals-move-h">
          <SectionHeading title="Movement" id="vitals-move-h" />
          <div className="vshields">
            <StatShield label="Evasion" value={evasion} />
            <StatShield label="Speed" value={speed.metres} unit="m" note={`${speed.squares} squares`} title={speedTitle} />
          </div>
          <div className="vrows">
            <StatRow label="Evasion" value={String(evasion)} />
            <StatRow label="Speed" value={`${speed.metres}m`} note={`${speed.squares} squares`} title={speedTitle} />
          </div>
          {evasionStates}
        </section>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
    </section>
  );
}
