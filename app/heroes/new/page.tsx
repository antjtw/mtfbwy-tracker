import { redirect } from "next/navigation";
import { HeroOverview } from "@/components/builder/HeroOverview";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create your Hero" };

export default async function CreateHeroPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/heroes/new")}`);
  return (
    <main id="main">
      <div className="col">
        <HeroOverview userId={account.userId} />
      </div>
    </main>
  );
}
