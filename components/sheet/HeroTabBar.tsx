"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { HERO_TABS, LARGE_TABS, type HeroTab } from "./heroTabs";

/**
 * The tab strip of the Hero sheet. On small screens it is six icon-only tabs (Luminous: Tab bar); on large screens it is the four
 * text tabs on the right. Each is a real tablist: arrow keys move and select, Home and End go to the ends, and only the selected
 * tab is in the Tab order. The panels (`cs-panel-<key>`) are in CharacterSheet, which renders each tab's content once.
 */
export function HeroTabBar({ variant, value, onChange }: { variant: "icons" | "text"; value: HeroTab; onChange: (tab: HeroTab) => void }) {
  const tabs = variant === "icons" ? HERO_TABS : LARGE_TABS;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prefix = variant === "icons" ? "cs-tab-i" : "cs-tab-t";
  const strip = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  // The large strip scrolls sideways when the tabs don't fit: keep the chosen tab in view. scrollBy on the strip only, so the page never moves.
  useEffect(() => {
    const box = strip.current, tab = refs.current[value];
    if (variant !== "text" || !box || !tab) return;
    const b = box.getBoundingClientRect(), t = tab.getBoundingClientRect(), pad = 4;
    const by = t.left < b.left + pad ? t.left - b.left - pad : t.right > b.right - pad ? t.right - b.right + pad : 0;
    const still = !mounted.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    mounted.current = true;
    if (by) box.scrollBy({ left: by, behavior: still ? "auto" : "smooth" });
  }, [value, variant]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.key === value);
    const next = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(tabs[next].key);
    refs.current[tabs[next].key]?.focus({ preventScroll: true });
  };
  return (
    <div ref={strip} className={`cs-tabbar cs-tabbar-${variant}`} role="tablist" aria-label="Hero sheet sections" onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const on = value === t.key;
        return (
          <button
            key={t.key}
            ref={(el) => { refs.current[t.key] = el; }}
            id={`${prefix}-${t.key}`}
            type="button"
            role="tab"
            className={variant === "icons" ? "cs-tab" : "cs-tab cs-tab-text"}
            aria-selected={on}
            aria-controls={`cs-panel-${t.key}`}
            aria-label={variant === "icons" ? t.label : undefined}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.key)}
          >
            <span className="cs-tab-glyph" aria-hidden="true" style={{ ["--glyph" as string]: `url(/sheet-icons/${t.icon}.svg)` }} />
            {variant === "text" && t.label}
          </button>
        );
      })}
    </div>
  );
}
