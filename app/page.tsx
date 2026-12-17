import Image from "next/image";
import Link from "next/link";
import { accountsConfigured } from "@/lib/accounts/clients";
import { ownedHeroStore } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home" };

/** Placeholder home page: the same for everyone, with a welcome strip when you're signed in. Images and richer content come later. */
export default async function HomePage() {
  const configured = accountsConfigured();
  const account = configured ? await getAccount() : null;
  let heroCount: number | null = null;
  if (account) {
    try {
      heroCount = (await ownedHeroStore(account.userId).list()).length;
    } catch {
      /* the Heroes table isn't set up yet: no count */
    }
  }
  const username = account ? (account.profile?.username ?? account.email) : null;

  return (
    <main id="main">
      <div className="home">
        <section className="home-hero">
          <p className="eyebrow" aria-hidden="true">{username ? "Welcome back" : "Begin your adventures"}</p>
          <h1>{username ? `Welcome back, ${username}` : "Begin your adventures"}</h1>
          <p className="lede">{username ? "A long time ago in a galaxy far, far away…." : "A free, fan-made tabletop role-playing game for the Star Wars galaxy."}</p>
          {!account && configured && (
            <div className="cta-row">
              <Link className="btn" href="/sign-up">Sign up</Link>
              <Link className="btn quiet" href="/log-in">Log in</Link>
            </div>
          )}
        </section>

        {account && (
          <section className="tiles" aria-label="Your pages">
            <Link href="/heroes" className="tile">
              <strong>Heroes</strong>
              <span>{heroCount === null ? "Build and play your Heroes." : heroCount === 0 ? "You haven’t made a Hero yet." : `${heroCount} ${heroCount === 1 ? "Hero" : "Heroes"} ready to play.`}</span>
              <span className="go">{heroCount === 0 ? "Create a Hero" : "Open my Heroes"}</span>
            </Link>
            <Link href="/adventure-groups" className="tile">
              <strong>Groups</strong>
              <span>Gather your players and run your adventures.</span>
              <span className="go">Open my groups</span>
            </Link>
          </section>
        )}

        <section className="features" aria-label="What you can do here">
          <Link href="/heroes" className="feature">
            <div className="feature-image">
              <Image src="/home/build-your-hero.webp" alt="" width={1200} height={675} sizes="(max-width: 768px) 100vw, 344px" priority />
            </div>
            <h2>Build your Hero</h2>
            <p>Pick a species, an origin, a path and a career, then take your Hero to the table.</p>
          </Link>
          <Link href="/adventure-groups" className="feature">
            <div className="feature-image">
              <Image src="/home/gather-your-crew.webp" alt="" width={800} height={450} sizes="(max-width: 768px) 100vw, 344px" />
            </div>
            <h2>Gather your crew</h2>
            <p>Join an adventure group, roll the Dyad together and watch the story unfold.</p>
          </Link>
          <Link href="/rules" className="feature">
            <div className="feature-image">
              <Image src="/home/learn-the-rules.webp" alt="" width={1200} height={675} sizes="(max-width: 768px) 100vw, 344px" />
            </div>
            <h2>Learn the rules</h2>
            <p>The full rulebook, searchable and always to hand.</p>
          </Link>
        </section>
      </div>
    </main>
  );
}
