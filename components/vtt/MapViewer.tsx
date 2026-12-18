"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/** The map's current zoom, so things drawn on it (tokens) can turn screen movement into map pixels */
const ScaleContext = createContext(1);
export const useMapScale = () => useContext(ScaleContext);

export interface MapGrid {
  gridOn: boolean;
  gridSize: number;
  gridX: number;
  gridY: number;
}

interface View {
  scale: number;
  x: number;
  y: number;
}

const MIN = 0.05;
const MAX = 6;

/**
 * A map you can pan and zoom: drag to move, wheel or the buttons to zoom, Fit to see it all. Arrow keys and + / − work when it has focus.
 * The grid is drawn over the map in the map's own pixels, so it zooms with it. `children` are drawn in map pixels too (tokens, later).
 */
export function MapViewer({ mapUrl, grid, label, children }: { mapUrl: string; grid: MapGrid; label: string; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const fitted = useRef(false);
  const img = useRef<HTMLImageElement>(null);

  const fit = useCallback(() => {
    const el = box.current;
    if (!el || !size) return;
    const scale = Math.min(el.clientWidth / size.w, el.clientHeight / size.h, 1);
    setView({ scale, x: (el.clientWidth - size.w * scale) / 2, y: (el.clientHeight - size.h * scale) / 2 });
  }, [size]);

  useEffect(() => {
    fitted.current = false;
    setSize(null);
    // A cached or server-rendered image can finish before onLoad is attached
    const el = img.current;
    if (el?.complete && el.naturalWidth) setSize({ w: el.naturalWidth, h: el.naturalHeight });
  }, [mapUrl]);

  useEffect(() => {
    if (size && !fitted.current) {
      fitted.current = true;
      fit();
    }
  }, [size, fit]);

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const el = box.current;
    if (!el) return;
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    setView((v) => {
      const scale = Math.min(MAX, Math.max(MIN, v.scale * factor));
      const k = scale / v.scale;
      return { scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    });
  }, []);

  // A wheel listener that can stop the page scrolling: React's own wheel handler is passive
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onKey = (e: React.KeyboardEvent) => {
    const step = 48;
    if (e.key === "ArrowLeft") setView((v) => ({ ...v, x: v.x + step }));
    else if (e.key === "ArrowRight") setView((v) => ({ ...v, x: v.x - step }));
    else if (e.key === "ArrowUp") setView((v) => ({ ...v, y: v.y + step }));
    else if (e.key === "ArrowDown") setView((v) => ({ ...v, y: v.y - step }));
    else if (e.key === "+" || e.key === "=") zoomAt(1.25);
    else if (e.key === "-") zoomAt(1 / 1.25);
    else if (e.key === "0") fit();
    else return;
    e.preventDefault();
  };

  return (
    <div className="map-viewer">
      <div
        ref={box}
        className="map-surface"
        tabIndex={0}
        role="application"
        aria-label={`${label}. Drag to move, scroll or use plus and minus to zoom, zero to fit.`}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x;
          const dy = e.clientY - drag.current.y;
          drag.current = { x: e.clientX, y: e.clientY };
          setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="map-layer" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, width: size?.w, height: size?.h }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={img} src={mapUrl} alt="" draggable={false} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
          {grid.gridOn && size ? (
            <svg className="map-grid" width={size.w} height={size.h} aria-hidden="true">
              <defs>
                <pattern id="map-grid-pattern" width={grid.gridSize} height={grid.gridSize} patternUnits="userSpaceOnUse" x={grid.gridX} y={grid.gridY}>
                  <path d={`M ${grid.gridSize} 0 H 0 V ${grid.gridSize}`} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={1.5 / view.scale} />
                </pattern>
              </defs>
              <rect width={size.w} height={size.h} fill="url(#map-grid-pattern)" />
            </svg>
          ) : null}
          <ScaleContext.Provider value={view.scale}>{children}</ScaleContext.Provider>
        </div>
      </div>
      <div className="map-controls" role="group" aria-label="Map view">
        <button type="button" className="map-btn" onClick={() => zoomAt(1.25)} aria-label="Zoom in">+</button>
        <button type="button" className="map-btn" onClick={() => zoomAt(1 / 1.25)} aria-label="Zoom out">−</button>
        <button type="button" className="map-btn map-fit" onClick={fit}>Fit</button>
      </div>
    </div>
  );
}
