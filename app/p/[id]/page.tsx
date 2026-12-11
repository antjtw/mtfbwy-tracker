import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getRole } from "@/lib/auth";
import { PageHeading } from "@/components/PageHeading";
import { getStore } from "@/lib/store";
import { CURRENT_ADVENTURES, type Character } from "@/lib/types";

export const dynamic = "force-dynamic";

function CharList({ chars }: { chars: Character[] }) {
  return (
    <ul className="list">
      {chars.map((c) => (
        <li key={c.id}>
          {c.tracked ? (
            <Link href={`/c/${c.id}`} className="name">{c.name}</Link>
          ) : (
            <span className="name static">{c.name}</span>
          )}
          {/* One tag per row here: the first adventure listed. The admin view lists every adventure. */}
          {c.adventures[0] && (
            <span className={`tag ${CURRENT_ADVENTURES.includes(c.adventures[0]) ? "gold" : ""}`}>{c.adventures[0]}</span>
          )}
          {c.description && <span className="meta">{c.description}</span>}
          {c.era && <span className="meta">{c.era}</span>}
        </li>
      ))}
    </ul>
  );
}

export const metadata = { title: "Characters" };

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await getRole())) redirect(`/code?next=${encodeURIComponent(`/p/${id}`)}`);

  const store = getStore();
  const [players, chars] = await Promise.all([store.players(), store.characters()]);
  const player = players.find((p) => p.id === id);
  if (!player) notFound();

  const mine = chars.filter((c) => c.player_id === id);
  const first = player.name.split(" ")[0];
  const main = mine.filter((c) => c.is_main);
  const side = mine.filter((c) => !c.is_main);

  return (
    <main id="main">
      <div className="col">
        <PageHeading title="Select a character">
          <p className="lede">Welcome, {first}. You’ve taken your first step into a larger world.</p>
        </PageHeading>
        <p className="new-character"><Link className="btn" href={`/p/${id}/new`}>New character</Link> <Link className="standalone card-link" href="/cards">Browse cards</Link></p>
        {main.length > 0 && (
          <section className="section">
            <h2>Campaign characters</h2>
            <CharList chars={main} />
          </section>
        )}
        {side.length > 0 && (
          <section className="section">
            <h2>Side characters</h2>
            <CharList chars={side} />
          </section>
        )}
        <p className="section"><Link className="standalone" href="/">Back to players</Link></p>
      </div>
    </main>
  );
}
