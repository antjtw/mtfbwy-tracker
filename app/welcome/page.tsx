import { redirect } from "next/navigation";
import { AuthPage } from "@/components/account/AuthPage";
import { WelcomeForm } from "@/components/account/WelcomeForm";
import { accountsConfigured, authClient } from "@/lib/accounts/clients";
import { profileFor } from "@/lib/accounts/db";
import { inviteRequired } from "@/lib/accounts/invite";
import { safeNext } from "@/lib/accounts/rules";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next, "/");
  if (accountsConfigured()) {
    const sb = await authClient();
    const { data } = await sb.auth.getUser();
    if (!data.user) redirect(`/log-in${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`);
    if (await profileFor(data.user.id).catch(() => null)) redirect(next);
    const provider = data.user.app_metadata?.provider;
    return (
      <AuthPage title="Welcome aboard" lede="Choose how the table will know you." redirectIfSignedIn={false}>
        <WelcomeForm inviteRequired={inviteRequired()} next={next} provider={typeof provider === "string" && provider !== "email" ? provider[0].toUpperCase() + provider.slice(1) : undefined} />
      </AuthPage>
    );
  }
  return <AuthPage title="Welcome aboard" redirectIfSignedIn={false}>{null}</AuthPage>;
}
