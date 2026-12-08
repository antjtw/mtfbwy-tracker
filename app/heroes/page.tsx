import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { ownedHeroStore } from "@/lib/accounts/heroStore";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Heroes" };

export default async function MyHeroesPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/heroes")}`);
  let heroes: Awaited<ReturnType<ReturnType<typeof ownedHeroStore>["list"]>> = [];
  let setupNeeded = false;
  try {
    heroes = await ownedHeroStore(account.userId).list();
  } catch (e) {
    // 42P01: the Heroes table isn't there yet because "Update the database" hasn't been pressed since it was added
    setupNeeded = (e as { code?: string }).code === "42P01";
    console.error("hero list failed", (e as Error).message);
    if (!setupNeeded) throw e;
  }
  return (
    <main>
      <div className="col two-thirds">
        <PageHeading title="My Heroes">
          <p className="lede">{heroes.length ? "Your Heroes, ready for the next adventure." : "No Heroes yet. Every story starts somewhere."}</p>
        </PageHeading>
        {setupNeeded && (
          <p className="sub" role="alert">
            Heroes aren’t switched on yet. The GM needs to press Update the database on the set-up page first.
          </p>
        )}
        {heroes.length > 0 && (
          <ul className="hero-grid">
            {heroes.map((h) => (
              <li key={h.id}>
                <Link href={`/c/${h.id}`} className="hero-card">
                  <strong>{h.name}</strong>
                  <span className="hero-card-summary">{h.description || "Not finished yet"}</span>
                  <span className="go">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="actions-only">
          <Link className="btn" href="/heroes/new">
            Create a Hero
          </Link>
        </div>
      </div>
    </main>
  );
}
