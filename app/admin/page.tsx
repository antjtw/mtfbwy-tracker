import Link from "next/link";
import { redirect } from "next/navigation";
import { getRole } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  if ((await getRole()) !== "gm") redirect(`/code?admin=1&next=${encodeURIComponent("/admin")}`);
  const store = getStore();
  const [chars, players, despair] = await Promise.all([store.characters(), store.players(), store.despair()]);
  return (
    <main id="main">
      <div className="col gm">
        <AdminDashboard initial={chars.filter((c) => c.tracked)} players={players} despair={despair} />
        <p className="section"><Link className="standalone" href="/admin/deleted">Deleted characters</Link></p>
        <p><Link className="standalone" href="/admin/setup">Database set-up</Link></p>
        <p><Link className="standalone" href="/">Back to players</Link></p>
      </div>
    </main>
  );
}
