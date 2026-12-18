"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useMapScale } from "@/components/vtt/MapViewer";
import { CONDITIONS, cleanConditions, conditionDef, listConditions, overlaysFor, showsArrow } from "@/lib/vtt/conditions";
import { sizePx, TOKEN_SIZES, type TokenSize } from "@/lib/vtt/sizes";
import { ringColour } from "@/lib/vtt/tokenColours";

export interface TokenView {
  id: string;
  kind: "hero" | "marker";
  label: string;
  colour: string;
  portrait: string | null;
  size: TokenSize;
  x: number;
  y: number;
  conditions: string[];
  facing: number;
  number: number | null;
  canMove: boolean;
}

export type MoveFn = (id: string, x: number, y: number, commit?: boolean) => void;
export type LookPatch = { conditions?: string[]; facing?: number; numbered?: boolean; size?: TokenSize };
export type LookFn = (id: string, patch: LookPatch, commit?: boolean) => void;
export type MenuFn = (id: string, at: { x: number; y: number }) => void;

export const initials = (label: string) =>
  label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

const TURN = 45;

/** Round tokens drawn on the map. Drag one, or focus it and use the arrow keys (a step is one square). `size` is the diameter in map pixels. */
export function TokenLayer({ tokens, step, onMove, onLook, onMenu }: { tokens: TokenView[]; step: number; onMove: MoveFn; onLook?: LookFn; onMenu?: MenuFn }) {
  return (
    <>
      {tokens.map((t) => (
        <Token key={t.id} token={t} step={step} onMove={onMove} onLook={onLook} onMenu={onMenu} />
      ))}
    </>
  );
}

