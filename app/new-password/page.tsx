import { redirect } from "next/navigation";
import { AuthPage } from "@/components/account/AuthPage";
import { NewPasswordForm } from "@/components/account/RecoveryForms";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create a new password" };

export default async function NewPasswordPage() {
  // Only reachable from a reset link, which leaves a short recovery session behind
  if (accountsConfigured() && !(await getAccount())) redirect("/forgot-password?expired=1");
  return (
    <AuthPage title="New password" lede="Choose a new password for your account." redirectIfSignedIn={false}>
      <NewPasswordForm />
    </AuthPage>
  );
}
