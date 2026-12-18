import { withDatabase } from "../pgExecutor";
import type { Executor } from "../migrate";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

export interface Token {
  id: string;
  kind: "hero" | "marker";
  label: string;
  colour: string;
  portrait: string | null;
  x: number;
  y: number;
  /** This viewer may move it: the Games Master any token, a player their own Hero */
  canMove: boolean;
}

export const MAX_COORD = 20000;
const DEFAULT_SPOT = 140;
const SPACING = 80;

const COLOUR = /^#[0-9a-f]{6}$/i;
export const validColour = (c: unknown): c is string => typeof c === "string" && COLOUR.test(c);

/** Gives every active Hero in the adventure a token in this scene (at the start point, in a row), then lists the scene's tokens for this viewer */
export async function tokensForScene(adventureId: string, sceneId: string, viewerId: string, isGm: boolean, run: Run = withDatabase): Promise<Token[]> {
  await run((x) =>
    x.all(
      `insert into v2.scene_tokens (scene_id, kind, hero_id, label, x, y)
       select s.id, 'hero', ah.hero_id, h.name,
              coalesce(s.start_x, ${DEFAULT_SPOT}) + ((row_number() over (order by ah.hero_id) - 1) * ${SPACING}),
              coalesce(s.start_y, ${DEFAULT_SPOT})
         from v2.scenes s
         join v2.adventure_heroes ah on ah.adventure_id = s.adventure_id and ah.active
         join v2.heroes h on h.id = ah.hero_id and h.archived_at is null
        where s.id = $1::uuid and s.adventure_id = $2::uuid
          and not exists (select 1 from v2.scene_tokens t where t.scene_id = s.id and t.hero_id = ah.hero_id)
       on conflict do nothing`,
      [sceneId, adventureId],
    ),
  );
  const rows = await run((x) =>
    x.all(
      `select t.id, t.kind, t.label, t.colour, t.x, t.y, h.owner_id, h.hero #>> '{identity,portrait}' as portrait, h.name
         from v2.scene_tokens t
         join v2.scenes s on s.id = t.scene_id and s.adventure_id = $2::uuid
         left join v2.heroes h on h.id = t.hero_id
         left join v2.adventure_heroes ah on ah.adventure_id = s.adventure_id and ah.hero_id = t.hero_id
        where t.scene_id = $1::uuid and (t.kind = 'marker' or (ah.active and h.archived_at is null))
        order by t.created_at, t.label, t.id`,
      [sceneId, adventureId],
    ),
  );
  return rows.map((r) => ({
    id: r.id as string,
    kind: r.kind as "hero" | "marker",
    label: r.kind === "hero" ? ((r.name as string | null) ?? (r.label as string)) : (r.label as string),
    colour: r.colour as string,
    portrait: (r.portrait as string | null) ?? null,
    x: Number(r.x),
    y: Number(r.y),
    canMove: isGm || (r.kind === "hero" && r.owner_id === viewerId),
  }));
}

/** Moves a token if the viewer may. Returns false when the token isn't theirs to move, or doesn't exist in the adventure. */
export async function moveToken(adventureId: string, tokenId: string, viewerId: string, isGm: boolean, x: number, y: number, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((q) =>
    q.all(
      `update v2.scene_tokens t set x = $4, y = $5
         from v2.scenes s
        where t.id = $2::uuid and s.id = t.scene_id and s.adventure_id = $1::uuid
          and ($3::boolean or (t.kind = 'hero' and exists (select 1 from v2.heroes h where h.id = t.hero_id and h.owner_id = $6::uuid)))
        returning t.id`,
      [adventureId, tokenId, isGm, x, y, viewerId],
    ),
  );
  return rows.length > 0;
}

export async function addMarker(adventureId: string, sceneId: string, label: string, colour: string, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) =>
    x.all(
      `insert into v2.scene_tokens (scene_id, kind, label, colour, x, y)
       select s.id, 'marker', $3, $4, coalesce(s.start_x, ${DEFAULT_SPOT}) + 200, coalesce(s.start_y, ${DEFAULT_SPOT})
         from v2.scenes s where s.id = $2::uuid and s.adventure_id = $1::uuid returning id`,
      [adventureId, sceneId, label, colour],
    ),
  );
  return rows.length > 0;
}

/** Removes a Games Master marker. Hero tokens can't be removed this way: they follow the Hero being active in the adventure. */
export async function removeMarker(adventureId: string, tokenId: string, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) =>
    x.all(`delete from v2.scene_tokens t using v2.scenes s where t.id = $2::uuid and t.kind = 'marker' and s.id = t.scene_id and s.adventure_id = $1::uuid returning t.id`, [adventureId, tokenId]),
  );
  return rows.length > 0;
}
