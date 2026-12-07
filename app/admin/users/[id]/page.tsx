import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { UserEditor } from "@/components/account/UserEditor";
import { PageHeading } from "@/components/PageHeading";
import { getUser, packOverrides } from "@/lib/accounts/admin";
import { accountsConfigured } from "@/lib/accounts/clients";
import { isEnvAdmin } from "@/lib/accounts/roles";
import { getAccount } from "@/lib/accounts/session";
import { PACKS } from "@/lib/hero/packs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin: person" };

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/admin/users/${id}`)}`);
  if (!account.isAdmin) notFound();
  const user = await getUser(id);
  if (!user) notFound();
  const overrides = await packOverrides(id);
  return (
    <main>
      <div className="col">
        <PageHeading title={user.username ?? user.email} eyebrow="Admin">
          <p className="sub">{user.email}</p>
        </PageHeading>
        <UserEditor
          user={{ id: user.user_id, email: user.email, username: user.username ?? "", status: user.status, isAdmin: user.is_admin, envAdmin: isEnvAdmin(user.email), self: user.user_id === account.userId }}
          packs={PACKS.map((p) => ({ id: p.id, name: p.name, base: p.base, enabled: p.base || overrides[p.id] === true }))}
        />
        <p className="section"><Link className="standalone" href="/admin/users">Back to people</Link></p>
      </div>
    </main>
  );
}
