import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DraftLevelUp } from "@/components/builder/DraftLevelUp";
import { accountsConfigured } from "@/lib/accounts/clients";
import { packsFor } from "@/lib/accounts/packsFor";
import { getAccount } from "@/lib/accounts/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progress your path" };

export default async function DraftLevelUpPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/heroes/new/level-up")}`);
  const [allCards, packs] = await Promise.all([getStore().cards(), packsFor(account.userId)]);
  const cards = allCards.filter((c) => c.sourceType === "path");
  return (
    <main id="main">
      <div className="col wide">
        <div className="builder-col">
          <Suspense>
            <DraftLevelUp userId={account.userId} cards={cards} packs={[...packs]} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
