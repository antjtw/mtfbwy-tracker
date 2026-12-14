import { AuthPage } from "@/components/account/AuthPage";
import { ConfirmEmailActions } from "@/components/account/RecoveryForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm email" };

export default async function ConfirmEmailPage({ searchParams }: { searchParams: Promise<{ to?: string; expired?: string }> }) {
  const { to, expired } = await searchParams;
  const shown = (to ?? "").slice(0, 120);
  return (
    <AuthPage
      title="Confirm email"
      lede={expired ? "Let’s get you a fresh link to activate your MTFBWY RPG account." : shown ? `Check your comms, we’ve sent an email to ${shown}. Follow the link to activate your MTFBWY RPG account.` : "Check your comms, we’ve sent you an email. Follow the link to activate your MTFBWY RPG account."}
    >
      <ConfirmEmailActions expired={Boolean(expired)} contact={process.env.NEXT_PUBLIC_CONTACT_EMAIL} />
    </AuthPage>
  );
}