/** What a token looks like: the character's ring and portrait, any overlays from its conditions, the direction arrow, a chip per condition, and the number */
function Token({ token: t, step, onMove, onLook, onMenu }: { token: TokenView; step: number; onMove: MoveFn; onLook?: LookFn; onMenu?: MenuFn }) {
  const scale = useMapScale();
  const size = sizePx(t.size);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const ring = t.kind === "hero" ? ringColour(t.label) : t.colour;
  const k = size / 48; // the designs are drawn at 48px
  const inner = 1.5 * k;
  const overlays = overlaysFor(t.conditions);
  const showArrow = showsArrow(t.conditions);

  const summary = [t.label, t.number !== null ? `number ${t.number}` : "", listConditions(t.conditions)].filter(Boolean).join(", ");

  // The knob you drag to turn the token: a little outside the rim, at the end of the arrow
  const knob = 28 / scale;
  const gap = 6 / scale;
  const angleOf = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const deg = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
    const a = (deg + 360) % 360;
    return Math.round(e.shiftKey ? Math.round(a / 15) * 15 : a) % 360;
  };

  return (
    <div
      ref={box}
      className={`map-token${t.canMove ? " can-move" : ""}${dragging ? " dragging" : ""}${rotating ? " rotating" : ""}`}
      style={{ left: t.x - size / 2, top: t.y - size / 2, width: size, height: size }}
      role={t.canMove ? "button" : "img"}
      tabIndex={t.canMove ? 0 : -1}
      aria-haspopup={onMenu ? "dialog" : undefined}
      aria-label={t.canMove ? `${summary}. Drag or use the arrow keys to move. Press Enter for options.` : summary}
      onContextMenu={(e) => {
        if (!onMenu) return;
        e.preventDefault();
        e.stopPropagation();
        onMenu(t.id, { x: e.clientX, y: e.clientY });
      }}
      onPointerDown={(e) => {
        if (e.button === 2) {
          e.stopPropagation();
          return;
        }
        if (!t.canMove) return; // not yours: the drag pans the map instead
        e.stopPropagation(); // yours: it moves the token, not the map
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { px: e.clientX, py: e.clientY, x: t.x, y: t.y, moved: false };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.moved = true;
        onMove(t.id, d.x + (e.clientX - d.px) / scale, d.y + (e.clientY - d.py) / scale);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        setDragging(false);
        if (d?.moved) onMove(t.id, d.x + (e.clientX - d.px) / scale, d.y + (e.clientY - d.py) / scale, true);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
      }}
      onKeyDown={(e) => {
        if (!t.canMove) return;
        if (e.key === "Enter" && onMenu) {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(t.id, { x: r.right, y: r.top });
          return;
        }
        if ((e.key === "[" || e.key === "]") && onLook) {
          e.preventDefault();
          onLook(t.id, { facing: t.facing + (e.key === "]" ? TURN : -TURN) });
          return;
        }
        const d = e.key === "ArrowLeft" ? [-step, 0] : e.key === "ArrowRight" ? [step, 0] : e.key === "ArrowUp" ? [0, -step] : e.key === "ArrowDown" ? [0, step] : null;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        onMove(t.id, t.x + d[0], t.y + d[1], true);
      }}
    >
      <div className="mt-body" style={{ transform: `rotate(${t.facing}deg)` }}>
      <div className="mt-face" style={{ borderColor: ring, borderWidth: inner, background: t.kind === "marker" ? t.colour : undefined }}>
        {t.kind === "hero" && t.portrait && !imgFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.portrait} alt="" draggable={false} onError={() => setImgFailed(true)} />
        ) : (
          <span className="mt-initials" style={{ fontSize: size * 0.38 }} aria-hidden="true">
            {initials(t.label)}
          </span>
        )}
      </div>

      {/* Overlays sit on the portrait, inside the ring */}
      {overlays.includes("hologram") ? <Overlay inset={inner} src="/tokens/overlay-hologram.svg" /> : null}
      {overlays.includes("dying") ? <Overlay inset={inner} src="/tokens/overlay-dying.svg" /> : null}
      {overlays.includes("destroyed") ? (
        <>
          <Overlay inset={inner} src="/tokens/overlay-destroyed-tint.svg" blend />
          <Overlay inset={inner} src="/tokens/overlay-destroyed.svg" />
        </>
      ) : null}
      {overlays.includes("ignited") ? <Overlay inset={inner} src="/tokens/overlay-ignited.png" /> : null}

      {showArrow ? (
        <div className="mt-facing" aria-hidden="true">
          <span className="mt-arrow" style={{ background: ring }} />
        </div>
      ) : null}

      </div>

      {t.conditions.length > 0 ? <ConditionArc size={size} conditions={t.conditions} /> : null}

      {t.number !== null ? (
        <span className="mt-number" style={{ fontSize: Math.max(12, size * 0.3), minWidth: size * 0.4 }} aria-hidden="true">
          {t.number}
        </span>
      ) : null}
      <span className="map-token-plate" style={{ top: size + 4 }} aria-hidden="true">
        <span className="map-token-name" style={{ fontSize: Math.min(16, Math.max(12, size * 0.22)) }}>{t.label}</span>
        {t.conditions.length > 0 ? <span className="map-token-conditions">{listConditionNames(t.conditions)}</span> : null}
      </span>

      {t.canMove && onLook ? (
        <div className="mt-rotate" style={{ transform: `rotate(${t.facing}deg)` }}>
          <div
            className="mt-rotate-handle"
            style={{ width: knob, height: knob + gap, left: `calc(50% - ${knob / 2}px)`, top: -(knob + gap) }}
            title="Drag to turn. Hold Shift to snap. Double-click to face up."
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              setRotating(true);
            }}
            onPointerMove={(e) => {
              if (rotating) onLook(t.id, { facing: angleOf(e) }, false);
            }}
            onPointerUp={(e) => {
              if (!rotating) return;
              setRotating(false);
              onLook(t.id, { facing: angleOf(e) }, true);
            }}
            onPointerCancel={() => setRotating(false)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onLook(t.id, { facing: 0 });
            }}
          >
            <span className="mt-rotate-knob" style={{ width: knob * 0.64, height: knob * 0.64, borderWidth: Math.max(1, 2 / scale) }} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

const listConditionNames = (conditions: string[]) => conditions.map((c) => conditionDef(c)?.label).filter(Boolean).join(" · ");

/**
 * Text curved round the outside of the token, as in the Figma rings: one condition shows its name, two or more show a count ("3 conditions").
 * It sits over the top of the token and stays upright when the token turns. The full list is on the name plate when the token is hovered or focused.
 */
