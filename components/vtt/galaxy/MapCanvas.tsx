"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import galaxyData from "@/lib/nav/galaxy.json";
import type { Galaxy } from "@/lib/nav/types";

const galaxy = galaxyData as unknown as Galaxy;
const W = galaxy.units.width;
const H = galaxy.units.height;
const SQ = galaxy.units.square;
const byId = new Map(galaxy.systems.map((s) => [s.id, s]));
export const systemById = (id: string | null | undefined) => (id ? byId.get(id) ?? null : null);

/** Systems named when zoomed out: those the major lanes run through, plus the Core */
const majorIds = new Set<string>();
const majorLanes = galaxy.lanes.filter((l) => l.tier === "major");
for (const s of galaxy.systems) {
  for (const l of majorLanes) if (l.path.some(([x, y]) => Math.hypot(x - s.x, y - s.y) < 14)) majorIds.add(s.id);
}

export interface Pin {
  id: string;
  kind: "here" | "to" | "ship" | "stop";
  label: string;
}
export interface Drawn {
  /** System ids along the route, in order */
  points: string[];
  chosen: boolean;
  label: string;
}

const COLS = "ABCDEFGHIJKLMNOPQRSTUVW".split("");
const ROWS = Array.from({ length: 22 }, (_, i) => i + 1);

/**
 * The holographic galaxy map, drawn from the data file. Pan by dragging or with the arrow keys, zoom with the wheel, a pinch or the buttons.
 * Everything here can also be done from the panel, so the map is a view first and a picker second.
 */
