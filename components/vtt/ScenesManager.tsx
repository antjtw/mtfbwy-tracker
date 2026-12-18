"use client";

import { useEffect, useState } from "react";
import { MapViewer } from "@/components/vtt/MapViewer";
import { StartPin, TokenLayer, TokenMenu, useTokens, type TokenView } from "@/components/vtt/Tokens";
import type { Scene } from "@/lib/groups/scenes";
import { GRID_DEFAULT, isTokenSize, TOKEN_SIZES, type TokenSize } from "@/lib/vtt/sizes";

/** Markers with the same name and colour, as one line in the list */
function markerGroups(tokens: TokenView[]) {
  const groups = new Map<string, { key: string; label: string; colour: string; ids: string[] }>();
  for (const t of tokens) {
    if (t.kind !== "marker") continue;
    const key = `${t.label}|${t.colour}`;
    const g = groups.get(key) ?? { key, label: t.label, colour: t.colour, ids: [] };
    g.ids.push(t.id);
    groups.set(key, g);
  }
  return [...groups.values()];
}

const MAX_SIDE = 3200;
const MAX_BYTES = 4_000_000;

/** Shrinks a map in the browser so it fits in one request, trying lower quality until it is small enough */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  for (const q of [0.9, 0.8, 0.7, 0.55]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("too_large");
}

const post = (url: string, body: unknown, method = "POST") => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

