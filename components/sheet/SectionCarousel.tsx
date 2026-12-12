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

/**
 * The 48 px header of the small-screen sheet: the open section's icon and title, a quiet four-part overview mark (there is
 * no overview screen, so it does nothing), and the arrow that steps to the next section and round again.
 * It is hidden by the stylesheet on large screens.
 */
export function SectionHeader({ active, onNext }: { active: SectionKey; onNext: () => void }) {
  const current = SECTIONS.find((s) => s.key === active)!;
  const next = SECTIONS.find((s) => s.key === nextSection(active))!;
  return (
    <div className="cs-carousel-head">
      <div className="cs-carousel-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/sheet-icons/${current.key}.svg`} alt="" width={24} height={24} />
        <h2 aria-live="polite">{current.title}</h2>
      </div>
      <span className="cs-carousel-overview" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <g stroke="currentColor" strokeWidth="1.235">
            <rect x="5.6" y="5.6" width="5.2" height="5.2" rx="2" />
            <rect x="13.2" y="5.6" width="5.2" height="5.2" rx="2" opacity=".3" />
            <rect x="5.6" y="13.2" width="5.2" height="5.2" rx="2" opacity=".3" />
            <rect x="13.2" y="13.2" width="5.2" height="5.2" rx="2" />
          </g>
        </svg>
      </span>
      <button type="button" className="cs-carousel-next" onClick={onNext} aria-label={`Next section: ${next.title}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sheet-icons/next.svg" alt="" width={24} height={24} />
      </button>
    </div>
  );
}
