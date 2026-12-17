import { redirect } from "next/navigation";
import { AccountActions } from "@/components/account/AccountActions";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { profileFull } from "@/lib/accounts/db";
import { getAccount } from "@/lib/accounts/session";
import { authClient } from "@/lib/accounts/clients";
import { AvatarForm } from "@/components/account/AvatarForm";
import { avatarFor } from "@/lib/accounts/db";
import { UsernameForm } from "@/components/account/UsernameForm";
import { ConnectedAccounts } from "@/components/account/ConnectedAccounts";
import { signInMethods } from "@/lib/accounts/identities";
import { enabledProviders } from "@/lib/accounts/oauth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ linked?: string; link?: string }> }) {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/account")}`);
  const profile = await profileFull(account.userId);
  const q = await searchParams;
  const methods = await signInMethods(await authClient()).catch(() => []);
  return (
    <main id="main">
      <div className="col">
        <PageHeading title="Account">
          <p className="lede">{profile ? profile.username : account.email}</p>
          <p className="sub">{account.email}</p>
          <p className="sub">Admin access: {account.isAdmin ? "on" : "off"}</p>
        </PageHeading>
        {profile && <UsernameForm current={profile.username} />}
        {profile && <AvatarForm current={await avatarFor(account.userId)} username={profile.username} />}
        <ConnectedAccounts methods={methods} available={enabledProviders()} flash={q.linked ? "linked" : q.link === "failed" ? "failed" : q.link === "noemail" ? "noemail" : undefined} />
        <AccountActions emailUpdates={profile?.email_updates ?? false} hasPassword={methods.some((m) => m.provider === "email")} username={profile?.username ?? ""} />
      </div>
    </main>
  );
}