function ConditionArc({ size, conditions }: { size: number; conditions: string[] }) {
  const id = useId().replace(/:/g, "");
  const text = (conditions.length === 1 ? (conditionDef(conditions[0])?.label ?? "") : `${conditions.length} conditions`).toUpperCase();
  const c = size / 2;
  const fs = Math.max(8, size * 0.16);
  const r = c + Math.max(3, size * 0.06); // the baseline: letters stand outwards from here
  const span = 160;
  const arcLength = r * ((span * Math.PI) / 180);
  const natural = text.length * fs * 0.72;
  const fit = natural > arcLength * 0.95 ? arcLength * 0.95 : undefined;
  const point = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(c + r * Math.sin(a)).toFixed(2)} ${(c - r * Math.cos(a)).toFixed(2)}`;
  };
  // One clockwise arc over the top of the token, so the letters read left to right and stay clear of the name plate underneath
  const d = `M ${point(-span / 2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${point(span / 2)}`;
  return (
    <svg className="mt-arc" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <defs>
        <path id={`${id}a`} d={d} />
      </defs>
      <text fontSize={fs} textAnchor="middle" letterSpacing={fs * 0.08}>
        <textPath href={`#${id}a`} startOffset="50%" textLength={fit} lengthAdjust="spacingAndGlyphs">
          {text}
        </textPath>
      </text>
    </svg>
  );
}

function Overlay({ inset, src, blend }: { inset: number; src: string; blend?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="mt-overlay" src={src} alt="" draggable={false} style={{ left: inset, top: inset, width: `calc(100% - ${inset * 2}px)`, height: `calc(100% - ${inset * 2}px)`, mixBlendMode: blend ? "color" : undefined }} />
  );
}

const clamp = (n: number) => Math.min(20000, Math.max(0, Math.round(n * 10) / 10));

/**
 * Token state shared by the player view and the scene editor. Changes are optimistic: the token follows the pointer at once and is saved when released,
 * and for a few seconds afterwards a refresh from the server won't pull it back to how it was.
 */
