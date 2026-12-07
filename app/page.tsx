import Link from "next/link";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { ownedHeroStore } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";
import { getRole } from "@/lib/auth";
import { getStore } from "@/lib/store";
import type { Character, Player, PlayerStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS: Record<PlayerStatus, { label: string; gold: boolean }> = {
  active: { label: "Active", gold: true },
  partial: { label: "Partially active", gold: false },
  inactive: { label: "Inactive", gold: false },
};

function PlayerList({ players, chars, signedIn }: { players: Player[]; chars: Character[]; signedIn: boolean }) {
  const sorted = [...players].sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
  return (
    <ul className="list">
      {sorted.map((p) => {
        const names = chars.filter((c) => c.player_id === p.id && c.is_main).map((c) => c.name);
        const shown = names.slice(0, 4);
        const more = names.length > shown.length;
        return (
          <li key={p.id}>
            <Link href={signedIn ? `/p/${p.id}` : `/code?next=${encodeURIComponent(`/p/${p.id}`)}`} className="name">
              {p.name}
            </Link>
            <span className={`tag ${STATUS[p.status].gold ? "gold" : ""}`}>{STATUS[p.status].label}</span>
            <span className="meta">{shown.join(", ")}{more ? " and more" : ""}</span>
          </li>
        );
      })}
    </ul>
  );
}

async function LegacyHome() {
  const store = getStore();
  const [players, chars, role] = await Promise.all([store.players(), store.characters(), getRole()]);
  return (
    <main>
      <div className="col">
        <PageHeading title="The Nexuverse">
          <p className="lede">A multi-campaign story, spanning 200 years in a galaxy far, far away….</p>
        </PageHeading>

        <section className="section">
          <h2>Main players</h2>
          <PlayerList players={players.filter((p) => !p.is_guest)} chars={chars} signedIn={!!role} />
        </section>
        <section className="section">
          <h2>Guest players</h2>
          <PlayerList players={players.filter((p) => p.is_guest)} chars={chars} signedIn={!!role} />
        </section>
        <p className="section">
          <Link className="standalone" href={role === "gm" ? "/admin" : `/code?admin=1&next=${encodeURIComponent("/admin")}`}>Games Master dashboard</Link>
        </p>
      </div>
    </main>
  );
}

async function Dashboard({ username, userId }: { username: string; userId: string }) {
  let count: number | null = null;
  try {
    count = (await ownedHeroStore(userId).list()).length;
  } catch {
    /* the Heroes table isn't set up yet: the tile just doesn't show a count */
  }
  return (
    <main>
      <div className="col dash">
        <PageHeading title={`Welcome back, ${username}`} eyebrow="Welcome back">
          <p className="lede">A long time ago in a galaxy far, far away….</p>
        </PageHeading>
        <div className="tiles">
          <Link href="/heroes" className="tile">
            <strong>Heroes</strong>
            <span>{count === null ? "Build and play your Heroes." : count === 0 ? "You haven’t made a Hero yet." : `${count} ${count === 1 ? "Hero" : "Heroes"} ready to play.`}</span>
            <span className="go">{count === 0 ? "Create a Hero" : "Open my Heroes"}</span>
          </Link>
          <Link href="/adventure-groups" className="tile">
            <strong>Adventure groups</strong>
            <span>Join your table and roll together.</span>
            <span className="go">Coming soon</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

/** Signed in with an account: the dashboard. Otherwise the existing home (the passcode players list) as before. */
export default async function Home() {
  if (accountsConfigured()) {
    const account = await getAccount();
    if (account) return <Dashboard username={account.profile?.username ?? account.email} userId={account.userId} />;
  }
  return LegacyHome();
}
