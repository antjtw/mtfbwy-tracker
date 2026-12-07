import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Builder } from "@/components/builder/Builder";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create a Hero" };

export default async function NewHeroPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/heroes/new/build")}`);
  const cards = await getStore().cards();
  return (
    <main>
      <div className="col wide">
        <div className="builder-col">
          <Suspense>
            <Builder cards={cards.filter((c) => c.tier === 0)} playerId={account.userId} playerName={account.profile?.username ?? ""} adventures={[]} mine />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
