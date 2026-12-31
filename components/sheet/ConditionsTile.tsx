"use client";

import { IconButton } from "@/components/ui/IconButton";
import { useRef } from "react";
import type { RuleCondition } from "@/lib/rules/conditions";
import { Conditions } from "./Conditions";

/** The conditions the Hero has, what they are immune to and resist, and a button that opens an overlay to change them */
export function ConditionsTile({ all, active, immunities, resistances, onChange, readOnly = false }: { /** Someone else's sheet: the conditions are listed, with no way to change them */ readOnly?: boolean; all: RuleCondition[]; active: string[]; immunities: string[]; resistances: string[]; onChange: (ids: string[]) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const names = all.filter((c) => active.includes(c.id)).map((c) => c.name);
  return (
    <section className="cs-tile cs-conditions-tile" aria-labelledby="cs-cond-h">
      <div className="cs-conditions-words">
        <h2 id="cs-cond-h" className="cs-tile-title">Conditions</h2>
        <p className="cs-tile-text">{names.length ? names.join(", ") : "None"}</p>
        {immunities.length > 0 && <p className="cs-tile-note"><b>Immune:</b> {immunities.join("; ")}</p>}
        {resistances.length > 0 && <p className="cs-tile-note"><b>Resists:</b> {resistances.join("; ")}</p>}
      </div>
      {!readOnly && <IconButton icon="chevron-right" label="Configure conditions" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} />}
      {!readOnly && <dialog ref={dialog} className="cs-overlay" aria-labelledby="cs-overlay-h" onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        <div className="cs-overlay-body">
          <div className="cs-overlay-head">
            <h2 id="cs-overlay-h">Conditions</h2>
            <IconButton icon="cross" label="Close conditions" onClick={() => dialog.current?.close()} />
          </div>
          <Conditions all={all} active={active} onChange={onChange} />
        </div>
      </dialog>}
    </section>
  );
}
