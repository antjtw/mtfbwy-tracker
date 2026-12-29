"use client";

import { useEffect, useState, type ReactNode } from "react";

const TABS = [
  { key: "game", label: "Game" },
  { key: "hero", label: "Hero sheet" },
  { key: "map", label: "Galaxy map" },
] as const;
type Key = (typeof TABS)[number]["key"];

/**
 * The player's game screen: the table, their own Hero sheet and the Galaxy map as three tabs. All three stay mounted, so the scene keeps
 * updating and a sheet keeps its place while another tab is open. The open tab lives in the address (?tab=) so a refresh returns to it.
 */
export function PlayTabs({ game, hero, map, feed }: { game: ReactNode; hero: ReactNode; map: ReactNode; feed: ReactNode }) {
  const [tab, setTab] = useState<Key>("game");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "hero" || t === "map") setTab(t);
  }, []);

  const choose = (k: Key) => {
    setTab(k);
    const url = new URL(window.location.href);
    if (k === "game") url.searchParams.delete("tab");
    else url.searchParams.set("tab", k);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="vtt-play" data-tab={tab}>
      <div className="vtt-play-bar">
        <div className="tab-bar" role="tablist" aria-label="Game screens">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" id={`play-tab-${t.key}`} aria-selected={tab === t.key} aria-controls={`play-panel-${t.key}`} className="tab-item" onClick={() => choose(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div id="play-panel-game" role="tabpanel" aria-labelledby="play-tab-game" hidden={tab !== "game"} className="vtt-play-game">{game}</div>
      <div id="play-panel-hero" role="tabpanel" aria-labelledby="play-tab-hero" hidden={tab !== "hero"} className="vtt-play-hero">{hero}</div>
      <div id="play-panel-map" role="tabpanel" aria-labelledby="play-tab-map" hidden={tab !== "map"} className="vtt-play-map">{map}</div>
      {/* One roll feed for the whole screen: rolls made on the sheet land here too */}
      <div className="vtt-play-feed" hidden={tab === "map"}>{feed}</div>
    </div>
  );
}
