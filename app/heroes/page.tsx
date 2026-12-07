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
  const heroes = await ownedHeroStore(account.userId).list();
  return (
    <main>
      <div className="col">
        <PageHeading title="My Heroes">
          <p className="lede">{heroes.length ? "Your Heroes, ready for the next adventure." : "No Heroes yet. Every story starts somewhere."}</p>
        </PageHeading>
        {heroes.length > 0 && (
          <ul className="list">
            {heroes.map((h) => (
              <li key={h.id}>
                <Link href={`/c/${h.id}`} className="name">
                  {h.name}
                </Link>
                <span className="meta">{h.description || "Not finished yet"}</span>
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
