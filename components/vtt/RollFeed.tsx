"use client";

import { useState } from "react";

/** The floating roll feed: one running thread of rolls, spends and results for the whole adventure. Phase 1 is the shell; entries arrive in a later phase. */
export function RollFeed() {
  const [open, setOpen] = useState(true);
  return (
    <aside className={open ? "roll-feed" : "roll-feed closed"} aria-label="Roll feed">
      <header className="roll-feed-head">
        <h2 className="roll-feed-title">Roll feed</h2>
        <button type="button" className="roll-feed-toggle" aria-expanded={open} aria-controls="roll-feed-log" onClick={() => setOpen((o) => !o)}>
          {open ? "Collapse" : "Expand"}
          <span className="sr-only"> the roll feed</span>
        </button>
      </header>
      <div id="roll-feed-log" className="roll-feed-log" role="log" aria-live="polite" hidden={!open}>
        <p className="hint">Rolls, spends and results will appear here as the game is played.</p>
      </div>
    </aside>
  );
}
