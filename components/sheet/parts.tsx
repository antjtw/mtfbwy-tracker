"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useActionLock } from "./actionLock";

export const sign = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** A titled block with the rule that carries on beside its title, as on the printed sheet */
export function SectionHeading({ title, id }: { title: string; id: string }) {
  // The caps and the rule are decoration: only the label is read, and none of it can be tabbed to
  return (
    <h2 id={id} className="cs-heading">
      <span className="cs-heading-tab">
        <span className="cs-heading-cap" aria-hidden="true" />
        <span className="cs-heading-label">{title}</span>
        <span className="cs-heading-cap right" aria-hidden="true" />
      </span>
      <span className="cs-heading-rule" aria-hidden="true"><i /><i /><i /></span>
    </h2>
  );
}

export function Panel({ title, id, children, className = "" }: { title: string; id: string; children: ReactNode; className?: string }) {
  return (
    <section className={`cs-panel ${className}`} aria-labelledby={id}>
      <SectionHeading title={title} id={id} />
      {children}
    </section>
  );
}

/**
 * A number the player can roll shows as a button with a border and a die in the corner; a number that is only a
 * value is plain. Pressing it opens the roller with this check ready.
 */
export function Rollable({ value, label, onRoll, tone, target, action }: { /** Needs the Hero's own Focus: off while the GM holds it */ action?: boolean; value: string; label: string; onRoll: () => void; tone?: "damage"; /** A 48 × 44 px target with a 48 × 32 px face, as on the skills list */ target?: boolean }) {
  const lock = useActionLock();
  const locked = action ? lock : null;
  return (
    <button type="button" className={`cs-roll ${tone ?? ""} ${target ? "cs-roll-target" : ""}`} onClick={onRoll} aria-label={locked ? `${label}. ${locked}` : label} disabled={!!locked} title={locked ?? undefined}>
      {target ? <span className="cs-roll-face">{value}</span> : value}
    </button>
  );
}

/** A value that is only read: the same 48 × 44 footprint and 48 × 32 face as a rollable modifier, so the two line up in a column */
export const Plain = ({ value }: { value: string | number }) => (
  <b className="cs-value-box"><span className="cs-roll-face cs-static-face">{value}</span></b>
);

/** A row of tabs with arrow-key movement. Content is given as a function so only the open tab is drawn. */
export function Tabs<K extends string>({ tabs, initial, label, small, value, hideBar, children }: { tabs: readonly { key: K; label: string }[]; initial: K; label: string; small?: boolean; /** Set to let something else choose the open tab */ value?: K; /** Hide the tab bar itself (the open tab is chosen elsewhere) */ hideBar?: boolean; children: (key: K) => ReactNode }) {
  const [own, setTab] = useState<K>(initial);
  const tab = value ?? own;
  const id = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.key === tab);
    const next = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(tabs[next].key);
    refs.current[tabs[next].key]?.focus();
  };
  return (
    <div className="cs-tabs">
      <div className={`tab-bar ${small ? "cs-subtabs" : "tab-bar-hero"}`} hidden={hideBar} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button key={t.key} ref={(el) => { refs.current[t.key] = el; }} id={`${id}-t-${t.key}`} className="tab-item" role="tab" aria-selected={tab === t.key} aria-controls={`${id}-p-${t.key}`} tabIndex={tab === t.key ? 0 : -1} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      <div id={`${id}-p-${tab}`} role="tabpanel" aria-labelledby={`${id}-t-${tab}`}>{children(tab)}</div>
    </div>
  );
}
