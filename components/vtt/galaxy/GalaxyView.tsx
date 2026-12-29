"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import galaxyData from "@/lib/nav/galaxy.json";
import type { Galaxy } from "@/lib/nav/types";
import { rollsFor } from "@/lib/nav/events";
import { fmtHours } from "@/lib/nav/format";
import { call, type NavData, type PlanResult } from "@/lib/nav/api";
import type { JourneyRow } from "@/lib/nav/server";
import { SERVICE_LABEL } from "@/lib/nav/services";
import { MapCanvas, systemById, type Drawn, type Pin } from "./MapCanvas";
import { SystemPicker } from "./SystemPicker";
import { GmTools } from "./GmTools";

const galaxy = galaxyData as unknown as Galaxy;
const laneName = new Map(galaxy.lanes.map((l) => [l.id, l.alias ?? l.name]));
const PREF_NAME = { fastest: "Fastest", safest: "Safest", quietest: "Quietest" } as const;
const ASTRO: { value: string; label: string }[] = [
  { value: "major_critical_success", label: "Major critical success: the trip is quiet" },
  { value: "minor_critical_success", label: "Minor critical success: +3 on each d20" },
  { value: "success_with_balance", label: "Success with Balance: +2" },
  { value: "success_with_despair", label: "Success with Despair: no change" },
  { value: "failure_with_balance", label: "Failure with Balance: -1" },
  { value: "failure_with_despair", label: "Failure with Despair: -3" },
  { value: "major_critical_failure", label: "Major critical failure: the first stretch is a mishap" },
];

const pointsOf = (r: { legs: { through: string[] }[] }) => r.legs.flatMap((l, i) => (i === 0 ? l.through : l.through.slice(1)));
const roadsOf = (r: { legs: { laneId: string | null; tier: string }[] }) => {
  const names: string[] = [];
  for (const l of r.legs) {
    const n = l.laneId ? laneName.get(l.laneId) ?? "a lane" : l.tier === "wild" ? "Wild Space" : "no lane";
    if (names[names.length - 1] !== n) names.push(n);
  }
  return names.length > 4 ? `${names.slice(0, 3).join(", then ")}, and ${names.length - 3} more` : names.join(", then ");
};

/**
 * The Galaxy map tab: the map, with the crew's place on it and a panel to plot a course.
 * Players see where they are, plan routes (by their ship, or by public service if they have none) and watch the trip.
 * The Games Master confirms departure, rolls and arrives, and holds the ships, locks and pace.
 */
