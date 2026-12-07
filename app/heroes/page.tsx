import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { claimedBy } from "@/lib/accounts/db";
import { getAccount } from "@/lib/accounts/session";
import { getStore } from "@/lib/store";
import type { Character } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Heroes" };

function buildLine(c: Character) {
  const paths = c.paths.map((p) => p.path).join(", ");
  return [c.species, paths].filter(Boolean).join(" · ");
}

export default async function MyHeroesPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/heroes")}`);
  const mine = await claimedBy(account.userId);
  const ids = new Set(mine.map((m) => m.id));
  const chars = (await getStore().characters()).filter((c) => ids.has(c.player_id)).sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
  return (
    <main>
      <div className="col">
        <PageHeading title="My Heroes">
          <p className="lede">{account.profile ? `Welcome, ${account.profile.username}.` : "Welcome back."}</p>
        </PageHeading>
        {chars.length ? (
          <ul className="list">
            {chars.map((c) => (
              <li key={c.id}>
                {c.tracked ? (
                  <Link href={`/c/${c.id}`} className="name">
                    {c.name}
                  </Link>
                ) : (
                  <span className="name static">{c.name}</span>
                )}
                <span className="meta">{buildLine(c)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sub">You haven’t claimed any Heroes yet.</p>
        )}
        <p className="section">
          <Link className="standalone" href="/claim">
            Claim Heroes from the old tracker
          </Link>
        </p>
      </div>
    </main>
  );
}
