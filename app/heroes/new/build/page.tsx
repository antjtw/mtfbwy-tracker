import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Builder } from "@/components/builder/Builder";
import { accountsConfigured } from "@/lib/accounts/clients";
import { packsFor } from "@/lib/accounts/packsFor";
import { getAccount } from "@/lib/accounts/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create a Hero" };

export default async function NewHeroPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/heroes/new/build")}`);
  const [cards, packs] = await Promise.all([getStore().cards(), packsFor(account.userId)]);
  return (
    <main id="main">
      <div className="col wide">
        <div className="builder-col">
          <Suspense>
            <Builder cards={cards.filter((c) => c.tier === 0)} playerId={account.userId} playerName={account.profile?.username ?? ""} adventures={[]} mine packs={[...packs]} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
