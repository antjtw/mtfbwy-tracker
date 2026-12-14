import { redirect } from "next/navigation";
import { AuthPage } from "@/components/account/AuthPage";
import { WelcomeForm } from "@/components/account/WelcomeForm";
import { accountsConfigured, authClient } from "@/lib/accounts/clients";
import { profileFor } from "@/lib/accounts/db";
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
    const raw = data.user.app_metadata?.provider;
    const provider = typeof raw === "string" && raw !== "email" ? raw[0].toUpperCase() + raw.slice(1) : undefined;
    return (
      <AuthPage title="Hello there" lede={provider ? `You’re signed in with ${provider}. One last step: choose a username to finish setting up your account.` : "One last step: choose a username to finish setting up your account."} redirectIfSignedIn={false}>
        <WelcomeForm next={next} />
      </AuthPage>
    );
  }
  return <AuthPage title="Hello there" redirectIfSignedIn={false}>{null}</AuthPage>;
}
