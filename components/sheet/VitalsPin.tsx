"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Character } from "@/lib/types";
import { gaugeView, KIND_NAME, stripLabel, type VitalKind } from "@/lib/vitals";
import { VitalGauge } from "./VitalGauge";

/** The strip is 58px high and sticks 8px from the top, with the tab bar 8px under it (gauges spec section 2) */
export const STRIP_HEIGHT = 58;
export const STICK_GAP = 8;
/** Where the tab bar sticks: under the strip */
export const TAB_STICK_TOP = STICK_GAP + STRIP_HEIGHT + STICK_GAP;

/** True once the last of the three gauges has scrolled off the top, until they come back */
export function useGaugesGone(active: boolean) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const row = active ? document.getElementById("vitals-gauges") : null;
    if (!row || typeof IntersectionObserver === "undefined") return setGone(false);
    // The strip covers the top 66px, so the gauges count as gone once they slide under it
    const io = new IntersectionObserver(
      ([e]) => setGone(!e.isIntersecting && e.boundingClientRect.bottom <= (e.rootBounds?.top ?? 0)),
      { rootMargin: `-${STICK_GAP + STRIP_HEIGHT}px 0px 0px 0px` },
    );
    io.observe(row);
    return () => { io.disconnect(); setGone(false); };
  }, [active]);
  return gone;
}

/**
 * Keeps `scroll-padding-top` at the height of the strip and the tab bar while the sheet is open, so a focused item or a scrolled-to
 * panel is never hidden behind them.
 */
export function useStickyPadding(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const set = () => {
      const bar = [...document.querySelectorAll<HTMLElement>(".cs-tabbar-icons, .cs-tabbar-text")].find((b) => b.offsetHeight > 0);
      root.style.scrollPaddingTop = `${TAB_STICK_TOP + (bar?.offsetHeight ?? 48) + STICK_GAP}px`;
    };
    set();
    window.addEventListener("resize", set);
    return () => { window.removeEventListener("resize", set); root.style.scrollPaddingTop = ""; };
  }, [active]);
}

/** Back to the gauges, and focus on the "Vitals" heading */
export function goToVitals() {
  const heading = document.getElementById("vitals-h");
  if (!heading) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const top = heading.getBoundingClientRect().top + window.scrollY - STICK_GAP;
  window.scrollTo({ top: Math.max(0, top), behavior: calm ? "auto" : "smooth" });
  heading.focus({ preventScroll: true });
}

const KINDS: { kind: VitalKind; max: keyof Character; used: keyof Character }[] = [
  { kind: "hp", max: "hp_max", used: "hp_used" },
  { kind: "ar", max: "ar_max", used: "ar_used" },
  { kind: "wp", max: "wp_max", used: "wp_used" },
];

/**
 * The gauges, shrunk. They take over at the top of the screen once the real ones have scrolled away, and pressing them scrolls back.
 * Nothing can be marked from here. It sits in a box with no height so it never pushes the page.
 */
export function VitalsPin({ ch, shown }: { ch: Character; shown: boolean }) {
  return (
    <div className="vpin-wrap">
      <button type="button" className="vpin" data-shown={shown || undefined} aria-label={stripLabel(ch)} tabIndex={shown ? 0 : -1} onClick={goToVitals}>
        {KINDS.map(({ kind, max, used }) => {
          const m = ch[max] as number;
          const u = ch[used] as number;
          const v = gaugeView(kind, m, u);
          const special = v.red || v.none || v.thirdTone === "warning";
          return (
            <span key={kind} className="vpin-item" aria-hidden="true">
              <VitalGauge kind={kind} max={m} used={u} size="mini" />
              <span className="vpin-words">
                <span className="vpin-name">{KIND_NAME[kind]}</span>
                <span className="vpin-of" data-tone={special ? v.thirdTone : undefined}>{special ? v.third : `of ${m}`}</span>
              </span>
            </span>
          );
        })}
        <Icon name="chevron-up" />
      </button>
    </div>
  );
}
