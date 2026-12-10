import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DraftLevelUp } from "@/components/builder/DraftLevelUp";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progress your path" };

export default async function DraftLevelUpPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/heroes/new/level-up")}`);
  const cards = (await getStore().cards()).filter((c) => c.sourceType === "path");
  return (
    <main>
      <div className="col wide">
        <div className="builder-col">
          <Suspense>
            <DraftLevelUp userId={account.userId} cards={cards} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
