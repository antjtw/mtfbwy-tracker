import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeading } from "@/components/PageHeading";
import { listUsers } from "@/lib/accounts/admin";
import { accountsConfigured } from "@/lib/accounts/clients";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin: people" };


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

const PAGE = 50;
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "never");

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  if (!accountsConfigured()) redirect("/");
  const account = await getAccount();
  if (!account) redirect(`/log-in?next=${encodeURIComponent("/admin/users")}`);
  if (!account.isAdmin) notFound();
  const { q = "", page = "1" } = await searchParams;
  const n = Math.max(1, Number(page) || 1);
  let result: Awaited<ReturnType<typeof listUsers>>;
  try {
    result = await listUsers(q, PAGE, (n - 1) * PAGE);
  } catch (e) {
    if (notSetUp(e)) return <NeedsUpdate />;
    throw e;
  }
  const { users, total } = result;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const link = (p: number) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;
  return (
    <main id="main">
      <div className="col wide">
        <PageHeading title="People" eyebrow="Admin">
          <p className="lede">{total} {total === 1 ? "account" : "accounts"}{q ? ` matching “${q}”` : ""}.</p>
        </PageHeading>
        <form method="get" className="search-row" role="search">
          <div className="field">
            <label htmlFor="q">Search by username or email</label>
            <input id="q" name="q" defaultValue={q} autoComplete="off" />
          </div>
          <button className="btn" type="submit">Search</button>
        </form>
        <ul className="list">
          {users.map((u) => (
            <li key={u.user_id}>
              <Link href={`/admin/users/${u.user_id}`} className="name">{u.username ?? u.email}</Link>
              <span className="tags">
                {u.is_admin && <span className="tag gold">Admin</span>}
                {u.status === "suspended" && <span className="tag">Suspended</span>}
                {!u.email_confirmed_at && <span className="tag">Not activated</span>}
              </span>
              <span className="meta">{u.username ? `${u.email} · ` : ""}Joined {date(u.created_at)} · Last seen {date(u.last_sign_in_at)}</span>
            </li>
          ))}
        </ul>
        {pages > 1 && (
          <p className="pager">
            {n > 1 && <Link href={link(n - 1)} className="standalone">Previous</Link>} <span>Page {n} of {pages}</span> {n < pages && <Link href={link(n + 1)} className="standalone">Next</Link>}
          </p>
        )}
        <p className="section"><Link className="standalone" href="/">Back to the dashboard</Link></p>
      </div>
    </main>
  );
}
