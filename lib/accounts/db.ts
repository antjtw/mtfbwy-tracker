import { withDatabase } from "@/lib/pgExecutor";
import { EMAIL_UPDATES_VERSION } from "./rules";

export interface Profile {
  user_id: string;
  username: string;
  display_name: string;
  email_updates: boolean;
  is_admin: boolean;
  status: "active" | "suspended";
}

export async function usernameTaken(username: string): Promise<boolean> {
  return withDatabase(async (x) => (await x.all("select 1 from v2.profiles where username_lower = $1", [username.toLowerCase()])).length > 0);
}

export async function userIdForUsername(username: string): Promise<string | null> {
  return withDatabase(async (x) => ((await x.all("select user_id from v2.profiles where username_lower = $1", [username.toLowerCase()]))[0]?.user_id as string | undefined) ?? null);
}

/** Postgres says a column doesn't exist: the database update that adds it hasn't been run yet */
const missingColumn = (e: unknown) => (e as { code?: string }).code === "42703";

export async function profileFor(userId: string): Promise<Profile | null> {
  try {
    return await withDatabase(async (x) => ((await x.all("select user_id, username, display_name, email_updates, is_admin, status from v2.profiles where user_id = $1", [userId]))[0] as unknown as Profile | undefined) ?? null);
  } catch (e) {
    if (!missingColumn(e)) throw e;
    // Before the admin update: everyone is an active player
    return withDatabase(async (x) => {
      const row = (await x.all("select user_id, username, display_name, email_updates from v2.profiles where user_id = $1", [userId]))[0];
      return row ? ({ ...row, is_admin: false, status: "active" } as unknown as Profile) : null;
    });
  }
}

/** "created", "username_taken", or "no_user" (the user doesn't exist: Supabase hands back a stand-in for an address that already has an account) */
export async function createProfile(userId: string, username: string, emailUpdates: boolean): Promise<"created" | "username_taken" | "no_user"> {
  try {
    await withDatabase((x) =>
      x.all(
        `insert into v2.profiles (user_id, username, username_lower, email_updates, email_updates_at, email_updates_version)
         values ($1, $2, $3, $4, case when $4 then now() end, case when $4 then $5 end)
         on conflict (user_id) do nothing`,
        [userId, username, username.toLowerCase(), emailUpdates, EMAIL_UPDATES_VERSION],
      ),
    );
    return "created";
  } catch (e) {
    const err = e as { code?: string; constraint?: string };
    if (err.code === "23505") return "username_taken";
    if (err.code === "23503") return "no_user";
    throw e;
  }
}

export interface ClaimablePlayer {
  id: string;
  name: string;
}

/** Player slots nobody has claimed yet */
export async function unclaimedPlayers(): Promise<ClaimablePlayer[]> {
  return withDatabase(async (x) =>
    (await x.all("select p.id, p.name from public.players p left join v2.legacy_claims c on c.player_id = p.id where c.player_id is null order by p.name")) as unknown as ClaimablePlayer[],
  );
}

export async function claimedBy(userId: string): Promise<ClaimablePlayer[]> {
  return withDatabase(async (x) =>
    (await x.all("select p.id, p.name from v2.legacy_claims c join public.players p on p.id = c.player_id where c.user_id = $1 order by p.name", [userId])) as unknown as ClaimablePlayer[],
  );
}

/** One claim per slot, decided by the primary key, so two people racing for the same slot can't both win */
export async function claimPlayer(userId: string, playerId: string): Promise<"claimed" | "already_claimed" | "no_such_player"> {
  try {
    const rows = await withDatabase((x) => x.all("insert into v2.legacy_claims (player_id, user_id) values ($1, $2) returning player_id", [playerId, userId]));
    return rows.length ? "claimed" : "already_claimed";
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23505") return "already_claimed";
    if (code === "23503") return "no_such_player";
    throw e;
  }
}

export interface ProfileFull extends Profile {
  email_updates_at: string | null;
  email_updates_version: string | null;
  created_at: string;
}

export async function profileFull(userId: string): Promise<ProfileFull | null> {
  try {
    return await withDatabase(async (x) =>
      ((await x.all("select user_id, username, display_name, email_updates, is_admin, status, email_updates_at, email_updates_version, created_at from v2.profiles where user_id = $1", [userId]))[0] as unknown as ProfileFull | undefined) ?? null,
    );
  } catch (e) {
    if (!missingColumn(e)) throw e;
    return withDatabase(async (x) => {
      const row = (await x.all("select user_id, username, display_name, email_updates, email_updates_at, email_updates_version, created_at from v2.profiles where user_id = $1", [userId]))[0];
      return row ? ({ ...row, is_admin: false, status: "active" } as unknown as ProfileFull) : null;
    });
  }
}

/** Changes someone's username: "changed", or "username_taken" if another account has it. Case-only changes of their own name are fine. */
export async function setUsername(userId: string, username: string): Promise<"changed" | "username_taken"> {
  try {
    await withDatabase((x) => x.all("update v2.profiles set username = $2, username_lower = $3, updated_at = now() where user_id = $1", [userId, username, username.toLowerCase()]));
    return "changed";
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return "username_taken";
    throw e;
  }
}

/** Opting in or out is recorded with when, and which wording they saw */
export async function setEmailUpdates(userId: string, on: boolean): Promise<void> {
  await withDatabase((x) =>
    x.all(
      `update v2.profiles set email_updates = $2, email_updates_at = now(), email_updates_version = $3, updated_at = now() where user_id = $1`,
      [userId, on, EMAIL_UPDATES_VERSION],
    ),
  );
}

/** A small picture shown beside someone's name in groups: a data URL the browser resized, or null to remove it */
export const AVATAR_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const AVATAR_MAX = 60_000;
export async function setAvatar(userId: string, avatar: string | null): Promise<void> {
  await withDatabase((x) => x.all("update v2.profiles set avatar = $2, updated_at = now() where user_id = $1 returning user_id", [userId, avatar]));
}
export async function avatarFor(userId: string): Promise<string | null> {
  const rows = await withDatabase((x) => x.all("select avatar from v2.profiles where user_id = $1", [userId])).catch(() => []);
  return (rows[0]?.avatar as string | null | undefined) ?? null;
}
