"use client";

import { useSyncExternalStore } from "react";

/** The six sections of the small-screen hero sheet, in the order the arrow steps through them */
export const SECTIONS = [
  { key: "stats", title: "Stats and bonuses" },
  { key: "slots", title: "Slots" },
  { key: "skills", title: "Skills" },
  { key: "abilities", title: "Abilities" },
  { key: "inventory", title: "Inventory" },
  { key: "notes", title: "Notes" },
  { key: "imagery", title: "Imagery" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];

export const nextSection = (key: SectionKey): SectionKey => SECTIONS[(SECTIONS.findIndex((s) => s.key === key) + 1) % SECTIONS.length].key;

/** The app's small / large boundary: large starts at 769px, so small is 768px and under */
export const SMALL_QUERY = "(max-width: 768px)";

/** True on small screens. The server and the first paint say false; the CSS does the hiding either way, so nothing jumps. */
export function useSmallScreen(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(SMALL_QUERY);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(SMALL_QUERY).matches,
    () => false,
  );
}

/** The picture icon for Imagery, drawn like the others: a thin gold outline on 24 px */
export function SectionIcon({ name }: { name: SectionKey }) {
  if (name === "imagery") {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#E1DFB8" strokeWidth="1.3125" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <rect x="3.75" y="4.5" width="16.5" height="15" rx="1.5" />
        <circle cx="9" cy="9.75" r="1.5" />
        <path d="m3.75 16.5 4.5-4.5 3.75 3.75 2.25-2.25 5.99 5.99" />
      </svg>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/sheet-icons/${name}.svg`} alt="" width={24} height={24} />;
}

/**
 * The 48 px header of the small-screen sheet: the open section's icon and title, the four-part control that opens the overview,
 * and the arrow that steps to the next section and round again. It is hidden by the stylesheet on large screens.
 */
export function SectionHeader({ active, onNext, onOverview }: { active: SectionKey; onNext: () => void; onOverview: () => void }) {
  const current = SECTIONS.find((s) => s.key === active)!;
  return (
    <div className="cs-carousel-head">
      <div className="cs-carousel-title">
        <SectionIcon name={current.key} />
        <h2 aria-live="polite">{current.title}</h2>
      </div>
      <button type="button" className="cs-carousel-overview" onClick={onOverview} aria-label="All sections">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <g stroke="currentColor" strokeWidth="1.235">
            <rect x="5.6" y="5.6" width="5.2" height="5.2" rx="2" />
            <rect x="13.2" y="5.6" width="5.2" height="5.2" rx="2" opacity=".3" />
            <rect x="5.6" y="13.2" width="5.2" height="5.2" rx="2" opacity=".3" />
            <rect x="13.2" y="13.2" width="5.2" height="5.2" rx="2" />
          </g>
        </svg>
      </button>
      <button type="button" className="cs-carousel-next" onClick={onNext} aria-label="Next section">
        <span className="cs-next-glyph" aria-hidden="true" />
      </button>
    </div>
  );
}

/** The mobile dashboard: a vertical list of full-width tiles, one per section, with Breakdown set apart at the end */
export function SectionOverview({ onOpen, onBreakdown, onRest, readOnly = false }: { onOpen: (key: SectionKey) => void; onBreakdown: () => void; onRest: (kind: "short" | "full") => void; readOnly?: boolean }) {
  return (
    <nav className="cs-overview" aria-label="Sections of the hero sheet">
      <h2>Hero sheet</h2>
      <p className="cs-overview-sub">Jump to a section</p>
      <ul>
        {SECTIONS.map((s) => (
          <li key={s.key}>
            <button type="button" className="cs-overview-tile" onClick={() => onOpen(s.key)}>
              <SectionIcon name={s.key} />
              <span>{s.title}</span>
              <Chevron />
            </button>
          </li>
        ))}
      </ul>
      {!readOnly && (
        <ul className="cs-overview-rests">
          {(["short", "full"] as const).map((k) => (
            <li key={k}>
              <button type="button" className="cs-overview-tile" onClick={() => onRest(k)}>
                <span>{k === "short" ? "Short rest" : "Full rest"}</span>
                <Chevron />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="cs-overview-tile cs-overview-breakdown" onClick={onBreakdown}>
        <span>Breakdown</span>
        <Chevron />
      </button>
    </nav>
  );
}

const Chevron = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="m9.5 6 6 6-6 6" />
  </svg>
);
