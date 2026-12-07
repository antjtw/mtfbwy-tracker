import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { AccountNav } from "@/components/account/AccountNav";
import { GAME_NAME, IS_DEFAULT_NAME, SHORT_DISCLAIMER } from "@/lib/brand";

export const metadata: Metadata = {
  title: `${GAME_NAME} Tracker`,
  description: `Slot tracker for the ${GAME_NAME} RPG`,
  // Not cleared as public yet: see docs/v2/phase-0.md
  robots: { index: false, follow: false },
};

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#12171c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <head>
        <link rel="preload" href="/fonts/ITCSerifGothic-Heavy.ttf" as="font" type="font/ttf" crossOrigin="" />
        <link rel="preload" href="/fonts/FFDINVariable.ttf" as="font" type="font/ttf" crossOrigin="" />
      </head>
      <body>
        <header className="site-header">
          <Link href="/" className="logo" aria-label={`${GAME_NAME} home`}>
            {IS_DEFAULT_NAME ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/logo.svg" alt={GAME_NAME} width={129} height={36} />
            ) : (
              <span className="logo-text">{GAME_NAME}</span>
            )}
          </Link>
          <AccountNav />
        </header>
        {children}
        <footer className="site-footer">
          <p>
            {SHORT_DISCLAIMER} <Link href="/legal">Legal</Link>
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
