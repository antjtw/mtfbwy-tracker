import { ResetSent } from "@/components/account/RecoveryForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Password reset" };

export default function ResetSentPage() {
  return (
    <main id="main">
      <div className="col">
        <ResetSent />
      </div>
    </main>
  );
}
