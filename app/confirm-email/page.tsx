import { AuthPage } from "@/components/account/AuthPage";
import { ConfirmEmailActions } from "@/components/account/RecoveryForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm email" };

export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  const shown = (to ?? "").slice(0, 120);
  return (
    <AuthPage
      title="Confirm email"
      lede={shown ? `Check your comms, we’ve sent an email to ${shown}. Follow the link to activate your MTFBWY RPG account.` : "Check your comms, we’ve sent you an email. Follow the link to activate your MTFBWY RPG account."}
    >
      <ConfirmEmailActions />
    </AuthPage>
  );
}