/** The Games Master's scenes: add, set the map and grid, launch for players, remove */
export function ScenesManager({ adventureId, initial }: { adventureId: string; initial: Scene[] }) {
  const [scenes, setScenes] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const base = `/api/adventures/${adventureId}`;
  const replace = (s: Scene) => setScenes((all) => all.map((x) => (x.id === s.id ? { ...s, live: x.live } : x)));

  async function guard<T>(fn: () => Promise<T>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  const add = () =>
    guard(async () => {
      const res = await post(`${base}/scenes`, { name });
      if (!res?.ok) return setError("That did not save. Give the scene a name up to 80 characters.");
      const { scene } = (await res.json()) as { scene: Scene };
      setScenes((all) => [...all, scene]);
      setName("");
      setEditing(scene.id);
    });

  const launch = (id: string | null) =>
    guard(async () => {
      const res = await post(`${base}/launch`, { sceneId: id });
      if (!res?.ok) return setError("That did not work. Try again.");
      setScenes((all) => all.map((s) => ({ ...s, live: s.id === id })));
    });

  const remove = (id: string) =>
    guard(async () => {
      const res = await fetch(`${base}/scenes/${id}`, { method: "DELETE" }).catch(() => null);
      if (!res?.ok) return setError("That did not work. Try again.");
      setScenes((all) => all.filter((s) => s.id !== id));
      setConfirmDelete(null);
      if (editing === id) setEditing(null);
    });

  return (
    <div className="scenes">
      <form className="scenes-add" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void add(); }}>
        <label className="dash-label" htmlFor="scene-name">New scene</label>
        <input id="scene-name" className="dash-input scene-name-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="The hangar" />
        <button type="submit" className="btn quiet" disabled={busy || !name.trim()}>Add scene</button>
      </form>
      {error ? <p className="error" role="alert">{error}</p> : null}
      {scenes.length === 0 ? <p className="hint">No scenes yet. Add one, then give it a map.</p> : null}
      <ul className="scene-list">
        {scenes.map((s) => (
          <li key={s.id} className="scene-row">
            <div className="scene-row-head">
              <p className="scene-row-name">{s.name}{s.live ? <span className="scene-live"> Live</span> : null}</p>
              <div className="scene-row-btns">
                {s.live ? (
                  <button type="button" className="btn quiet" disabled={busy} onClick={() => launch(null)}>Clear the screen</button>
                ) : (
                  <button type="button" className="btn quiet" disabled={busy || !s.mapUrl} onClick={() => launch(s.id)}>Launch<span className="sr-only"> {s.name} for players</span></button>
                )}
                <button type="button" className="btn quiet" aria-expanded={editing === s.id} onClick={() => setEditing(editing === s.id ? null : s.id)}>{editing === s.id ? "Close" : "Edit"}<span className="sr-only"> {s.name}</span></button>
              </div>
            </div>
            {!s.mapUrl ? <p className="hint">No map yet. Edit the scene to add one.</p> : null}
            {editing === s.id ? (
              <SceneEditor
                scene={s}
                adventureId={adventureId}
                onSaved={replace}
                confirming={confirmDelete === s.id}
                onAskDelete={() => setConfirmDelete(s.id)}
                onCancelDelete={() => setConfirmDelete(null)}
                onDelete={() => remove(s.id)}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SceneEditor({ scene, adventureId, onSaved, confirming, onAskDelete, onCancelDelete, onDelete }: { scene: Scene; adventureId: string; onSaved: (s: Scene) => void; confirming: boolean; onAskDelete: () => void; onCancelDelete: () => void; onDelete: () => void }) {
  const base = `/api/adventures/${adventureId}/scenes/${scene.id}`;
  const [name, setName] = useState(scene.name);
  const [gridOn, setGridOn] = useState(scene.gridOn);
  const [gridSize, setGridSize] = useState(String(scene.gridSize));
  const [gridX, setGridX] = useState(String(scene.gridX));
  const [gridY, setGridY] = useState(String(scene.gridY));
  const [mapUrl, setMapUrl] = useState(scene.mapUrl);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [start, setStart] = useState<{ x: number; y: number } | null>(scene.startX !== null && scene.startY !== null ? { x: scene.startX, y: scene.startY } : null);
  const { tokens, receive, move, look } = useTokens(adventureId);
  const [menu, setMenu] = useState<{ id: string; at: { x: number; y: number } } | null>(null);
  const [confirmGroup, setConfirmGroup] = useState<string | null>(null);
  const [markerQty, setMarkerQty] = useState("1");
  const [markerNumbered, setMarkerNumbered] = useState(false);
  const [markerSize, setMarkerSize] = useState<TokenSize>("medium");
  const [markerLabel, setMarkerLabel] = useState("");
  const [markerColour, setMarkerColour] = useState("#d84a4a");

  useEffect(() => {
    let live = true;
    fetch(`${base}/tokens`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { tokens: TokenView[] } | null) => live && j && receive(j.tokens))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [base, receive]);

  async function saveStart(next: { x: number; y: number } | null) {
    setStart(next);
    const res = await post(base, { startX: next ? Math.round(next.x) : null, startY: next ? Math.round(next.y) : null }, "PATCH");
    if (res?.ok) onSaved(((await res.json()) as { scene: Scene }).scene);
    else setStatus("The start point did not save.");
  }

  async function addMarker() {
    const qty = Number(markerQty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 100) return setStatus("How many: a whole number from 1 to 100.");
    const res = await post(`${base}/tokens`, { label: markerLabel.trim(), colour: markerColour, quantity: qty, numbered: markerNumbered, size: markerSize });
    if (!res?.ok) return setStatus("That marker did not save. Give it a name up to 24 characters.");
    receive(((await res.json()) as { tokens: TokenView[] }).tokens);
    setMarkerLabel("");
  }

  async function removeGroup(ids: string[]) {
    const results = await Promise.all(ids.map((id) => fetch(`/api/adventures/${adventureId}/tokens/${id}`, { method: "DELETE" }).then((r) => (r.ok ? id : null)).catch(() => null)));
    const gone = new Set(results.filter((r): r is string => r !== null));
    receive(tokens.filter((t) => !gone.has(t.id)));
    setConfirmGroup(null);
    if (gone.size < ids.length) setStatus("Some of those did not remove. Try again.");
  }

  const num = (v: string, min: number, max: number) => {
    const n = Number(v);
    return v.trim() !== "" && Number.isInteger(n) && n >= min && n <= max ? n : null;
  };
  const size = num(gridSize, 10, 400);
  const x = num(gridX, 0, 400);
  const y = num(gridY, 0, 400);
  const valid = name.trim() !== "" && size !== null && x !== null && y !== null;

  async function upload(file: File) {
    setBusy(true);
    setStatus("Uploading the map…");
    try {
      const blob = await shrink(file);
      const res = await fetch(`${base}/map`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
      if (!res.ok) throw new Error(String(res.status));
      const { scene: saved } = (await res.json()) as { scene: Scene };
      setMapUrl(saved.mapUrl);
      onSaved(saved);
      setStatus("Map saved.");
    } catch {
      setStatus("The map did not upload. Use a PNG, JPEG or WebP image and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!valid) return;
    setBusy(true);
    const res = await post(base, { name: name.trim(), gridOn, gridSize: size, gridX: x, gridY: y }, "PATCH");
    setBusy(false);
    if (!res?.ok) return setStatus("That did not save. Check the numbers.");
    const { scene: saved } = (await res.json()) as { scene: Scene };
    onSaved(saved);
    setStatus("Saved.");
  }

  return (
    <div className="scene-editor">
      <div className="scene-fields">
        <label className="dash-label" htmlFor={`sn-${scene.id}`}>Name</label>
        <input id={`sn-${scene.id}`} className="dash-input scene-name-input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        <label className="dash-label" htmlFor={`sm-${scene.id}`}>Map image</label>
        <input id={`sm-${scene.id}`} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
        <label className="toggle-row"><input type="checkbox" checked={gridOn} onChange={(e) => setGridOn(e.target.checked)} /> <span>Show a grid over the map</span></label>
        {gridOn ? (
          <div className="scene-grid-fields">
            <label className="dash-label" htmlFor={`gs-${scene.id}`}>Square size (pixels on the map)</label>
            <input id={`gs-${scene.id}`} className="dash-input" inputMode="numeric" value={gridSize} onChange={(e) => setGridSize(e.target.value)} aria-invalid={size === null} />
            <label className="dash-label" htmlFor={`gx-${scene.id}`}>Offset across</label>
            <input id={`gx-${scene.id}`} className="dash-input" inputMode="numeric" value={gridX} onChange={(e) => setGridX(e.target.value)} aria-invalid={x === null} />
            <label className="dash-label" htmlFor={`gy-${scene.id}`}>Offset down</label>
            <input id={`gy-${scene.id}`} className="dash-input" inputMode="numeric" value={gridY} onChange={(e) => setGridY(e.target.value)} aria-invalid={y === null} />
            <p className="hint">Square size is 10 to 400. Offsets are 0 to 400. Line the grid up with the map’s own markers.</p>
          </div>
        ) : null}
        <p className="dash-label">Hero start point</p>
        <p className="hint">Heroes appear here when the scene opens. Drag the dashed circle on the map.</p>
        <div className="scene-row-btns">
          {start ? (
            <button type="button" className="btn quiet" onClick={() => saveStart(null)}>Clear start point</button>
          ) : (
            <button type="button" className="btn quiet" disabled={!mapUrl} onClick={() => saveStart({ x: 140, y: 140 })}>Set a start point</button>
          )}
        </div>
        <p className="dash-label">Markers</p>
        <p className="hint">Round tokens for anything that is not a Hero, such as a droid or a door. Drag them on the preview, or in the game.</p>
        <form className="scene-row-btns" onSubmit={(e) => { e.preventDefault(); if (markerLabel.trim()) void addMarker(); }}>
          <label className="sr-only" htmlFor={`ml-${scene.id}`}>Marker name</label>
          <input id={`ml-${scene.id}`} className="dash-input" value={markerLabel} maxLength={24} placeholder="Probe droid" onChange={(e) => setMarkerLabel(e.target.value)} />
          <label className="sr-only" htmlFor={`mc-${scene.id}`}>Marker colour</label>
          <input id={`mc-${scene.id}`} type="color" value={markerColour} onChange={(e) => setMarkerColour(e.target.value)} />
          <label className="dash-label" htmlFor={`ms-${scene.id}`}>Size</label>
          <select id={`ms-${scene.id}`} className="dash-input" value={markerSize} onChange={(e) => isTokenSize(e.target.value) && setMarkerSize(e.target.value)}>
            {TOKEN_SIZES.map((s) => <option key={s.key} value={s.key}>{s.label} ({s.px}px)</option>)}
          </select>
          <label className="dash-label" htmlFor={`mq-${scene.id}`}>How many</label>
          <input id={`mq-${scene.id}`} className="dash-input marker-qty" inputMode="numeric" value={markerQty} onChange={(e) => setMarkerQty(e.target.value)} />
          <label className="toggle-row"><input type="checkbox" checked={markerNumbered} onChange={(e) => setMarkerNumbered(e.target.checked)} /> <span>Number each one</span></label>
          <button type="submit" className="btn quiet" disabled={!markerLabel.trim()}>Add</button>
        </form>
        <ul className="marker-list">
          {markerGroups(tokens).map((g) => (
            <li key={g.key}>
              <span className="marker-swatch" style={{ background: g.colour }} aria-hidden="true" /> {g.label}{g.ids.length > 1 ? ` × ${g.ids.length}` : ""}
              {confirmGroup === g.key ? (
                <>
                  <button type="button" className="btn quiet" onClick={() => removeGroup(g.ids)}>Confirm: remove {g.ids.length > 1 ? `all ${g.ids.length}` : "it"}</button>
                  <button type="button" className="btn quiet" onClick={() => setConfirmGroup(null)}>Keep</button>
                </>
              ) : (
                <button type="button" className="btn quiet" onClick={() => setConfirmGroup(g.key)}>Remove<span className="sr-only"> {g.label}</span></button>
              )}
            </li>
          ))}
        </ul>
        {menu && tokens.find((t) => t.id === menu.id) ? <TokenMenu token={tokens.find((t) => t.id === menu.id)!} at={menu.at} gm onLook={look} onClose={() => setMenu(null)} /> : null}
        <div className="scene-row-btns">
          <button type="button" className="btn quiet" disabled={busy || !valid} onClick={save}>Save</button>
          {confirming ? (
            <>
              <button type="button" className="btn quiet" onClick={onDelete}>Confirm: remove this scene</button>
              <button type="button" className="btn quiet" onClick={onCancelDelete}>Keep it</button>
            </>
          ) : (
            <button type="button" className="btn quiet" onClick={onAskDelete}>Remove scene</button>
          )}
        </div>
        <p className="hint" role="status">{status}</p>
      </div>
      <div className="scene-preview">
        {mapUrl ? <MapViewer mapUrl={mapUrl} grid={{ gridOn, gridSize: size ?? GRID_DEFAULT, gridX: x ?? 0, gridY: y ?? 0 }} label={`Preview of ${scene.name}`}>
            <TokenLayer tokens={tokens} step={gridOn ? size ?? GRID_DEFAULT : GRID_DEFAULT} onMove={move} onLook={look} onMenu={(id, at) => setMenu({ id, at })} />
            {start ? <StartPin x={start.x} y={start.y} step={gridOn ? size ?? GRID_DEFAULT : GRID_DEFAULT} onMove={(x, y, commit) => (commit ? void saveStart({ x, y }) : setStart({ x, y }))} /> : null}
          </MapViewer> : <p className="vtt-empty">No map yet</p>}
      </div>
    </div>
  );
}