export function MapCanvas({ pins, routes, locked, onPick, focus }: { pins: Pin[]; routes: Drawn[]; locked: Set<string>; onPick: (id: string) => void; focus: string | null }) {
  const ref = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, w: W });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; w: number } | null>(null);
  const [aspect, setAspect] = useState(1);

  // Fit to the box
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setAspect(el.clientHeight / Math.max(1, el.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clamp = (v: { x: number; y: number; w: number }) => {
    const w = Math.min(W, Math.max(260, v.w));
    const h = w * aspect;
    return { w, x: Math.min(W - w * 0.15, Math.max(-w * 0.85, v.x)), y: Math.min(H - h * 0.15, Math.max(-h * 0.85, v.y)) };
  };
  const zoomAt = (factor: number, cx?: number, cy?: number) =>
    setView((v) => {
      const h = v.w * aspect;
      const px = cx ?? v.x + v.w / 2;
      const py = cy ?? v.y + h / 2;
      const w = Math.min(W, Math.max(260, v.w * factor));
      const k = w / v.w;
      return clamp({ w, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
    });

  // Centre on a system when asked (where the crew is, or a search result)
  useEffect(() => {
    const s = systemById(focus);
    if (!s) return;
    setView((v) => {
      const w = Math.min(v.w, 1500);
      return clamp({ w, x: s.x - w / 2, y: s.y - (w * aspect) / 2 });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, aspect]);

  // Wheel zoom needs a non-passive listener
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setView((v) => {
        const px = v.x + ((e.clientX - r.left) / r.width) * v.w;
        const py = v.y + ((e.clientY - r.top) / r.height) * v.w * aspect;
        const w = Math.min(W, Math.max(260, v.w * (e.deltaY > 0 ? 1.15 : 1 / 1.15)));
        const k = w / v.w;
        return clamp({ w, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspect]);

  const scale = view.w / (ref.current?.clientWidth || 1000);
  const veryIn = view.w < 800;
  const r = Math.max(2.4, 3.4 * scale * 1.2);

  const visible = useMemo(() => {
    const h = view.w * aspect;
    const pad = 40;
    return galaxy.systems.filter((s) => s.x > view.x - pad && s.x < view.x + view.w + pad && s.y > view.y - pad && s.y < view.y + h + pad);
  }, [view, aspect]);

  const down = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (pointers.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), w: view.w };
      drag.current = null;
    }
  };
  const move = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setView((v) => clamp({ ...v, w: pinch.current!.w * (pinch.current!.d / Math.max(1, d)) }));
      return;
    }
    if (drag.current) {
      const dx = (e.clientX - drag.current.x) * scale;
      const dy = (e.clientY - drag.current.y) * scale;
      setView((v) => clamp({ ...v, x: drag.current!.vx - dx, y: drag.current!.vy - dy }));
    }
  };
  const up = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) drag.current = null;
  };
  const pan = (dx: number, dy: number) => setView((v) => clamp({ ...v, x: v.x + dx * v.w, y: v.y + dy * v.w }));
  const key = (e: React.KeyboardEvent) => {
    const k = e.key;
    if (k === "ArrowLeft") pan(-0.12, 0);
    else if (k === "ArrowRight") pan(0.12, 0);
    else if (k === "ArrowUp") pan(0, -0.12);
    else if (k === "ArrowDown") pan(0, 0.12);
    else if (k === "+" || k === "=") zoomAt(1 / 1.3);
    else if (k === "-") zoomAt(1.3);
    else return;
    e.preventDefault();
  };

  const stroke = Math.max(0.8, 1.2 * scale);
  return (
    <div className="gmap">
      <svg
        ref={ref}
        className="gmap-svg"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.w * aspect}`}
        role="application"
        aria-label="Galaxy map. Use the arrow keys to move and plus and minus to zoom. Everything on the map can also be done from the panel."
        tabIndex={0}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      >
        <rect x={-2000} y={-2000} width={W + 4000} height={H + 4000} className="gmap-bg" />
        {COLS.map((c, i) => <line key={c} x1={i * SQ} y1={0} x2={i * SQ} y2={H} className="gmap-grid" strokeWidth={stroke} />)}
        {ROWS.map((n, i) => <line key={n} x1={0} y1={i * SQ} x2={W} y2={i * SQ} className="gmap-grid" strokeWidth={stroke} />)}
        {view.w < 2600 && COLS.flatMap((c, i) => ROWS.map((n, j) => <text key={c + n} x={i * SQ + 8} y={j * SQ + 22} className="gmap-grid-label" fontSize={Math.max(11, 14 * scale)}>{c}-{n}</text>))}
        {galaxy.lanes.map((l) => (
          <polyline key={l.id} points={l.path.map((p) => p.join(",")).join(" ")} className={`gmap-lane ${l.tier}`} strokeWidth={(l.tier === "major" ? 2.4 : 1.2) * Math.max(1, scale * 1.1)} fill="none" />
        ))}
        {routes.map((rt, i) => (
          <polyline
            key={i}
            points={rt.points.map((id) => { const s = byId.get(id)!; return `${s.x},${s.y}`; }).join(" ")}
            className={`gmap-route ${rt.chosen ? "chosen" : "other"}`}
            strokeWidth={(rt.chosen ? 4 : 2.4) * Math.max(1, scale * 1.2)}
            strokeDasharray={rt.chosen ? undefined : `${10 * Math.max(1, scale)} ${8 * Math.max(1, scale)}`}
            fill="none"
          >
            <title>{rt.label}</title>
          </polyline>
        ))}
        {visible.map((s) => {
          const lockedHere = locked.has(s.id);
          const label = veryIn || (view.w < 1500 && majorIds.has(s.id)) || (view.w < 2600 && majorIds.has(s.id) && s.region !== "Core" && s.region !== "Deep Core");
          return (
            <g key={s.id} className={`gmap-sys${lockedHere ? " locked" : ""}`} onClick={() => onPick(s.id)}>
              <circle cx={s.x} cy={s.y} r={Math.max(r * (majorIds.has(s.id) ? 1.25 : 0.8), 2.2)} className="gmap-dot" />
              <circle cx={s.x} cy={s.y} r={Math.max(r * 2.4, 12)} className="gmap-hit" />
              {label && <text x={s.x + r * 2} y={s.y + r * 0.8} className="gmap-name" fontSize={Math.max(10, 12 * scale * 1.15)}>{s.name}</text>}
            </g>
          );
        })}
        {pins.map((p) => {
          const s = byId.get(p.id);
          if (!s) return null;
          const rr = Math.max(9, 11 * scale * 1.2);
          return (
            <g key={p.kind + p.id} className={`gmap-pin ${p.kind}`} pointerEvents="none">
              {p.kind === "here" && <circle cx={s.x} cy={s.y} r={rr * 1.8} className="gmap-pulse" />}
              <circle cx={s.x} cy={s.y} r={rr} className="gmap-pin-ring" strokeWidth={Math.max(2, 2.5 * scale)} />
              {p.kind === "ship" && <path d={`M${s.x} ${s.y - rr * 0.6} L${s.x + rr * 0.5} ${s.y + rr * 0.5} L${s.x - rr * 0.5} ${s.y + rr * 0.5} Z`} className="gmap-ship" />}
              <text x={s.x + rr * 1.4} y={s.y - rr * 1.1} className="gmap-pin-label" fontSize={Math.max(13, 15 * scale * 1.1)}>{p.label}</text>
            </g>
          );
        })}
      </svg>
      <div className="gmap-zoom">
        <button type="button" onClick={() => zoomAt(1 / 1.5)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoomAt(1.5)} aria-label="Zoom out">&minus;</button>
      </div>
      <p className="gmap-scale"><span style={{ width: `${SQ / scale}px` }} />1 square is 5,000 light-years</p>
    </div>
  );
}
