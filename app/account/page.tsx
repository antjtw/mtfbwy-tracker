import { redirect } from "next/navigation";
import { AccountActions } from "@/components/account/AccountActions";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { profileFull } from "@/lib/accounts/db";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/account")}`);
  const profile = await profileFull(account.userId);
  return (
    <main id="main">
      <div className="col">
        <PageHeading title="Account">
          <p className="lede">{profile ? profile.username : account.email}</p>
          <p className="sub">{account.email}</p>
          <p className="sub">Admin access: {account.isAdmin ? "on" : "off"}</p>
        </PageHeading>
        <AccountActions emailUpdates={profile?.email_updates ?? false} />
      </div>
    </main>
  );
}
