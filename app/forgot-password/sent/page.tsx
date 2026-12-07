import { AuthPage } from "@/components/account/AuthPage";
import { ResetSent } from "@/components/account/RecoveryForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Password reset" };

/** The design showed a masked address here and "if an account exists" in the same breath. Reset works by username too,
 *  so naming an address would give away which accounts exist: the copy stays generic. */
export default function ResetSentPage() {
  return (
    <AuthPage title="Password reset" lede="Check your comms. If an account matches those details, we’ve sent a password reset email. It can take a minute, so be sure to check your spam folder.">
      <ResetSent />
    </AuthPage>
  );
}
