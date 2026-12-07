"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { LogOutButton } from "@/components/account/LogOutButton";

export interface NavItem {
  href: string;
  label: string;
}

/** The phone version of the masthead links: a menu button that opens a list under the bar */
export function MobileMenu({ items, signedIn, username, accounts = true }: { items: NavItem[]; signedIn: boolean; username?: string; accounts?: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="mobile-menu">
      <button type="button" className="menu-button" aria-expanded={open} aria-controls="mobile-menu-panel" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          {open ? <path d="M5 5l14 14M19 5L5 19" stroke="#f5f5f5" strokeWidth="2" strokeLinecap="round" /> : <path d="M3 6h18M3 12h18M3 18h18" stroke="#f5f5f5" strokeWidth="2" strokeLinecap="round" />}
        </svg>
      </button>
      {open && (
        <nav id="mobile-menu-panel" className="menu-panel" aria-label="Main">
          {items.map((i, n) => (
            <Link key={i.href} href={i.href} ref={n === 0 ? first : undefined}>
              {i.label}
            </Link>
          ))}
          {!accounts ? null : signedIn ? (
            <>
              <Link href="/account">{username ? `Account (${username})` : "Account"}</Link>
              <LogOutButton />
            </>
          ) : (
            <Link href="/log-in">Log in or sign up</Link>
          )}
        </nav>
      )}
    </div>
  );
}
