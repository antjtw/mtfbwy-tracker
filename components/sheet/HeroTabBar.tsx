"use client";

import { useRef, type KeyboardEvent } from "react";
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
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.key === value);
    const next = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(tabs[next].key);
    refs.current[tabs[next].key]?.focus();
  };
  return (
    <div className={variant === "icons" ? "cs-tabbar cs-tabbar-icons" : "tab-bar tab-bar-hero cs-tabbar cs-tabbar-text"} role="tablist" aria-label="Hero sheet sections" onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const on = value === t.key;
        return (
          <button
            key={t.key}
            ref={(el) => { refs.current[t.key] = el; }}
            id={`${prefix}-${t.key}`}
            type="button"
            role="tab"
            className={variant === "icons" ? "cs-tab" : "tab-item"}
            aria-selected={on}
            aria-controls={`cs-panel-${t.key}`}
            aria-label={variant === "icons" ? t.label : undefined}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.key)}
          >
            {variant === "icons" ? <span className="cs-tab-glyph" aria-hidden="true" style={{ ["--glyph" as string]: `url(/sheet-icons/${t.icon}.svg)` }} /> : t.label}
          </button>
        );
      })}
    </div>
  );
}
