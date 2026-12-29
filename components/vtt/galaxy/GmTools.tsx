"use client";

import { useState } from "react";
import galaxyData from "@/lib/nav/galaxy.json";
import type { Galaxy } from "@/lib/nav/types";
import { call, type NavData } from "@/lib/nav/api";
import { SERVICE_LABEL, SERVICE_LEVELS, type ServiceLevel } from "@/lib/nav/services";
import { SHIP_TEMPLATES } from "@/lib/nav/templates";
import { SystemPicker } from "./SystemPicker";
import { systemById } from "./MapCanvas";

const galaxy = galaxyData as unknown as Galaxy;
const lockedSystems = galaxy.systems.filter((s) => s.locked);

/** Everything only the Games Master changes: where the crew is, ships, pace, locks, closed lanes and local services */
export function GmTools({ adventureId, data, reload, onFocus }: { adventureId: string; data: NavData; reload: () => void; onFocus: (id: string) => void }) {
  const base = `/api/adventures/${adventureId}/nav`;
  const { state, ships } = data;
  const [msg, setMsg] = useState("");
  const [tpl, setTpl] = useState(SHIP_TEMPLATES[0].key);
  const [lane, setLane] = useState(galaxy.lanes[0].id);
  const [laneState, setLaneState] = useState("closed");
  const [svc, setSvc] = useState<string | null>(null);
  const [svcLevel, setSvcLevel] = useState<ServiceLevel>("weekly");

  const patch = async (b: object) => {
    const r = await call("PATCH", base, b);
    setMsg(r.ok ? "" : r.error);
    reload();
  };
  const addShip = async () => {
    const t = SHIP_TEMPLATES.find((x) => x.key === tpl)!;
    const r = await call<{ ship: { id: string } }>("POST", `${base}/ships`, { name: t.name, hyperdrive: t.hyperdrive, plotting: t.plotting, weapons: t.weapons, notes: t.notes });
    setMsg(r.ok ? "" : r.error);
    if (r.ok && !state.shipId) await patch({ shipId: r.data.ship.id });
    else reload();
  };
  const removeShip = async (id: string) => { await call("DELETE", `${base}/ships/${id}`); reload(); };
  const changed = Object.entries(state.laneOverrides);

  return (
    <details className="gx-gm">
      <summary>Games Master tools</summary>
      <div className="gx-gm-body">
        {msg && <p className="error" role="alert">{msg}</p>}

        <SystemPicker label="Where the crew is" value={state.currentSystem} onChange={(id) => { patch({ currentSystem: id }); if (id) onFocus(id); }} />

        <fieldset className="gx-fs">
          <legend>Ships</legend>
          {ships.length === 0 && <p className="hint">No ships yet. Without one, the crew takes public services.</p>}
          <ul className="gx-list">
            {ships.map((s) => (
              <li key={s.id}>
                <span>
                  <label className="check"><input type="radio" name="activeShip" checked={state.shipId === s.id} onChange={() => patch({ shipId: s.id })} /><span>{s.name}</span></label>
                  <span className="gx-sub">Class {s.hyperdrive}, plotting x{s.plotting}{s.weapons ? `. ${s.weapons}` : ""}</span>
                </span>
                <button type="button" className="link-action" onClick={() => removeShip(s.id)}>Remove<span className="sr-only"> {s.name}</span></button>
              </li>
            ))}
          </ul>
          <div className="field">
            <label htmlFor="gx-tpl">Add a ship from a template</label>
            <select id="gx-tpl" value={tpl} onChange={(e) => setTpl(e.target.value)}>
              {SHIP_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </div>
          <p className="gx-links"><button type="button" className="link-action" onClick={addShip}>Add this ship</button></p>
        </fieldset>

        <fieldset className="gx-fs">
          <legend>Pace and heat</legend>
          <div className="field">
            <label htmlFor="gx-pace">Pace</label>
            <select id="gx-pace" value={state.pace} onChange={(e) => patch({ pace: Number(e.target.value) })}>
              <option value={1}>Default</option>
              <option value={2}>Twice as fast</option>
              <option value={6}>Film speed (six times as fast)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="gx-heat">Heat</label>
            <p className="hint">Wanted crew or occupied space. Adds to the patrol range on lanes.</p>
            <select id="gx-heat" value={state.heat} onChange={(e) => patch({ heat: Number(e.target.value) })}>
              {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 0 ? "None" : `+${n}`}</option>)}
            </select>
          </div>
          <label className="check"><input type="checkbox" checked={state.showOdds} onChange={(e) => patch({ showOdds: e.target.checked })} /><span>Show players the percentages</span></label>
        </fieldset>

        <fieldset className="gx-fs">
          <legend>Locked systems</legend>
          {lockedSystems.map((s) => (
            <label key={s.id} className="check">
              <input type="checkbox" checked={state.unlocked.includes(s.id)} onChange={(e) => patch({ unlocked: e.target.checked ? [...state.unlocked, s.id] : state.unlocked.filter((x) => x !== s.id) })} />
              <span>{s.name} is unlocked</span>
            </label>
          ))}
        </fieldset>

        <fieldset className="gx-fs">
          <legend>Lanes for this adventure</legend>
          {changed.length > 0 && (
            <ul className="gx-list">
              {changed.map(([id, v]) => (
                <li key={id}>
                  <span>{galaxy.lanes.find((l) => l.id === id)?.name}<span className="gx-sub"> {v === "closed" ? "Closed" : `Grade ${v}`}</span></span>
                  <button type="button" className="link-action" onClick={() => { const next = { ...state.laneOverrides }; delete next[id]; patch({ laneOverrides: next }); }}>Restore<span className="sr-only"> {galaxy.lanes.find((l) => l.id === id)?.name}</span></button>
                </li>
              ))}
            </ul>
          )}
          <div className="field">
            <label htmlFor="gx-lane">Lane</label>
            <select id="gx-lane" value={lane} onChange={(e) => setLane(e.target.value)}>
              {galaxy.lanes.map((l) => <option key={l.id} value={l.id}>{l.alias ?? l.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="gx-lane-state">Change it to</label>
            <select id="gx-lane-state" value={laneState} onChange={(e) => setLaneState(e.target.value)}>
              <option value="closed">Closed (war, blockade, hazard)</option>
              <option value="B">Grade B (minor lane)</option>
              <option value="C">Grade C (neglected)</option>
              <option value="D">Grade D (barely mapped)</option>
            </select>
          </div>
          <p className="gx-links"><button type="button" className="link-action" onClick={() => patch({ laneOverrides: { ...state.laneOverrides, [lane]: laneState } })}>Apply to this lane</button></p>
        </fieldset>

        <fieldset className="gx-fs">
          <legend>Public service at a system</legend>
          <p className="hint">The map sets how often a ship leaves: every half hour on a trade route hub, about monthly in a backwater, never in Wild Space. Change one here.</p>
          {Object.entries(state.serviceOverrides).length > 0 && (
            <ul className="gx-list">
              {Object.entries(state.serviceOverrides).map(([id, lv]) => (
                <li key={id}>
                  <span>{systemById(id)?.name}<span className="gx-sub"> {SERVICE_LABEL[lv]}</span></span>
                  <button type="button" className="link-action" onClick={() => { const next = { ...state.serviceOverrides }; delete next[id]; patch({ serviceOverrides: next }); }}>Restore<span className="sr-only"> {systemById(id)?.name}</span></button>
                </li>
              ))}
            </ul>
          )}
          <SystemPicker label="System" value={svc} onChange={setSvc} />
          <div className="field">
            <label htmlFor="gx-svc">Service</label>
            <select id="gx-svc" value={svcLevel} onChange={(e) => setSvcLevel(e.target.value as ServiceLevel)}>
              {SERVICE_LEVELS.map((l) => <option key={l} value={l}>{SERVICE_LABEL[l]}</option>)}
            </select>
          </div>
          <p className="gx-links"><button type="button" className="link-action" disabled={!svc} onClick={() => svc && patch({ serviceOverrides: { ...state.serviceOverrides, [svc]: svcLevel } })}>Set the service</button></p>
        </fieldset>
      </div>
    </details>
  );
}
