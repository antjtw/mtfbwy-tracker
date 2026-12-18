"use client";

import { useCallback, useRef, useState } from "react";
import { useMapScale } from "@/components/vtt/MapViewer";

export interface TokenView {
  id: string;
  kind: "hero" | "marker";
  label: string;
  colour: string;
  portrait: string | null;
  x: number;
  y: number;
  canMove: boolean;
}

export type MoveFn = (id: string, x: number, y: number, commit?: boolean) => void;

export const initials = (label: string) =>
  label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** Round tokens drawn on the map. Drag one, or focus it and use the arrow keys (a step is one square). `size` is the diameter in map pixels. */
export function TokenLayer({ tokens, size, step, onMove }: { tokens: TokenView[]; size: number; step: number; onMove: MoveFn }) {
  return (
    <>
      {tokens.map((t) => (
        <Token key={t.id} token={t} size={size} step={step} onMove={onMove} />
      ))}
    </>
  );
}

function Token({ token: t, size, step, onMove }: { token: TokenView; size: number; step: number; onMove: MoveFn }) {
  const scale = useMapScale();
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const ring = t.kind === "hero" ? "var(--outline-gold, #e8b84a)" : t.colour;

  return (
    <div
      className={`map-token${t.canMove ? " can-move" : ""}${dragging ? " dragging" : ""}`}
      style={{ left: t.x - size / 2, top: t.y - size / 2, width: size, height: size, borderColor: ring, background: t.kind === "marker" ? t.colour : undefined }}
      role={t.canMove ? "button" : "img"}
      tabIndex={t.canMove ? 0 : -1}
      aria-label={t.canMove ? `${t.label}. Drag, or use the arrow keys, to move.` : t.label}
      onPointerDown={(e) => {
        if (!t.canMove) return; // not yours: the drag pans the map instead
        e.stopPropagation(); // yours: it moves the token, not the map
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { px: e.clientX, py: e.clientY, x: t.x, y: t.y };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        onMove(t.id, d.x + (e.clientX - d.px) / scale, d.y + (e.clientY - d.py) / scale);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        setDragging(false);
        if (d) onMove(t.id, d.x + (e.clientX - d.px) / scale, d.y + (e.clientY - d.py) / scale, true);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
      }}
      onKeyDown={(e) => {
        if (!t.canMove) return;
        const d = e.key === "ArrowLeft" ? [-step, 0] : e.key === "ArrowRight" ? [step, 0] : e.key === "ArrowUp" ? [0, -step] : e.key === "ArrowDown" ? [0, step] : null;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        onMove(t.id, t.x + d[0], t.y + d[1], true);
      }}
    >
      {t.kind === "hero" && t.portrait && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.portrait} alt="" draggable={false} onError={() => setImgFailed(true)} />
      ) : (
        <span className="map-token-initials" style={{ fontSize: size * 0.38 }} aria-hidden="true">
          {initials(t.label)}
        </span>
      )}
      <span className="map-token-name" style={{ fontSize: Math.max(12, size * 0.22), top: size + 2 }} aria-hidden="true">
        {t.label}
      </span>
    </div>
  );
}

const clamp = (n: number) => Math.min(20000, Math.max(0, Math.round(n * 10) / 10));

/**
 * Token state shared by the player view and the scene editor. Moving is optimistic: the token follows the pointer at once, the new spot is saved when it is
 * released, and for a few seconds afterwards a refresh from the server won't drag it back to where it was.
 */
export function useTokens(adventureId: string) {
  const [tokens, setTokens] = useState<TokenView[]>([]);
  const pending = useRef(new Map<string, { x: number; y: number; at: number }>());

  const receive = useCallback((incoming: TokenView[]) => {
    const now = Date.now();
    const merged = incoming.map((t) => {
      const p = pending.current.get(t.id);
      if (!p) return t;
      if (now - p.at > 5000) {
        pending.current.delete(t.id);
        return t;
      }
      return { ...t, x: p.x, y: p.y };
    });
    setTokens((cur) => (JSON.stringify(cur) === JSON.stringify(merged) ? cur : merged));
  }, []);

  const move = useCallback<MoveFn>(
    (id, rx, ry, commit) => {
      const x = clamp(rx);
      const y = clamp(ry);
      pending.current.set(id, { x, y, at: Date.now() });
      setTokens((cur) => cur.map((t) => (t.id === id ? { ...t, x, y } : t)));
      if (commit) {
        fetch(`/api/adventures/${adventureId}/tokens/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ x, y }) }).catch(() => undefined);
      }
    },
    [adventureId],
  );

  return { tokens, receive, move };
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
