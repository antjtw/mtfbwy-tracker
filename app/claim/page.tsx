import { redirect } from "next/navigation";
import { AuthPage } from "@/components/account/AuthPage";
import { ClaimForm } from "@/components/account/ClaimForm";
import { accountsConfigured } from "@/lib/accounts/clients";
import { unclaimedPlayers } from "@/lib/accounts/db";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Claim your Heroes" };

export default async function ClaimPage() {
  if (accountsConfigured() && !(await getAccount())) redirect(`/log-in?next=${encodeURIComponent("/claim")}`);
  const open = accountsConfigured() ? await unclaimedPlayers() : [];
  return (
    <AuthPage title="Claim your Heroes" lede="Bring your existing Heroes into your account." redirectIfSignedIn={false}>
      <ClaimForm open={open} />
    </AuthPage>
  );
}
