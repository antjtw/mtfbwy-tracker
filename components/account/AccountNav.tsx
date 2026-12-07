import Link from "next/link";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { LogOutButton } from "./LogOutButton";

/** Right-hand side of the masthead: log in or sign up, or Account and log out. Hidden until accounts are switched on. */
export async function AccountNav() {
  if (!accountsConfigured()) return null;
  const account = await getAccount().catch(() => null);
  if (!account) {
    return (
      <nav className="account-nav" aria-label="Account">
        <Link href="/log-in">
          <span className="wide-only">Log in or sign up</span>
          <span className="narrow-only">Log in</span>
        </Link>
      </nav>
    );
  }
  return (
    <nav className="account-nav many" aria-label="Account">
      <Link href="/heroes">Heroes</Link>
      <Link href="/account">Account</Link>
      <LogOutButton />
    </nav>
  );
}
