import Link from "next/link";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { GAME_NAME, IS_DEFAULT_NAME } from "@/lib/brand";
import { MobileMenu, type NavItem } from "./MobileMenu";
import { PhaseBanner } from "./PhaseBanner";

const ITEMS: NavItem[] = [
  { href: "/rules", label: "Rules" },
  { href: "/heroes", label: "Heroes" },
  { href: "/adventure-groups", label: "Adventure groups" },
];

/** Beta banner and masthead, as designed: logo, the main links, and either your username or "Login or sign up" */
export async function SiteHeader() {
  const configured = accountsConfigured();
  const account = configured ? await getAccount() : null;
  const username = account ? (account.profile?.username ?? account.email) : undefined;
  const items = account?.isAdmin ? [...ITEMS, { href: "/admin/users", label: "Admin" }] : ITEMS;
  return (
    <>
      <PhaseBanner />
      <header className="masthead">
        <div className="masthead-inner">
          <Link href="/" className="logo" aria-label={`${GAME_NAME} home`}>
            {IS_DEFAULT_NAME ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/logo.svg" alt={GAME_NAME} width={129} height={36} />
            ) : (
              <span className="logo-text">{GAME_NAME}</span>
            )}
          </Link>
          {configured && (
            <>
              <nav className="main-nav" aria-label="Main">
                {items.map((i) => (
                  <Link key={i.href} href={i.href}>
                    {i.label}
                  </Link>
                ))}
              </nav>
              {account ? (
                <Link href="/account" className="who">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/avatar-placeholder.svg" alt="" width={24} height={24} />
                  <span>{username}</span>
                </Link>
              ) : (
                <Link href="/log-in" className="who">
                  Login or sign up
                </Link>
              )}
              <MobileMenu items={items} signedIn={!!account} username={username} />
            </>
          )}
        </div>
      </header>
    </>
  );
}
