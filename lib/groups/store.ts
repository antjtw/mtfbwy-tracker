import type { Executor } from "../migrate";
import { withDatabase } from "../pgExecutor";
import { newInviteCode } from "./invite";
import type { Era, GroupInput } from "./rules";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

export type Role = "gm" | "player" | "spectator";

export interface GroupSummary {
  id: string;
  title: string;
  year: number;
  era: Era;
  blurb: string;
  role: Role;
  members: number;
}

export interface Member {
  userId: string;
  username: string;
  role: Role;
  heroId: string | null;
  heroName: string | null;
  heroLine: string | null;
}

export interface GroupDetail {
  id: string;
  title: string;
  year: number;
  era: Era;
  blurb: string;
  inviteCode: string;
  vttUrl: string;
  role: Role;
  members: Member[];
}

const toSummary = (r: Record<string, unknown>): GroupSummary => ({
  id: r.id as string,
  title: r.title as string,
  year: Number(r.year),
  era: r.era as Era,
  blurb: r.blurb as string,
  role: r.role as Role,
  members: Number(r.members),
});

/** The tables behind adventure groups. Every call says who is asking, and only members see a group. */
export function groupStore(run: Run = withDatabase) {
  return {
    async create(owner: string, input: GroupInput): Promise<string> {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const rows = await run((x) =>
            x.all(
              `with g as (
                 insert into v2.adventure_groups (owner_id, title, year, era, blurb, invite_code${input.vttUrl ? ", vtt_url" : ""})
                 values ($1::uuid, $2, $3, $4, $5, $6${input.vttUrl ? ", $7" : ""}) returning id
               )
               insert into v2.group_members (group_id, user_id, role) select id, $1::uuid, 'gm' from g returning group_id`,
              [owner, input.title, input.year, input.era, input.blurb, newInviteCode(), ...(input.vttUrl ? [input.vttUrl] : [])],
            ),
          );
          return rows[0].group_id as string;
        } catch (e) {
          if ((e as { code?: string }).code !== "23505") throw e; // invite code clash: try another
        }
      }
      throw new Error("Could not make an invite code");
    },

    async listFor(user: string): Promise<GroupSummary[]> {
      const rows = await run((x) =>
        x.all(
          `select g.id, g.title, g.year, g.era, g.blurb, m.role,
                  (select count(*) from v2.group_members c where c.group_id = g.id) as members
           from v2.adventure_groups g join v2.group_members m on m.group_id = g.id
           where m.user_id = $1::uuid and g.archived_at is null
           order by g.created_at desc`,
          [user],
        ),
      );
      return rows.map(toSummary);
    },

    /** A group and its members, for a member. Anyone else gets null. */
    async get(id: string, user: string): Promise<GroupDetail | null> {
      const query = (withVtt: boolean) =>
        run((x) =>
          x.all(
            `select g.id, g.title, g.year, g.era, g.blurb, g.invite_code, ${withVtt ? "g.vtt_url" : "''::text as vtt_url"}, m.role
             from v2.adventure_groups g join v2.group_members m on m.group_id = g.id
             where g.id = $1::uuid and m.user_id = $2::uuid and g.archived_at is null`,
            [id, user],
          ),
        );
      // Until the database update that adds the tabletop link has run, the group still opens without it
      const g = await query(true).catch((e) => {
        if ((e as { code?: string }).code === "42703") return query(false);
        throw e;
      });
      if (!g[0]) return null;
      const ms = await run((x) =>
        x.all(
          `select m.user_id, m.role, m.hero_id, p.username, h.name as hero_name, h.tracker->>'description' as hero_line
           from v2.group_members m
           left join v2.profiles p on p.user_id = m.user_id
           left join v2.heroes h on h.id = m.hero_id and h.archived_at is null
           where m.group_id = $1::uuid
           order by (m.role = 'gm') desc, m.joined_at`,
          [id],
        ),
      );
      return {
        id: g[0].id as string,
        title: g[0].title as string,
        year: Number(g[0].year),
        era: g[0].era as Era,
        blurb: g[0].blurb as string,
        inviteCode: g[0].invite_code as string,
        vttUrl: (g[0].vtt_url as string | null) ?? "",
        role: g[0].role as Role,
        members: ms.map((r) => ({
          userId: r.user_id as string,
          username: (r.username as string | null) ?? "A player",
          role: r.role as Role,
          heroId: (r.hero_id as string | null) ?? null,
          heroName: (r.hero_name as string | null) ?? null,
          heroLine: (r.hero_line as string | null) ?? null,
        })),
      };
    },

    /** What an invite link shows before anyone has joined: no members, no code */
    async preview(code: string): Promise<{ id: string; title: string; year: number; era: Era; blurb: string; players: number } | null> {
      const rows = await run((x) =>
        x.all(
          `select g.id, g.title, g.year, g.era, g.blurb, (select count(*) from v2.group_members c where c.group_id = g.id) as players
           from v2.adventure_groups g where g.invite_code = $1 and g.archived_at is null`,
          [code],
        ),
      );
      const r = rows[0];
      return r ? { id: r.id as string, title: r.title as string, year: Number(r.year), era: r.era as Era, blurb: r.blurb as string, players: Number(r.players) } : null;
    },

    /** Join from an invite code, optionally with one of your own Heroes. Joining twice changes nothing. */
    async join(code: string, user: string, heroId: string | null): Promise<{ groupId: string; joined: boolean } | "no_group" | "not_your_hero"> {
      const g = await run((x) => x.all("select id from v2.adventure_groups where invite_code = $1 and archived_at is null", [code]));
      if (!g[0]) return "no_group";
      const groupId = g[0].id as string;
      if (heroId && !(await ownsHero(run, user, heroId))) return "not_your_hero";
      const rows = await run((x) =>
        x.all("insert into v2.group_members (group_id, user_id, role, hero_id) values ($1::uuid, $2::uuid, 'player', $3) on conflict do nothing returning user_id", [groupId, user, heroId]),
      );
      return { groupId, joined: rows.length > 0 };
    },

    /** Bring a Hero (or none) to a group you are in */
    async setHero(groupId: string, user: string, heroId: string | null): Promise<boolean | "not_your_hero"> {
      if (heroId && !(await ownsHero(run, user, heroId))) return "not_your_hero";
      const rows = await run((x) => x.all("update v2.group_members set hero_id = $3 where group_id = $1::uuid and user_id = $2::uuid returning user_id", [groupId, user, heroId]));
      return rows.length > 0;
    },

    /** The Games Master changes the title, year, era or description */
    async update(groupId: string, gm: string, input: GroupInput): Promise<boolean> {
      const run1 = (withVtt: boolean) =>
        run((x) =>
          x.all(
            `update v2.adventure_groups g set title = $3, year = $4, era = $5, blurb = $6${withVtt ? ", vtt_url = $7" : ""}, updated_at = now()
             where g.id = $1::uuid and g.archived_at is null
               and exists (select 1 from v2.group_members m where m.group_id = g.id and m.user_id = $2::uuid and m.role = 'gm')
             returning g.id`,
            [groupId, gm, input.title, input.year, input.era, input.blurb, ...(withVtt ? [input.vttUrl] : [])],
          ),
        );
      // With no database update yet and no link to save, the other details still save
      const rows = await run1(true).catch((e) => {
        if ((e as { code?: string }).code === "42703" && !input.vttUrl) return run1(false);
        throw e;
      });
      return rows.length > 0;
    },

    /** Only the Games Master can replace the invite code, which stops the old link working */
    async resetInvite(groupId: string, user: string): Promise<string | null> {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const rows = await run((x) =>
            x.all(
              `update v2.adventure_groups g set invite_code = $3, updated_at = now()
               where g.id = $1::uuid and exists (select 1 from v2.group_members m where m.group_id = g.id and m.user_id = $2::uuid and m.role = 'gm')
               returning invite_code`,
              [groupId, user, newInviteCode()],
            ),
          );
          return (rows[0]?.invite_code as string | undefined) ?? null;
        } catch (e) {
          if ((e as { code?: string }).code !== "23505") throw e;
        }
      }
      return null;
    },

    /** Leave a group. The Games Master cannot leave their own group. */
    async leave(groupId: string, user: string): Promise<boolean> {
      const rows = await run((x) => x.all("delete from v2.group_members where group_id = $1::uuid and user_id = $2::uuid and role <> 'gm' returning user_id", [groupId, user]));
      return rows.length > 0;
    },

    /** The Games Master removes a player */
    async remove(groupId: string, gm: string, target: string): Promise<boolean> {
      const rows = await run((x) =>
        x.all(
          `delete from v2.group_members t
           where t.group_id = $1::uuid and t.user_id = $3::uuid and t.role <> 'gm'
             and exists (select 1 from v2.group_members m where m.group_id = t.group_id and m.user_id = $2::uuid and m.role = 'gm')
           returning t.user_id`,
          [groupId, gm, target],
        ),
      );
      return rows.length > 0;
    },
  };
}

async function ownsHero(run: Run, user: string, heroId: string): Promise<boolean> {
  const rows = await run((x) => x.all("select 1 from v2.heroes where id = $1 and owner_id = $2::uuid and archived_at is null", [heroId, user]));
  return rows.length > 0;
}
