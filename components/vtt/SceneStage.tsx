"use client";

import { useCallback, useEffect, useState } from "react";
import { MapViewer } from "@/components/vtt/MapViewer";
import { TokenLayer, TokenMenu, useTokens, type TokenView } from "@/components/vtt/Tokens";
import { GRID_DEFAULT } from "@/lib/vtt/sizes";

interface LiveScene {
  id: string;
  name: string;
  mapUrl: string | null;
  gridOn: boolean;
  gridSize: number;
  gridX: number;
  gridY: number;
}

/** What players see: the scene the Games Master has launched. It changes under them, without a reload, when the Games Master opens another. */
export function SceneStage({ adventureId }: { adventureId: string }) {
  const [scene, setScene] = useState<LiveScene | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { tokens, receive, move, look } = useTokens(adventureId);
  const [gm, setGm] = useState(false);
  const [menu, setMenu] = useState<{ id: string; at: { x: number; y: number } } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/adventures/${adventureId}/scene`, { cache: "no-store" });
      if (!res.ok) return;
      const { scene: next, tokens: list, gm: isGm } = (await res.json()) as { scene: LiveScene | null; tokens: TokenView[]; gm?: boolean };
      setGm(isGm === true);
      receive(list ?? []);
      setScene((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next));
      setLoaded(true);
    } catch {
      /* keep showing what we have */
    }
  }, [adventureId, receive]);

  useEffect(() => {
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 3000);
    const onVis = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  if (!loaded || !scene || !scene.mapUrl) {
    return (
      <div className="vtt-scene" role="status">
        <p className="vtt-empty">Scene not loaded yet</p>
      </div>
    );
  }
  return (
    <div className="vtt-scene">
      <MapViewer mapUrl={scene.mapUrl} grid={scene} label={`Scene: ${scene.name}`}>
        <TokenLayer tokens={tokens} step={scene.gridOn ? scene.gridSize : GRID_DEFAULT} onMove={move} onLook={look} onMenu={(id, at) => setMenu({ id, at })} />
      </MapViewer>
      {menu && tokens.find((t) => t.id === menu.id)?.canMove ? <TokenMenu token={tokens.find((t) => t.id === menu.id)!} at={menu.at} gm={gm} onLook={look} onClose={() => setMenu(null)} /> : null}
    </div>
  );
}
