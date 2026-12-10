"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type NavItem, flatIds, pathTo } from "@/lib/rules/data";

const HEADER_OFFSET = 24; // how far under the top edge a heading counts as "current"

/** The contents tree: the parts of the rulebook, opening to sections and sub-sections as you read or choose. */
export function RulesNav({ nav, current }: { nav: NavItem[]; /** The part this page shows; the other parts link to their own pages */ current?: string }) {
  const ids = useMemo(() => flatIds(current ? nav.filter((n) => n.id === current) : nav), [nav, current]);
  const [active, setActive] = useState<string>(ids[0]);
  const [forced, setForced] = useState<Record<string, boolean>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const ticking = useRef(false);

  const trail = useMemo(() => new Set(pathTo(nav, active) ?? []), [nav, active]);
  const isOpen = (id: string) => forced[id] ?? trail.has(id);

  // Which heading are we on? The last one that has reached the top of the window.
  const measure = useCallback(() => {
    ticking.current = false;
    let current = ids[0];
    for (const id of ids) {
      const el = document.getElementById(`${id}-h`);
      if (!el) continue;
      if (el.getBoundingClientRect().top <= HEADER_OFFSET + 8) current = id;
      else break;
    }
    setActive((prev) => {
      if (prev !== current) {
        try {
          history.replaceState(null, "", `#${current}`);
        } catch {
          /* some browsers limit how often this can be called: the URL just stays where it was */
        }
      }
      return current;
    });
  }, [ids]);

  useEffect(() => {
    const onScroll = () => {
      if (!ticking.current) {
        ticking.current = true;
        requestAnimationFrame(measure);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // Arriving on a #section link: show it in the list straight away
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash && ids.includes(hash)) setActive(hash);
    else measure();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [measure, ids]);

  // Keep the current item in view inside the contents list
  useEffect(() => {
    document.querySelector<HTMLElement>(`[data-nav="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  /** Go to a heading. Sections further down settle as they render, so check again a moment later. */
  const goTo = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    const go = () => document.getElementById(`${id}-h`)?.scrollIntoView({ block: "start" });
    go();
    setTimeout(go, 120);
    setTimeout(go, 400);
    try {
      history.replaceState(null, "", `#${id}`);
    } catch {
      /* ignore */
    }
    setActive(id);
    document.getElementById(`${id}-h`)?.setAttribute("tabindex", "-1");
    document.getElementById(`${id}-h`)?.focus({ preventScroll: true });
  };

  const render = (items: NavItem[], depth = 0) => (
    <ul className={`rules-nav-list depth-${depth}`}>
      {items.map((n) => {
        if (current && depth === 0 && n.id !== current) {
          return (
            <li key={n.id}>
              <div className="rules-nav-row">
                <span className="rules-nav-gap" />
                <a href={`/rules/${n.id}`} className="rules-nav-link">{n.title}</a>
              </div>
            </li>
          );
        }
        const has = n.children.length > 0;
        const open = has && isOpen(n.id);
        return (
          <li key={n.id}>
            <div className="rules-nav-row">
              {has ? (
                <button type="button" className="rules-nav-toggle" aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${n.title}`} onClick={() => setForced((f) => ({ ...f, [n.id]: !open }))}>
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={open ? "open" : ""}>
                    <path d="M7 4l6 6-6 6" />
                  </svg>
                </button>
              ) : (
                <span className="rules-nav-gap" />
              )}
              <a href={`#${n.id}`} data-nav={n.id} className={`rules-nav-link ${active === n.id ? "current" : ""}`} aria-current={active === n.id ? "location" : undefined} onClick={goTo(n.id)}>
                {n.title}
              </a>
            </div>
            {open && render(n.children, depth + 1)}
          </li>
        );
      })}
    </ul>
  );

  return (
    <nav className="rules-nav" aria-label="Rules sections">
      <button type="button" className="rules-nav-menu" aria-expanded={menuOpen} aria-controls="rules-nav-tree" onClick={() => setMenuOpen((o) => !o)}>
        Sections
        <span aria-hidden="true">{menuOpen ? "−" : "+"}</span>
      </button>
      <div id="rules-nav-tree" className={`rules-nav-tree ${menuOpen ? "open" : ""}`}>
        <form action="/rules/search" role="search" className="rules-nav-search">
          <label htmlFor="rules-q" className="sr-only">Search the rules</label>
          <input id="rules-q" name="q" type="search" placeholder="Search the rules" autoComplete="off" />
        </form>
        <p className="rules-nav-extra"><a href="/rules">All rules</a> · <a href="/rules/species">Species guide</a></p>
        <p className="eyebrow" aria-hidden="true">Sections</p>
        <p className="rules-nav-title">Sections</p>
        {render(nav)}
      </div>
    </nav>
  );
}
