import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import "./globals.css";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { GAME_NAME, SHORT_DISCLAIMER } from "@/lib/brand";

export const metadata: Metadata = {
  title: `${GAME_NAME} Tracker`,
  description: `Slot tracker for the ${GAME_NAME} RPG`,
  // Not cleared as public yet: see docs/v2/phase-0.md
  robots: { index: false, follow: false },
};

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

// The header shows who is signed in, so every page is rendered per visitor
export const dynamic = "force-dynamic";

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#12171c" };

/** Pages a signed-in person with no username can still reach: finishing up, signing out, and the plain information pages */
const OPEN_TO_UNFINISHED = ["/welcome", "/auth", "/log-in", "/sign-up", "/forgot-password", "/new-password", "/confirm-email", "/legal"];

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Someone who signed in with Google or Discord and left before choosing a username goes back to finish, wherever they land
  if (accountsConfigured()) {
    const path = (await headers()).get("x-path") ?? "/";
    if (!OPEN_TO_UNFINISHED.some((p) => path === p || path.startsWith(`${p}/`) || path.startsWith(`${p}?`))) {
      const account = await getAccount();
      if (account?.needsUsername) redirect(`/welcome${path !== "/" ? `?next=${encodeURIComponent(path)}` : ""}`);
    }
  }
  return (
    <html lang="en-GB">
      <head>
        <link rel="preload" href="/fonts/ITCSerifGothic-Heavy.ttf" as="font" type="font/ttf" crossOrigin="" />
        <link rel="preload" href="/fonts/FFDINVariable.ttf" as="font" type="font/ttf" crossOrigin="" />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to main content</a>
        <SiteHeader />
        {children}
        <footer className="site-footer">
          <p>
            {SHORT_DISCLAIMER} <Link href="/legal">Legal</Link> · <Link href="/players">Players</Link>
          </p>
          {CONTACT && (
            <p>
              Contact and takedown requests: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
            </p>
          )}
        </footer>
      </body>
    </html>
  );
}
