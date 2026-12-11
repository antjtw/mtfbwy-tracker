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

function NeedsUpdate() {
  return (
    <main id="main">
      <div className="col">
        <PageHeading title="One more step" eyebrow="Admin">
          <p className="lede">The admin tables aren’t in the database yet. Sign in as GM on the set-up page and press Update the database, then come back.</p>
        </PageHeading>
      </div>
    </main>
  );
}
const notSetUp = (e: unknown) => ["42703", "42P01"].includes((e as { code?: string }).code ?? "");

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent(`/admin/users/${id}`)}`);
  if (!account.isAdmin) notFound();
  let user: Awaited<ReturnType<typeof getUser>>;
  let overrides: Record<string, boolean>;
  try {
    user = await getUser(id);
    if (!user) notFound();
    overrides = await packOverrides(id);
  } catch (e) {
    if (notSetUp(e)) return <NeedsUpdate />;
    throw e;
  }
  return (
    <main id="main">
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