export function GalaxyView({ adventureId }: { adventureId: string }) {
  const base = `/api/adventures/${adventureId}/nav`;
  const [data, setData] = useState<NavData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [mode, setMode] = useState<"ship" | "service">("service");
  const [shipId, setShipId] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [stops, setStops] = useState<{ id: string; days: number }[]>([]);
  const [addingStop, setAddingStop] = useState(false);
  const [noMajor, setNoMajor] = useState(false);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [choice, setChoice] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [astro, setAstro] = useState("success_with_balance");
  const [focus, setFocus] = useState<string | null>(null);
  const [sheet, setSheet] = useState(true);

  const load = useCallback(async () => {
    const r = await call<NavData>("GET", base);
    if (r.ok) { setData(r.data); setLoadError(""); } else setLoadError(r.error);
  }, [base]);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 4000);
    return () => clearInterval(t);
  }, [load]);

  const state = data?.state;
  const ships = useMemo(() => data?.ships ?? [], [data]);
  const here = systemById(state?.currentSystem);
  const active: JourneyRow | undefined = data?.journeys.find((j) => ["planned", "travelling", "interrupted"].includes(j.status));
  const lastArrived = data?.journeys.find((j) => j.status === "arrived");

  // Default the mode and ship from what the adventure has
  useEffect(() => {
    if (!data) return;
    const pre = ships.find((s) => s.id === data.state.shipId) ?? ships[0];
    setShipId((cur) => (cur && ships.some((s) => s.id === cur) ? cur : pre?.id ?? null));
    setMode((m) => (ships.length === 0 ? "service" : m === "service" && !pre ? "service" : m));
  }, [data, ships]);
  useEffect(() => { if (here) setFocus(here.id); }, [here?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearPlan = () => { setResult(null); setError(""); };
  const body = () => ({ to, via: stops.map((s) => ({ id: s.id, stayHours: s.days * 24 })), avoid: noMajor ? { tiers: ["major"] } : {}, mode, shipId: mode === "ship" ? shipId : null });

  const show = async () => {
    setBusy(true);
    clearPlan();
    const r = await call<PlanResult>("POST", `${base}/plan`, body());
    setBusy(false);
    if (r.ok) { setResult(r.data); setChoice(0); } else setError(r.error);
  };
  const setCourse = async () => {
    setBusy(true);
    const r = await call("POST", `${base}/journeys`, { ...body(), choice });
    setBusy(false);
    if (r.ok) { clearPlan(); setTo(null); setStops([]); load(); } else setError(r.error);
  };
  const act = async (action: string, extra?: object) => {
    if (!active) return;
    setBusy(true);
    setError("");
    const r = await call("POST", `${base}/journeys/${active.id}`, { action, ...extra });
    setBusy(false);
    if (!r.ok) setError(r.error);
    load();
  };

  const locked = useMemo(() => new Set(galaxy.systems.filter((s) => s.locked && !state?.unlocked.includes(s.id)).map((s) => s.id)), [state?.unlocked]);
  const ship = ships.find((s) => s.id === active?.shipId);

  // What the map draws
  const pins: Pin[] = [];
  const routes: Drawn[] = [];
  if (here) pins.push({ id: here.id, kind: "here", label: "You are here" });
  if (active) {
    const pts = pointsOf(active.route);
    routes.push({ points: pts, chosen: true, label: "Course set" });
    const lastId = pts[pts.length - 1];
    if (lastId) pins.push({ id: lastId, kind: "to", label: systemById(lastId)?.name ?? "Destination" });
    if (active.status !== "planned") {
      const at = active.progress.at ?? pts[Math.min(pts.length - 1, Math.round((pts.length - 1) * Math.min(1, (active.progress.rolled ?? 0) / Math.max(1, rollsFor(active.route).length))))];
      if (at) pins.push({ id: at, kind: "ship", label: active.status === "interrupted" ? "Ship, off course" : "Ship" });
    }
  } else {
    if (to) pins.push({ id: to, kind: "to", label: systemById(to)?.name ?? "" });
    result?.options.forEach((o, i) => routes.push({ points: pointsOf(o.route), chosen: i === choice, label: o.preferences.map((p) => PREF_NAME[p]).join(" and ") }));
  }
  const pace = state?.pace ?? 1;

  const onPick = (id: string) => {
    if (active) { setFocus(id); return; }
    if (addingStop) { setStops((s) => [...s, { id, days: 0 }]); setAddingStop(false); clearPlan(); return; }
    if (id === state?.currentSystem) return;
    setTo(id);
    clearPlan();
  };

  const picked = (id: string | null) => { setTo(id); clearPlan(); if (id) setFocus(id); };

  return (
    <div className="gx">
      <aside className={`gx-panel${sheet ? "" : " shut"}`} aria-label="Plot a route">
        <button type="button" className="gx-handle" aria-expanded={sheet} onClick={() => setSheet((v) => !v)}>
          <span>{here ? `You are at ${here.name}` : "Galaxy map"}</span>
          <span aria-hidden="true">{sheet ? "Hide" : "Show"}</span>
          <span className="sr-only">the route panel</span>
        </button>
        <div className="gx-body">
          {loadError && <p className="error" role="alert">{loadError}</p>}
          {!data && !loadError && <p className="hint">Loading the map.</p>}
          {data && state && (
            <>
              <section aria-labelledby="gx-here-h" className="gx-here">
                <h2 id="gx-here-h" className="gx-h">Where you are</h2>
                {here ? (
                  <>
                    <p className="gx-where"><strong>{here.name}</strong></p>
                    <p className="gx-sub">Square {here.grid}, {here.region}</p>
                  </>
                ) : (
                  <p className="lede">The Games Master has not said where the crew is yet.{data.gm ? " Set it under Games Master tools below." : ""}</p>
                )}
                <p className="gx-sub">{ships.length ? `Ships: ${ships.map((s) => s.name).join(", ")}` : "No ship. You can take a public service."}</p>
              </section>

              {active ? (
                <Journey j={active} ship={ship?.name} pace={pace} gm={data.gm} astro={astro} setAstro={setAstro} act={act} busy={busy} error={error} showOdds={data.gm || state.showOdds} />
              ) : (
                <section aria-labelledby="gx-plan-h">
                  <h2 id="gx-plan-h" className="gx-h">Plot a route</h2>
                  {here ? (
                    <form className="gx-form" hidden={!!result} onSubmit={(e) => { e.preventDefault(); if (to) show(); }}>
                      <fieldset className="gx-fs">
                        <legend>Travel by</legend>
                        {ships.map((s) => (
                          <label key={s.id} className="check gx-radio">
                            <input type="radio" name="how" checked={mode === "ship" && shipId === s.id} onChange={() => { setMode("ship"); setShipId(s.id); clearPlan(); }} />
                            <span>{s.name}<span className="gx-sub"> Hyperdrive class {s.hyperdrive}</span></span>
                          </label>
                        ))}
                        <label className="check gx-radio">
                          <input type="radio" name="how" checked={mode === "service"} onChange={() => { setMode("service"); clearPlan(); }} />
                          <span>Public service<span className="gx-sub"> Catch a shuttle or liner. Wait for each departure.</span></span>
                        </label>
                      </fieldset>
                      <SystemPicker label="Where to" hint="Search by name or grid square, or choose a system on the map." value={to} onChange={picked} exclude={[here.id]} />
                      {stops.length > 0 && (
                        <ul className="gx-stops" aria-label="Stops">
                          {stops.map((s, i) => (
                            <li key={i}>
                              <span>{systemById(s.id)?.name}</span>
                              <label className="gx-stay">Stay <input type="number" min={0} max={60} value={s.days} aria-label={`Days at ${systemById(s.id)?.name}`} onChange={(e) => { const v = Math.max(0, Math.min(60, Number(e.target.value) || 0)); setStops((all) => all.map((x, k) => (k === i ? { ...x, days: v } : x))); clearPlan(); }} /> days</label>
                              <button type="button" className="link-action" onClick={() => { setStops((all) => all.filter((_, k) => k !== i)); clearPlan(); }}>Remove<span className="sr-only"> stop at {systemById(s.id)?.name}</span></button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="gx-links">
                        {addingStop ? (
                          <>Choose the stop on the map. <button type="button" className="link-action" onClick={() => setAddingStop(false)}>Cancel adding a stop</button></>
                        ) : (
                          <button type="button" className="link-action" onClick={() => setAddingStop(true)}>Add a stop</button>
                        )}
                      </p>
                      <label className="check">
                        <input type="checkbox" checked={noMajor} onChange={(e) => { setNoMajor(e.target.checked); clearPlan(); }} />
                        <span>Avoid the major trade routes</span>
                      </label>
                      {error && <p className="error" role="alert">{error}</p>}
                      {!result && <button type="submit" className="btn" disabled={!to || busy}>{busy ? "Working it out" : "Show routes"}</button>}
                    </form>
                  ) : null}

                  {result && (
                    <div className="gx-results">
                      <p className="gx-where"><strong>{here?.name}</strong> to <strong>{systemById(to)?.name}</strong>{stops.length ? ` via ${stops.map((x) => systemById(x.id)?.name).join(", ")}` : ""}</p>
                      <fieldset className="gx-fs">
                        <legend>Choose a route</legend>
                        {result.options.map((o, i) => (
                          <label key={i} className={`gx-opt${i === choice ? " on" : ""}`}>
                            <input type="radio" name="route" checked={i === choice} onChange={() => setChoice(i)} />
                            <span className="gx-opt-body">
                              <strong>{o.preferences.map((p) => PREF_NAME[p]).join(" and ")}</strong>
                              <span className="gx-time">{fmtHours(o.totalWithWaits / pace)}</span>
                              <span className="gx-sub">{o.route.jumps} jumps. {roadsOf(o.route)}.</span>
                              {o.waits && (
                                <span className="gx-sub">
                                  {fmtHours(o.route.totalHours / pace)} in hyperspace, plus about {fmtHours((o.waitHours ?? 0))} waiting for {o.waits.length === 1 ? "the departure" : `${o.waits.length} departures`}.
                                  {" "}{o.waits.map((w) => `${systemById(w.at)?.name}: ${SERVICE_LABEL[w.level].toLowerCase()}`).join("; ")}.
                                </span>
                              )}
                              {!o.waits && <span className="gx-sub">{o.outlook}{o.odds ? ` (${Math.round(o.odds.quiet * 100)}% quiet)` : ""}.</span>}
                              {o.route.stopHours > 0 && <span className="gx-sub">Includes {fmtHours(o.route.stopHours)} at stops.</span>}
                            </span>
                          </label>
                        ))}
                      </fieldset>
                      {error && <p className="error" role="alert">{error}</p>}
                      <button type="button" className="btn" onClick={setCourse} disabled={busy}>Set course</button>
                      <p className="gx-links"><button type="button" className="link-action" onClick={clearPlan}>Change the plan</button></p>
                    </div>
                  )}
                  {!result && lastArrived && <p className="gx-sub">Last trip: {systemById(lastArrived.route.legs[0]?.from)?.name} to {systemById(lastArrived.route.legs[lastArrived.route.legs.length - 1]?.to)?.name}.</p>}
                </section>
              )}
              {data.gm && <GmTools adventureId={adventureId} data={data} reload={load} onFocus={setFocus} />}
            </>
          )}
        </div>
      </aside>
      <MapCanvas pins={pins} routes={routes} locked={locked} onPick={onPick} focus={focus} />
    </div>
  );
}

function Journey({ j, ship, pace, gm, astro, setAstro, act, busy, error, showOdds }: { j: JourneyRow; ship?: string; pace: number; gm: boolean; astro: string; setAstro: (v: string) => void; act: (a: string, extra?: object) => void; busy: boolean; error: string; showOdds: boolean }) {
  const first = j.route.legs[0]?.from;
  const last = j.route.legs[j.route.legs.length - 1]?.to;
  const rolls = rollsFor(j.route);
  const done = j.progress.rolled ?? 0;
  const results = j.progress.results ?? [];
  const wait = Number(j.request.waitHours) || 0;
  const total = (j.route.totalHours + wait + (j.progress.extraHours ?? 0)) / pace;
  const service = j.mode === "service";
  const finished = service || j.progress.event || done >= rolls.length;
  return (
    <section aria-labelledby="gx-trip-h">
      <h2 id="gx-trip-h" className="gx-h">{j.status === "planned" ? "Course set" : j.status === "interrupted" ? "Off course" : "Under way"}</h2>
      <p className="gx-where"><strong>{systemById(first)?.name}</strong> to <strong>{systemById(last)?.name}</strong></p>
      <p className="gx-sub">{service ? "Public service" : ship ?? "Ship"}. {fmtHours(total)}, {j.route.jumps} jumps{wait > 0 ? `, including about ${fmtHours(wait)} waiting` : ""}.</p>

      {results.length > 0 && (
        <ol className="gx-log" aria-label="Hyperspace rolls">
          {results.map((r, i) => (
            <li key={i}>
              <strong>Stretch {r.stretch + 1}: d20 {r.d20}{r.total !== r.d20 ? ` (${r.total})` : ""}</strong>{" "}
              {r.result === "quiet" ? "Quiet." : r.sub ? `${r.sub.title}. ${r.sub.text}` : `${r.result[0].toUpperCase()}${r.result.slice(1)}.`}
            </li>
          ))}
        </ol>
      )}
      {j.progress.extraHours ? <p className="gx-sub">The trip now takes {j.progress.extraHours > 0 ? "longer" : "less time"} because of what happened.</p> : null}
      {j.status === "interrupted" && <p className="gx-sub">The ship is at {systemById(j.progress.at)?.name}. The Games Master can drop it out there, and you can plot a new route from that system.</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {j.status === "planned" && !service && (
        <div className="gx-astro">
          <div className="field">
            <label htmlFor="gx-astro">Astrogation roll</label>
            <p className="hint">One Hero rolls INT (Astrogation) on their sheet, once for the journey. Record what came up.{j.progress.astro ? " Recorded." : ""}</p>
            <select id="gx-astro" value={astro} onChange={(e) => setAstro(e.target.value)}>
              {ASTRO.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </div>
          <p className="gx-links"><button type="button" className="link-action" disabled={busy} onClick={() => act("astro", { kind: astro })}>{j.progress.astro ? "Change the recorded result" : "Record the result"}</button></p>
        </div>
      )}
      {j.status === "planned" && showOdds && !service && <p className="gx-sub">Quiet trip chance shown in the route list when you plan.</p>}

      {gm ? (
        <div className="gx-actions">
          {j.status === "planned" && <button type="button" className="btn" disabled={busy || (!service && !j.progress.astro)} onClick={() => act("depart")}>{service ? "Board the service" : "Confirm departure"}</button>}
          {j.status === "travelling" && !finished && <button type="button" className="btn" disabled={busy} onClick={() => act("roll")}>Roll the d20 for stretch {done + 1} of {rolls.length}</button>}
          {j.status === "travelling" && finished && <button type="button" className="btn" disabled={busy} onClick={() => act("arrive")}>Arrive at {systemById(last)?.name}</button>}
          {j.status === "interrupted" && <button type="button" className="btn" disabled={busy} onClick={() => act("arrive")}>Drop out at {systemById(j.progress.at)?.name}</button>}
          {j.status === "planned" && <p className="gx-links"><button type="button" className="link-action" disabled={busy} onClick={() => act("cancel")}>Cancel this course</button></p>}
        </div>
      ) : (
        <div className="gx-actions">
          {j.status === "planned" && <p className="gx-wait" role="status">Waiting for the Games Master to confirm departure.</p>}
          {j.status === "travelling" && <p className="gx-wait" role="status">{finished ? "Nearly there. The Games Master will bring you in." : "In hyperspace. The Games Master rolls for each stretch."}</p>}
          {j.status === "planned" && <p className="gx-links"><button type="button" className="link-action" disabled={busy} onClick={() => act("cancel")}>Cancel this course</button></p>}
        </div>
      )}
    </section>
  );
}
