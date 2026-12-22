import type { Executor } from "../migrate";
import { withDatabase } from "../pgExecutor";
import { newInviteCode } from "./invite";
import type { AdventureInput, Era, GroupInput } from "./rules";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

import { normalise as normaliseState, reduce as reduceShared, type Action as SharedAction, type AdventureState } from "./adventureState";

export type Role = "gm" | "player" | "spectator";

export interface Avatar {
  name: string;
  /** A picture under /portraits, when there is one; otherwise the first letter shows */
  portrait?: string;
}

export interface GroupSummary {
  id: string;
  title: string;
  year: number;
  era: Era;
  blurb: string;
  role: Role;
  members: number;
  adventures: number;
  /** The players, for the avatar strip on the list */
  players: Avatar[];
}

/** One adventure inside a group */
export interface Adventure {
  id: string;
  title: string;
  year: number;
  era: Era;
  blurb: string;
  vttUrl: string;
  /** Running now (current) or finished (past) */
  active: boolean;
  /** How many Heroes are in it, and their pictures */
  heroCount: number;
  heroes: Avatar[];
  /** Ids of the Heroes in it, and which of those are inactive in it */
  heroIds: string[];
  inactiveHeroIds: string[];
  /** Its Games Master: whoever started it */
  gmId: string | null;
  gmName: string;
  gmAvatar?: string;
  /** The viewer's part in it: the Games Master of the group, a player with a Hero in it, or nothing */
  viewerRole: "gm" | "player" | null;
}

export interface Member {
  userId: string;
  username: string;
  role: Role;
  heroId: string | null;
  heroName: string | null;
  heroLine: string | null;
  /** How many of the group's adventures they have a Hero in; 0 makes a player a spectator. Null for the Games Master. */
  adventureCount: number | null;
  owner: boolean;
  /** Their profile picture (a small data URL), when they have set one */
  avatar?: string;
}

/** A Hero taking part in a group. Only the name is listed: species, origin and the like stay private. */
export interface GroupHero {
  heroId: string;
  name: string;
  ownerId: string;
  username: string;
  active: boolean;
  /** A picture under /portraits, when the Hero has one */
  portrait?: string;
  /** 'gm': only the Games Master can read the sheet (always); 'group': the other players can too */
  visibility: "gm" | "group";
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
  heroes: GroupHero[];
  adventures: Adventure[];
}

const isAvatar = (v: unknown): v is string => typeof v === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v);

