import { redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";

/** Shared frame for the account screens: heading, lead copy, and a plain message when accounts aren't switched on */
export async function AuthPage({
  title,
  eyebrow,
  lede,
  sub,
  children,
  redirectIfSignedIn = true,
}: {
  title: string;
  eyebrow?: string;
  lede?: string;
  sub?: React.ReactNode;
  children: React.ReactNode;
  redirectIfSignedIn?: boolean;
}) {
  if (accountsConfigured() && redirectIfSignedIn && (await getAccount())) redirect("/");
  return (
    <main>
      <div className="col">
        <PageHeading title={title} eyebrow={eyebrow}>
          {lede && <p className="lede">{lede}</p>}
          {sub && <p className="sub">{sub}</p>}
        </PageHeading>
        {accountsConfigured() ? children : <p className="sub">Accounts aren’t switched on for this version yet.</p>}
      </div>
    </main>
  );
}
