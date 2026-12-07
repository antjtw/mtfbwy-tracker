import type { Executor } from "../migrate";
import { withDatabase } from "../pgExecutor";
import { PACK_IDS } from "../hero/packs";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

export interface AdminUser {
  user_id: string;
  email: string;
  username: string | null;
  status: "active" | "suspended";
  is_admin: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
}

const COLUMNS = `u.id as user_id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at,
  p.username, coalesce(p.is_admin, false) as is_admin, coalesce(p.status, 'active') as status`;

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Everyone with an account, newest first, optionally filtered by part of a username or email */
export async function listUsers(q: string, limit = 50, offset = 0, run: Run = withDatabase): Promise<{ users: AdminUser[]; total: number }> {
  const term = q.trim().slice(0, 100);
  const where = "($1 = '' or u.email ilike $2 or p.username ilike $2)";
  return run(async (x) => {
    const rows = (await x.all(`select ${COLUMNS} from auth.users u left join v2.profiles p on p.user_id = u.id where ${where} order by u.created_at desc limit $3 offset $4`, [term, like(term), limit, offset])) as unknown as AdminUser[];
    const total = Number((await x.all(`select count(*)::int as n from auth.users u left join v2.profiles p on p.user_id = u.id where ${where}`, [term, like(term)]))[0].n);
    return { users: rows, total };
  });
}

export async function getUser(id: string, run: Run = withDatabase): Promise<AdminUser | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return run(async (x) => ((await x.all(`select ${COLUMNS} from auth.users u left join v2.profiles p on p.user_id = u.id where u.id = $1`, [id]))[0] as unknown as AdminUser | undefined) ?? null);
}

export interface ProfilePatch {
  username?: string;
  status?: "active" | "suspended";
  is_admin?: boolean;
}

/** Changes a profile (made first if the account never got one). "username_taken" when another account has that name. */
export async function updateProfile(id: string, patch: ProfilePatch, run: Run = withDatabase): Promise<"ok" | "username_taken" | "no_user"> {
  try {
    await run((x) =>
      x.all(
        `with args as (select $1::uuid as id, $2::text as username, $3::text as status, $4::boolean as is_admin),
         fallback as (select id, coalesce(username, 'user_' || right(replace(id::text, '-', ''), 12)) as username from args)
         insert into v2.profiles (user_id, username, username_lower, status, is_admin)
         select a.id, f.username, lower(f.username), coalesce(a.status, 'active'), coalesce(a.is_admin, false) from args a join fallback f on f.id = a.id
         on conflict (user_id) do update set
           username = coalesce((select username from args), v2.profiles.username),
           username_lower = lower(coalesce((select username from args), v2.profiles.username)),
           status = coalesce((select status from args), v2.profiles.status),
           is_admin = coalesce((select is_admin from args), v2.profiles.is_admin),
           updated_at = now()`,
        [id, patch.username ?? null, patch.status ?? null, patch.is_admin ?? null],
      ),
    );
    return "ok";
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23505") return "username_taken";
    if (code === "23503") return "no_user";
    throw e;
  }
}

/** The packs an account has been given or had taken away. Anything not here follows the default (base rules on, add-ons off). */
export async function packOverrides(userId: string, run: Run = withDatabase): Promise<Record<string, boolean>> {
  const rows = await run((x) => x.all("select pack_id, enabled from v2.account_packs where user_id = $1", [userId]));
  return Object.fromEntries(rows.map((r) => [r.pack_id as string, r.enabled as boolean]));
}

/** Replaces an account's add-on choices. Unknown packs are ignored. */
export async function setPackOverrides(userId: string, packs: Record<string, boolean>, run: Run = withDatabase): Promise<void> {
  const entries = Object.entries(packs).filter(([id]) => PACK_IDS.has(id));
  await run(async (x) => {
    await x.run("begin");
    try {
      await x.all("delete from v2.account_packs where user_id = $1", [userId]);
      for (const [id, enabled] of entries) await x.all("insert into v2.account_packs (user_id, pack_id, enabled) values ($1, $2, $3)", [userId, id, enabled === true]);
      await x.run("commit");
    } catch (e) {
      await x.run("rollback").catch(() => undefined);
      throw e;
    }
  });
}