const toSummary = (r: Record<string, unknown>): GroupSummary => ({
  id: r.id as string,
  title: r.title as string,
  year: Number(r.year),
  era: r.era as Era,
  blurb: r.blurb as string,
  role: r.role as Role,
  members: Number(r.members),
  adventures: Number(r.adventures ?? 0),
  players: [],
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

    /** Groups ordered by where their adventures sit on the timeline: 200 BBY, 100 BBY, 0, 100 ABY, 200 ABY */
    async listFor(user: string): Promise<GroupSummary[]> {
      const rows = await run((x) =>
        x.all(
          `select g.id, g.title, g.year, g.era, g.blurb, m.role,
                  (select count(*) from v2.group_members c where c.group_id = g.id) as members,
                  (select count(*) from v2.adventures a where a.group_id = g.id) as adventures,
                  (select min(case when a.era = 'BBY' then -a.year else a.year end) from v2.adventures a where a.group_id = g.id) as sort_key
           from v2.adventure_groups g join v2.group_members m on m.group_id = g.id
           where m.user_id = $1::uuid and g.archived_at is null
           order by sort_key nulls last, g.title`,
          [user],
        ),
      ).catch((e) => {
        if ((e as { code?: string }).code !== "42P01") throw e;
        return run((x) =>
          x.all(
            `select g.id, g.title, g.year, g.era, g.blurb, m.role, (select count(*) from v2.group_members c where c.group_id = g.id) as members
             from v2.adventure_groups g join v2.group_members m on m.group_id = g.id
             where m.user_id = $1::uuid and g.archived_at is null
             order by (case when g.era = 'BBY' then -g.year else g.year end), g.title`,
            [user],
          ),
        );
      });
      const out = rows.map(toSummary);
      if (!out.length) return out;
      const peopleQuery = (withAvatar: boolean) =>
        run((x) =>
          x.all(
            `select m.group_id, coalesce(p.username, 'Player') as name, ${withAvatar ? "p.avatar" : "null::text as avatar"}
             from v2.group_members m left join v2.profiles p on p.user_id = m.user_id
             where m.group_id = any($1::uuid[]) order by (m.role = 'gm') desc, m.joined_at`,
            [out.map((g) => g.id)],
          ),
        );
      const people = await peopleQuery(true).catch((e) => {
        if ((e as { code?: string }).code === "42703") return peopleQuery(false);
        throw e;
      });
      for (const g of out) g.players = people.filter((r) => r.group_id === g.id).map((r) => ({ name: r.name as string, ...(isAvatar(r.avatar) ? { portrait: r.avatar } : {}) }));
      return out;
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
          `select m.user_id, m.role, m.hero_id, p.username, p.avatar, h.name as hero_name, h.tracker->>'description' as hero_line,
                  (select count(*) from v2.adventures a
                   where a.group_id = m.group_id
                     and (a.gm_id = m.user_id or exists (select 1 from v2.adventure_heroes ah join v2.heroes hh on hh.id = ah.hero_id and hh.owner_id = m.user_id where ah.adventure_id = a.id))) as adventure_count,
                  (m.user_id = (select g.owner_id from v2.adventure_groups g where g.id = m.group_id)) as is_owner
           from v2.group_members m
           left join v2.profiles p on p.user_id = m.user_id
           left join v2.heroes h on h.id = m.hero_id and h.archived_at is null
           where m.group_id = $1::uuid
           order by (m.role = 'gm') desc, m.joined_at`,
          [id],
        ),
      );
      const hs = await run((x) =>
        x.all(
          `select gh.hero_id, gh.user_id, gh.active, gh.visibility, h.name, h.hero->'identity'->>'portrait' as portrait, p.username
           from v2.group_heroes gh
           join v2.heroes h on h.id = gh.hero_id and h.archived_at is null
           left join v2.profiles p on p.user_id = gh.user_id
           where gh.group_id = $1::uuid
           order by gh.active desc, gh.added_at, h.name`,
          [id],
        ),
      );
      const ads = await run((x) =>
        x.all(
          `select a.id, a.title, a.year, a.era, a.blurb, a.vtt_url, a.active, a.gm_id, gp.username as gm_name, gp.avatar as gm_avatar,
                  coalesce((select json_agg(json_build_object('id', ah.hero_id, 'name', h.name, 'portrait', h.hero->'identity'->>'portrait', 'owner', h.owner_id, 'active', ah.active) order by ah.added_at)
                            from v2.adventure_heroes ah join v2.heroes h on h.id = ah.hero_id and h.archived_at is null
                            where ah.adventure_id = a.id), '[]'::json) as heroes
           from v2.adventures a left join v2.profiles gp on gp.user_id = a.gm_id where a.group_id = $1::uuid
           order by (case when a.era = 'BBY' then -a.year else a.year end), a.title`,
          [id],
        ),
      ).catch((e) => {
        if ((e as { code?: string }).code === "42P01") return [];
        throw e;
      });
      const isPortrait = (v: unknown): v is string => typeof v === "string" && /^\/portraits\/[a-z0-9-]+\.(png|jpe?g|webp)$/.test(v);
      const adventures: Adventure[] = ads.map((a) => {
        const hs2 = (a.heroes as { id: string; name: string; portrait: string | null; owner: string; active: boolean }[]) ?? [];
        return {
          id: a.id as string,
          title: a.title as string,
          year: Number(a.year),
          era: a.era as Era,
          blurb: a.blurb as string,
          vttUrl: (a.vtt_url as string) ?? "",
          active: a.active as boolean,
          heroCount: hs2.filter((h) => h.active).length,
          heroIds: hs2.map((h) => h.id),
          inactiveHeroIds: hs2.filter((h) => !h.active).map((h) => h.id),
          heroes: hs2.filter((h) => h.active).map((h) => ({ name: h.name, ...(isPortrait(h.portrait) ? { portrait: h.portrait } : {}) })),
          gmId: (a.gm_id as string | null) ?? null,
          gmName: (a.gm_name as string | null) ?? "A Games Master",
          ...(isAvatar(a.gm_avatar) ? { gmAvatar: a.gm_avatar } : {}),
          viewerRole: a.gm_id === user ? "gm" : hs2.some((h) => h.owner === user) ? "player" : null,
        };
      });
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
          adventureCount: Number(r.adventure_count ?? 0),
          owner: r.is_owner === true,
          ...(isAvatar(r.avatar) ? { avatar: r.avatar } : {}),
        })),
        heroes: hs.map((r) => ({
          heroId: r.hero_id as string,
          name: r.name as string,
          ownerId: r.user_id as string,
          username: (r.username as string | null) ?? "A player",
          active: r.active as boolean,
          ...(typeof r.portrait === "string" && /^\/portraits\/[a-z0-9-]+\.(png|jpe?g|webp)$/.test(r.portrait) ? { portrait: r.portrait } : {}),
          visibility: r.visibility as "gm" | "group",
        })),
        adventures,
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
      if (heroId) await run((x) => x.all("insert into v2.group_heroes (group_id, hero_id, user_id) values ($1::uuid, $2, $3::uuid) on conflict do nothing returning hero_id", [groupId, heroId, user]));
      return { groupId, joined: rows.length > 0 };
    },

    /** Bring one more of your Heroes to a group you are in. With no Hero it only checks that you are a member. */
    async setHero(groupId: string, user: string, heroId: string | null, adventureId?: string): Promise<boolean | "not_your_hero"> {
      if (heroId && !(await ownsHero(run, user, heroId))) return "not_your_hero";
      const member = await run((x) => x.all("select 1 as ok from v2.group_members where group_id = $1::uuid and user_id = $2::uuid", [groupId, user]));
      if (!member[0]) return false;
      if (heroId) {
        await run((x) => x.all("insert into v2.group_heroes (group_id, hero_id, user_id) values ($1::uuid, $2, $3::uuid) on conflict do nothing returning hero_id", [groupId, heroId, user]));
        await run((x) => x.all("update v2.group_members set hero_id = coalesce(hero_id, $3) where group_id = $1::uuid and user_id = $2::uuid returning user_id", [groupId, user, heroId]));
        if (adventureId) {
          await run((x) =>
            x.all(
              "insert into v2.adventure_heroes (adventure_id, hero_id) select a.id, $3 from v2.adventures a where a.id = $2::uuid and a.group_id = $1::uuid on conflict do nothing returning hero_id",
              [groupId, adventureId, heroId],
            ),
          );
        }
      }
      return true;
    },

    /**
     * Change how a Hero takes part. Its owner can set both; the Games Master can only switch it active or inactive.
     * False when the caller may not, or the Hero is not in the group.
     */
    async updateHero(groupId: string, heroId: string, actor: string, patch: { active?: boolean; visibility?: "gm" | "group" }, adventureId?: string): Promise<boolean> {
      const found = await run((x) =>
        x.all(
          `select gh.user_id, (select m.role from v2.group_members m where m.group_id = gh.group_id and m.user_id = $3::uuid) as role,
                  exists (select 1 from v2.adventures a join v2.adventure_heroes ah on ah.adventure_id = a.id and ah.hero_id = gh.hero_id
                          where a.group_id = gh.group_id and a.gm_id = $3::uuid and ($4::text is null or a.id::text = $4)) as adventure_gm
           from v2.group_heroes gh where gh.group_id = $1::uuid and gh.hero_id = $2`,
          [groupId, heroId, actor, adventureId ?? null],
        ),
      );
      const row = found[0];
      if (!row) return false;
      const owner = row.user_id === actor;
      if (!owner && row.role !== "gm" && row.adventure_gm !== true) return false;
      if (patch.visibility !== undefined && !owner) return false;
      const sets: string[] = [];
      const args: unknown[] = [groupId, heroId];
      if (patch.active !== undefined && adventureId) {
        // Active or inactive is per adventure: a Hero can be resting in one and playing in another
        await run((x) =>
          x.all(
            "update v2.adventure_heroes set active = $3 where adventure_id = $2::uuid and hero_id = $1 and exists (select 1 from v2.adventures a where a.id = $2::uuid and a.group_id = $4::uuid) returning hero_id",
            [heroId, adventureId, patch.active, groupId],
          ),
        );
      } else if (patch.active !== undefined) {
        args.push(patch.active);
        sets.push(`active = $${args.length}`);
      }
      if (patch.visibility !== undefined) {
        args.push(patch.visibility);
        sets.push(`visibility = $${args.length}`);
      }
      if (sets.length) await run((x) => x.all(`update v2.group_heroes set ${sets.join(", ")} where group_id = $1::uuid and hero_id = $2 returning hero_id`, args));
      return true;
    },

    /**
     * Take a Hero out of one adventure (its owner, that adventure's Games Master or the group owner can). The Hero stays in the group and in
     * its other adventures.
     */
    async removeFromAdventure(groupId: string, adventureId: string, heroId: string, actor: string): Promise<boolean> {
      const gone = await run((x) =>
        x.all(
          `delete from v2.adventure_heroes ah using v2.adventures a
           where ah.adventure_id = a.id and a.id = $2::uuid and a.group_id = $1::uuid and ah.hero_id = $3
             and (a.gm_id = $4::uuid
                  or exists (select 1 from v2.heroes h where h.id = ah.hero_id and h.owner_id = $4::uuid)
                  or exists (select 1 from v2.group_members m where m.group_id = a.group_id and m.user_id = $4::uuid and m.role = 'gm'))
           returning ah.hero_id`,
          [groupId, adventureId, heroId, actor],
        ),
      );
      return gone.length > 0;
    },

    /** Take a Hero out of a group: its owner or the Games Master can. The player stays in the group. */
    async unassign(groupId: string, heroId: string, actor: string): Promise<boolean> {
      const gone = await run((x) =>
        x.all(
          `delete from v2.group_heroes gh
           where gh.group_id = $1::uuid and gh.hero_id = $2
             and (gh.user_id = $3::uuid or exists (select 1 from v2.group_members m where m.group_id = gh.group_id and m.user_id = $3::uuid and m.role = 'gm'))
           returning gh.user_id`,
          [groupId, heroId, actor],
        ),
      );
      if (!gone[0]) return false;
      await dropFromAdventures(run, groupId, { heroId });
      // The member's single "current Hero" follows whatever is left of theirs
      await run((x) =>
        x.all(
          `update v2.group_members m set hero_id = (select gh.hero_id from v2.group_heroes gh where gh.group_id = m.group_id and gh.user_id = m.user_id order by gh.active desc, gh.added_at limit 1)
           where m.group_id = $1::uuid and m.user_id = $2::uuid and m.hero_id = $3 returning m.user_id`,
          [groupId, gone[0].user_id, heroId],
        ),
      );
      return true;
    },

    /**
     * Whether someone may open a Hero's sheet to read it, and why. The Games Master of a group the Hero is in always can; another
     * player of such a group can when the owner has made it visible. (The owner's own access is checked elsewhere.)
     */
    async readAccess(heroId: string, viewer: string): Promise<"gm" | "group" | null> {
      const rows = await run((x) =>
        x.all(
          `select gh.visibility, m.role
           from v2.group_heroes gh
           join v2.group_members m on m.group_id = gh.group_id and m.user_id = $2::uuid
           join v2.adventure_groups g on g.id = gh.group_id and g.archived_at is null
           where gh.hero_id = $1`,
          [heroId, viewer],
        ),
      );
      if (rows.some((r) => r.role === "gm")) return "gm";
      const asGm = await run((x) =>
        x.all("select 1 as ok from v2.adventure_heroes ah join v2.adventures a on a.id = ah.adventure_id where ah.hero_id = $1 and a.gm_id = $2::uuid limit 1", [heroId, viewer]),
      );
      if (asGm[0]) return "gm";
      if (rows.some((r) => r.visibility === "group")) return "group";
      return null;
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

    /**
     * The adventure whose Despair pool a Hero's rolls feed: the one they are active in now (newest if several). With none running, the most
     * recent past one, which is shown but frozen (`current` false). Null when the Hero is in no adventure.
     */
    async poolForHero(heroId: string): Promise<{ adventureId: string; title: string; current: boolean } | null> {
      const rows = await run((x) =>
        x.all(
          `select a.id, a.title, (a.active and ah.active) as current
           from v2.adventure_heroes ah join v2.adventures a on a.id = ah.adventure_id
           where ah.hero_id = $1
           order by (a.active and ah.active) desc, ah.added_at desc, (case when a.era = 'BBY' then -a.year else a.year end) desc
           limit 1`,
          [heroId],
        ),
      ).catch((e) => {
        if ((e as { code?: string }).code === "42P01") return [];
        throw e;
      });
      return rows[0] ? { adventureId: rows[0].id as string, title: rows[0].title as string, current: rows[0].current === true } : null;
    },

    /** Whether someone is the Games Master of an adventure, and whether it is running. Null when there is no such adventure. */
    async adventureAccess(adventureId: string, user: string): Promise<{ gm: boolean; active: boolean } | null> {
      const rows = await run((x) => x.all("select (gm_id = $2::uuid) as gm, active from v2.adventures where id = $1::uuid", [adventureId, user]));
      return rows[0] ? { gm: rows[0].gm === true, active: rows[0].active === true } : null;
    },

    /** What the table shares in an adventure, for a member of its group. Null when the person is not in the group. */
    async sharedState(adventureId: string, user: string): Promise<{ state: AdventureState; gm: boolean; electorate: number; roster: { id: string; name: string }[] } | null> {
      const rows = await run((x) =>
        x.all(
          `select a.state, (a.gm_id = $2::uuid or m.role = 'gm') as gm,
                  (select count(distinct gh.user_id) from v2.adventure_heroes ah join v2.group_heroes gh on gh.hero_id = ah.hero_id and gh.group_id = a.group_id
                   where ah.adventure_id = a.id and ah.active and gh.user_id <> coalesce(a.gm_id, '00000000-0000-0000-0000-000000000000'::uuid)) as electorate
           from v2.adventures a join v2.group_members m on m.group_id = a.group_id and m.user_id = $2::uuid
           where a.id = $1::uuid`,
          [adventureId, user],
        ),
      );
      if (!rows[0]) return null;
      const people = await run((x) =>
        x.all(
          `select ah.hero_id, h.name from v2.adventure_heroes ah join v2.heroes h on h.id = ah.hero_id where ah.adventure_id = $1::uuid and ah.active order by ah.added_at`,
          [adventureId],
        ),
      ).catch(() => [] as Record<string, unknown>[]);
      return { state: normaliseState(rows[0].state), gm: rows[0].gm === true, electorate: Math.max(1, Number(rows[0].electorate) || 1), roster: people.map((p) => ({ id: p.hero_id as string, name: String(p.name ?? "") })) };
    },

    /** Changes the shared state with one action, under a row lock so two Heroes rolling at once both count */
    async actShared(adventureId: string, user: string, action: SharedAction): Promise<{ state: AdventureState; notes: string[] } | "forbidden" | { error: string }> {
      return run(async (x) => {
        await x.run("begin");
        try {
          const rows = await x.all(
            `select a.state, (a.gm_id = $2::uuid or m.role = 'gm') as gm,
                    (select count(distinct gh.user_id) from v2.adventure_heroes ah join v2.group_heroes gh on gh.hero_id = ah.hero_id and gh.group_id = a.group_id
                     where ah.adventure_id = a.id and ah.active and gh.user_id <> coalesce(a.gm_id, '00000000-0000-0000-0000-000000000000'::uuid)) as electorate,
                    array(select ah.hero_id from v2.adventure_heroes ah join v2.heroes h on h.id = ah.hero_id where ah.adventure_id = a.id and h.owner_id = $2::uuid) as mine
             from v2.adventures a join v2.group_members m on m.group_id = a.group_id and m.user_id = $2::uuid
             where a.id = $1::uuid for update of a`,
            [adventureId, user],
          );
          if (!rows[0]) { await x.run("rollback"); return "forbidden" as const; }
          const res = reduceShared(normaliseState(rows[0].state), action, { user, gm: rows[0].gm === true, electorate: Number(rows[0].electorate) || 1, heroes: (rows[0].mine as string[] | null) ?? [] });
          if (!res.ok) { await x.run("rollback"); return { error: res.error }; }
          await x.all("update v2.adventures set state = $2::jsonb where id = $1::uuid returning id", [adventureId, JSON.stringify(res.state)]);
          await x.run("commit");
          return { state: res.state, notes: res.notes };
        } catch (e) {
          await x.run("rollback").catch(() => undefined);
          throw e;
        }
      });
    },

    /** Anyone in the group can start an adventure and be its Games Master. Players then bring their own Heroes. False when the caller is not in the group. */
    async createAdventure(groupId: string, creator: string, input: AdventureInput): Promise<string | false> {
      const member = await run((x) => x.all("select 1 as ok from v2.group_members where group_id = $1::uuid and user_id = $2::uuid", [groupId, creator]));
      if (!member[0]) return false;
      const rows = await run((x) =>
        x.all(
          `insert into v2.adventures (group_id, title, year, era, blurb, vtt_url, active, gm_id) values ($1::uuid, $2, $3, $4, $5, $6, $7, $8::uuid) returning id`,
          [groupId, input.title, input.year, input.era, input.blurb, input.vttUrl, input.active, creator],
        ),
      );
      return rows[0].id as string;
    },

    /** Only the Games Master can disband a group: its adventures, members and Hero links go; the Heroes themselves stay with their owners */
    async disband(groupId: string, gm: string): Promise<boolean> {
      const rows = await run((x) =>
        x.all(
          `delete from v2.adventure_groups g
           where g.id = $1::uuid and exists (select 1 from v2.group_members m where m.group_id = g.id and m.user_id = $2::uuid and m.role = 'gm')
           returning g.id`,
          [groupId, gm],
        ),
      );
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
      if (rows.length > 0) {
        await dropFromAdventures(run, groupId, { userId: user });
        await run((x) => x.all("delete from v2.group_heroes where group_id = $1::uuid and user_id = $2::uuid returning hero_id", [groupId, user]));
      }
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
      if (rows.length > 0) {
        await dropFromAdventures(run, groupId, { userId: target });
        await run((x) => x.all("delete from v2.group_heroes where group_id = $1::uuid and user_id = $2::uuid returning hero_id", [groupId, target]));
      }
      return rows.length > 0;
    },
  };
}

/** A Hero taken out of a group leaves its adventures too */
async function dropFromAdventures(run: Run, groupId: string, where: { heroId?: string; userId?: string }) {
  await run((x) =>
    x.all(
      `delete from v2.adventure_heroes ah using v2.adventures a
       where ah.adventure_id = a.id and a.group_id = $1::uuid
         and ($2::text is null or ah.hero_id = $2)
         and ($3::uuid is null or ah.hero_id in (select h.id from v2.heroes h where h.owner_id = $3::uuid))
       returning ah.hero_id`,
      [groupId, where.heroId ?? null, where.userId ?? null],
    ),
  ).catch((e) => {
    if ((e as { code?: string }).code !== "42P01") throw e;
  });
}

async function ownsHero(run: Run, user: string, heroId: string): Promise<boolean> {
  const rows = await run((x) => x.all("select 1 from v2.heroes where id = $1 and owner_id = $2::uuid and archived_at is null", [heroId, user]));
  return rows.length > 0;
}
