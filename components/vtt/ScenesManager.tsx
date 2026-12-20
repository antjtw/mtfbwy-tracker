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
    <div className="scenes stack">
      {error ? <p className="error" role="alert">{error}</p> : null}
      {scenes.length === 0 ? <p className="note">No scenes yet. Add one, then give it a map.</p> : (
        <ul className="opp-list">
          {scenes.map((s) => (
            <li key={s.id}>
              <div className="opp-row">
                <p className="opp-name">
                  <button type="button" className="link-action scene-open" aria-expanded={editing === s.id} onClick={() => setEditing(editing === s.id ? null : s.id)}>{s.name}<span className="sr-only">{editing === s.id ? ": close the editor" : ": edit this scene"}</span></button>
                  {s.live ? <span className="scene-live"> Live</span> : null}
                </p>
                <p className="opp-links">
                  {s.live ? (
                    <button type="button" className="link-action" disabled={busy} onClick={() => launch(null)}>Clear the screen</button>
                  ) : (
                    <button type="button" className="link-action" disabled={busy || !s.mapUrl} onClick={() => launch(s.id)}>Launch<span className="sr-only"> {s.name} for players</span></button>
                  )}
                </p>
              </div>
              <p className="opp-facts">{s.mapUrl ? "Map set" : "No map yet. Open the scene to add one."}</p>
              {editing === s.id ? (
                <SceneEditor
                  scene={s}
                  adventureId={adventureId}
                  onSaved={replace}
                  onClose={() => setEditing(null)}
                  confirming={confirmDelete === s.id}
                  onAskDelete={() => setConfirmDelete(s.id)}
                  onCancelDelete={() => setConfirmDelete(null)}
                  onDelete={() => remove(s.id)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <form className="opp-block stack" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void add(); }}>
        <div className="field">
          <label htmlFor="scene-name">New scene</label>
          <p className="hint">A name for the place, such as the hangar. You add the map next.</p>
          <input id="scene-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="actions opp-actions"><button type="submit" className="btn" disabled={busy || !name.trim()}>Add scene</button></div>
      </form>
    </div>
  );
}

function SceneEditor({ scene, adventureId, onSaved, onClose, confirming, onAskDelete, onCancelDelete, onDelete }: { scene: Scene; adventureId: string; onSaved: (s: Scene) => void; onClose: () => void; confirming: boolean; onAskDelete: () => void; onCancelDelete: () => void; onDelete: () => void }) {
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

  if (confirming) {
    return (
      <div className="scene-confirm stack" role="alertdialog" aria-labelledby={`rm-${scene.id}`}>
        <h3 id={`rm-${scene.id}`} className="opp-h">Remove {scene.name}?</h3>
        <p className="note">The map and every marker on it are lost. This cannot be undone.</p>
        <div className="actions opp-actions">
          <button type="button" className="btn danger" onClick={onDelete}>Remove {scene.name}</button>
          <button type="button" className="link-action" onClick={onCancelDelete}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="scene-editor">
      <div className="scene-fields">
        <fieldset className="opp-set">
          <legend>Scene</legend>
          <div className="field">
            <label htmlFor={`sn-${scene.id}`}>Name</label>
            <input id={`sn-${scene.id}`} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor={`sm-${scene.id}`}>Map image</label>
            <p className="hint">A PNG, JPEG or WebP image. Large maps are shrunk to fit.</p>
            <input id={`sm-${scene.id}`} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
          </div>
        </fieldset>

        <fieldset className="opp-set">
          <legend>Grid</legend>
          <label className="check"><input type="checkbox" checked={gridOn} onChange={(e) => setGridOn(e.target.checked)} /> <span>Show a grid over the map</span></label>
          {gridOn ? (
            <>
              <div className="field num">
                <label htmlFor={`gs-${scene.id}`}>Square size</label>
                <p className="hint">In pixels on the map, 10 to 400.</p>
                <input id={`gs-${scene.id}`} inputMode="numeric" value={gridSize} onChange={(e) => setGridSize(e.target.value)} aria-invalid={size === null} />
              </div>
              <div className="field num">
                <label htmlFor={`gx-${scene.id}`}>Offset across</label>
                <p className="hint">0 to 400. Line the grid up with the map’s own markers.</p>
                <input id={`gx-${scene.id}`} inputMode="numeric" value={gridX} onChange={(e) => setGridX(e.target.value)} aria-invalid={x === null} />
              </div>
              <div className="field num">
                <label htmlFor={`gy-${scene.id}`}>Offset down</label>
                <input id={`gy-${scene.id}`} inputMode="numeric" value={gridY} onChange={(e) => setGridY(e.target.value)} aria-invalid={y === null} />
              </div>
            </>
          ) : null}
        </fieldset>

        <fieldset className="opp-set">
          <legend>Hero start point</legend>
          <p className="hint">Heroes appear here when the scene opens. Drag the dashed circle on the map.</p>
          {start ? (
            <button type="button" className="link-action" onClick={() => saveStart(null)}>Clear the start point</button>
          ) : (
            <button type="button" className="link-action" disabled={!mapUrl} onClick={() => saveStart({ x: 140, y: 140 })}>Set a start point</button>
          )}
        </fieldset>

        <fieldset className="opp-set">
          <legend>Markers</legend>
          <p className="hint">Round tokens for anything that is not a Hero, such as a droid or a door. Drag them on the preview, or in the game.</p>
          {markerGroups(tokens).length ? (
            <ul className="marker-list">
              {markerGroups(tokens).map((g) => (
                <li key={g.key}>
                  <span className="marker-swatch" style={{ background: g.colour }} aria-hidden="true" />
                  <span>{g.label}{g.ids.length > 1 ? ` × ${g.ids.length}` : ""}</span>
                  {confirmGroup === g.key ? (
                    <>
                      <button type="button" className="btn danger" onClick={() => removeGroup(g.ids)}>Remove {g.ids.length > 1 ? `all ${g.ids.length} ${g.label}` : g.label}</button>
                      <button type="button" className="link-action" onClick={() => setConfirmGroup(null)}>Cancel</button>
                    </>
                  ) : (
                    <button type="button" className="link-action" onClick={() => setConfirmGroup(g.key)}>Remove<span className="sr-only"> {g.label}</span></button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="marker-form" role="group" aria-label="Add a marker">
            <div className="field">
              <label htmlFor={`ml-${scene.id}`}>Name</label>
              <input id={`ml-${scene.id}`} value={markerLabel} maxLength={24} onChange={(e) => setMarkerLabel(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (markerLabel.trim()) void addMarker(); } }} />
            </div>
            <div className="field">
              <label htmlFor={`mc-${scene.id}`}>Colour</label>
              <input id={`mc-${scene.id}`} className="marker-colour" type="color" value={markerColour} onChange={(e) => setMarkerColour(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor={`ms-${scene.id}`}>Size</label>
              <select id={`ms-${scene.id}`} value={markerSize} onChange={(e) => isTokenSize(e.target.value) && setMarkerSize(e.target.value)}>
                {TOKEN_SIZES.map((s) => <option key={s.key} value={s.key}>{s.label} ({s.px}px)</option>)}
              </select>
            </div>
            <div className="field num">
              <label htmlFor={`mq-${scene.id}`}>How many</label>
              <input id={`mq-${scene.id}`} inputMode="numeric" value={markerQty} onChange={(e) => setMarkerQty(e.target.value)} />
            </div>
            <label className="check"><input type="checkbox" checked={markerNumbered} onChange={(e) => setMarkerNumbered(e.target.checked)} /> <span>Number each one</span></label>
            <button type="button" className="link-action" disabled={!markerLabel.trim()} onClick={() => void addMarker()}>Add this marker</button>
          </div>
        </fieldset>

        {menu && tokens.find((t) => t.id === menu.id) ? <TokenMenu token={tokens.find((t) => t.id === menu.id)!} at={menu.at} gm onLook={look} onClose={() => setMenu(null)} /> : null}
        <div className="actions opp-actions">
          <button type="button" className="btn" disabled={busy || !valid} onClick={save}>Save scene</button>
          <button type="button" className="link-action" onClick={onClose}>Close</button>
          <button type="button" className="danger-link" onClick={onAskDelete}>Remove<span className="sr-only"> {scene.name}</span></button>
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