export function useTokens(adventureId: string) {
  const [tokens, setTokens] = useState<TokenView[]>([]);
  const pending = useRef(new Map<string, { x: number; y: number; at: number }>());
  const pendingLook = useRef(new Map<string, { patch: Partial<TokenView>; at: number }>());

  const receive = useCallback((incoming: TokenView[]) => {
    const now = Date.now();
    const merged = incoming.map((t) => {
      let out = t;
      const p = pending.current.get(t.id);
      if (p) {
        if (now - p.at > 5000) pending.current.delete(t.id);
        else out = { ...out, x: p.x, y: p.y };
      }
      const l = pendingLook.current.get(t.id);
      if (l) {
        if (now - l.at > 5000) pendingLook.current.delete(t.id);
        else out = { ...out, ...l.patch };
      }
      return out;
    });
    setTokens((cur) => (JSON.stringify(cur) === JSON.stringify(merged) ? cur : merged));
  }, []);

  const send = useCallback(
    (id: string, body: Record<string, unknown>) => {
      fetch(`/api/adventures/${adventureId}/tokens/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => undefined);
    },
    [adventureId],
  );

  const move = useCallback<MoveFn>(
    (id, rx, ry, commit) => {
      const x = clamp(rx);
      const y = clamp(ry);
      pending.current.set(id, { x, y, at: Date.now() });
      setTokens((cur) => cur.map((t) => (t.id === id ? { ...t, x, y } : t)));
      if (commit) send(id, { x, y });
    },
    [send],
  );

  const latest = useRef<TokenView[]>([]);
  latest.current = tokens;

  const look = useCallback<LookFn>(
    (id, patch, commit = true) => {
      const t = latest.current.find((o) => o.id === id);
      if (!t) return;
      const view: Partial<TokenView> = {};
      if (patch.conditions !== undefined) view.conditions = patch.conditions;
      if (patch.size !== undefined) view.size = patch.size;
      if (patch.facing !== undefined) view.facing = ((Math.round(patch.facing) % 360) + 360) % 360;
      if (patch.numbered === false) view.number = null;
      if (patch.numbered === true && t.number === null) {
        view.number = Math.max(0, ...latest.current.filter((o) => o.label === t.label && o.number !== null).map((o) => o.number as number)) + 1;
      }
      setTokens((cur) => cur.map((o) => (o.id === id ? { ...o, ...view } : o)));
      pendingLook.current.set(id, { patch: view, at: Date.now() });
      if (commit) send(id, patch);
    },
    [send],
  );

  return { tokens, receive, move, look };
}

/** The Games Master's right-click list, like picking a variant in FigJam: a condition, numbers on or off, and which way the token faces. Players get only the facing for their own Hero. */
export function TokenMenu({ token, at, gm, onLook, onClose }: { token: TokenView; at: { x: number; y: number }; gm: boolean; onLook: LookFn; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(at);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(at.x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(at.y, window.innerHeight - r.height - 8)) });
    el.querySelector<HTMLElement>("input:checked, button")?.focus();
  }, [at]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="token-menu-shade" onPointerDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div ref={box} className="token-menu" style={{ left: pos.x, top: pos.y }} role="dialog" aria-label={`Options for ${token.label}`}>
        <p className="token-menu-title">{token.label}{token.number !== null ? ` ${token.number}` : ""}</p>
        {gm ? (
          <fieldset className="token-menu-group token-menu-conditions">
            <legend>Conditions</legend>
            {CONDITIONS.map((c) => (
              <label key={c.key} className="token-menu-row">
                <input
                  type="checkbox"
                  checked={token.conditions.includes(c.key)}
                  onChange={(e) => onLook(token.id, { conditions: cleanConditions(e.target.checked ? [...token.conditions, c.key] : token.conditions.filter((k) => k !== c.key)) ?? [] })}
                />
                <span>{c.label}</span>
              </label>
            ))}
            {token.conditions.length > 0 ? (
              <button type="button" className="btn quiet token-menu-clear" onClick={() => onLook(token.id, { conditions: [] })}>Clear all</button>
            ) : null}
          </fieldset>
        ) : null}
        {gm ? (
          <fieldset className="token-menu-group token-menu-conditions">
            <legend>Size</legend>
            {TOKEN_SIZES.map((s) => (
              <label key={s.key} className="token-menu-row">
                <input type="radio" name="tm-size" checked={token.size === s.key} onChange={() => onLook(token.id, { size: s.key })} />
                <span>{s.label} ({s.px}px)</span>
              </label>
            ))}
          </fieldset>
        ) : null}
        {gm ? (
          <label className="token-menu-row token-menu-check">
            <input type="checkbox" checked={token.number !== null} onChange={(e) => onLook(token.id, { numbered: e.target.checked })} />
            <span>Show a number{token.number !== null ? ` (${token.number})` : ""}</span>
          </label>
        ) : null}
        <div className="token-menu-group">
          <p className="token-menu-legend">Facing, {token.facing} degrees</p>
          <div className="token-menu-turn">
            <button type="button" className="btn quiet" onClick={() => onLook(token.id, { facing: token.facing - TURN })}>Turn left</button>
            <button type="button" className="btn quiet" onClick={() => onLook(token.id, { facing: token.facing + TURN })}>Turn right</button>
          </div>
        </div>
        <button type="button" className="btn quiet" onClick={onClose}>Close</button>
      </div>
    </>
  );
}

/** The spot where Heroes first appear. The Games Master drags it, or uses the arrow keys when it has focus. */
export function StartPin({ x, y, step, onMove }: { x: number; y: number; step: number; onMove: (x: number, y: number, commit: boolean) => void }) {
  const scale = useMapScale();
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  return (
    <div
      className="start-pin"
      style={{ left: x, top: y }}
      role="button"
      tabIndex={0}
      aria-label="Hero start point. Drag, or use the arrow keys, to move."
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { px: e.clientX, py: e.clientY, x, y };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) onMove(clamp(d.x + (e.clientX - d.px) / scale), clamp(d.y + (e.clientY - d.py) / scale), false);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (d) onMove(clamp(d.x + (e.clientX - d.px) / scale), clamp(d.y + (e.clientY - d.py) / scale), true);
      }}
      onKeyDown={(e) => {
        const d = e.key === "ArrowLeft" ? [-step, 0] : e.key === "ArrowRight" ? [step, 0] : e.key === "ArrowUp" ? [0, -step] : e.key === "ArrowDown" ? [0, step] : null;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        onMove(clamp(x + d[0]), clamp(y + d[1]), true);
      }}
    />
  );
}
