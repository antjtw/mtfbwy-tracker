import { withDatabase } from "../pgExecutor";
import { cleanSheet, typeDef, type Placed, type Sheet } from "../vtt/adversaries";
import { GRID_DEFAULT } from "../vtt/sizes";
import type { Executor } from "../migrate";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;
export type Kind = "adversary" | "environment";

export interface Adversary {
  id: string;
  kind: Kind;
  name: string;
  sheet: Sheet;
  updatedAt: string;
}

const toAdversary = (r: Record<string, unknown>): Adversary => {
  const kind = r.kind as Kind;
  return { id: r.id as string, kind, name: r.name as string, sheet: cleanSheet(kind, r.sheet), updatedAt: new Date(r.updated_at as string).toISOString() };
};

export const TOKEN_COLOUR: Record<Kind, string> = { adversary: "#d84a4a", environment: "#4a90d8" };
const DEFAULT_SPOT = 140;

export async function listAdversaries(adventureId: string, kind?: Kind, run: Run = withDatabase): Promise<Adversary[]> {
  const rows = await run((x) =>
    x.all(`select id, kind, name, sheet, updated_at from v2.adversaries where adventure_id = $1::uuid and ($2::text is null or kind = $2) order by lower(name), id`, [adventureId, kind ?? null]),
  );
  return rows.map(toAdversary);
}

/** Creates (no id) or replaces one. The sheet is cleaned first. Returns null when the id is not in this adventure. */
export async function saveAdversary(adventureId: string, id: string | null, kind: Kind, name: string, sheet: unknown, run: Run = withDatabase): Promise<Adversary | null> {
  const clean = cleanSheet(kind, sheet);
  const rows = id
    ? await run((x) => x.all(`update v2.adversaries set name = $3, sheet = $4::jsonb, updated_at = now() where id = $2::uuid and adventure_id = $1::uuid and kind = $5 returning id, kind, name, sheet, updated_at`, [adventureId, id, name, JSON.stringify(clean), kind]))
    : await run((x) => x.all(`insert into v2.adversaries (adventure_id, kind, name, sheet) values ($1::uuid, $2, $3, $4::jsonb) returning id, kind, name, sheet, updated_at`, [adventureId, kind, name, JSON.stringify(clean)]));
  return rows[0] ? toAdversary(rows[0]) : null;
}

/** Deletes one, and with it every token of it in the adventure's scenes */
export async function deleteAdversary(adventureId: string, id: string, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) => x.all(`delete from v2.adversaries where id = $2::uuid and adventure_id = $1::uuid returning id`, [adventureId, id]));
  return rows.length > 0;
}

/** Puts one or more tokens of an adversary or environment on a scene, in a row after what is already there */
export async function placeAdversary(adventureId: string, sceneId: string, adversaryId: string, quantity: number, numbered: boolean, run: Run = withDatabase): Promise<boolean> {
  const rows = await run((x) =>
    x.all(
      `insert into v2.scene_tokens (scene_id, kind, adversary_id, label, colour, size, x, y, number)
       select s.id, 'marker', a.id, a.name, case a.kind when 'environment' then '${TOKEN_COLOUR.environment}' else '${TOKEN_COLOUR.adversary}' end, 'medium',
              coalesce(s.start_x, ${DEFAULT_SPOT}) + 200 + ((g.i - 1 + c.n) % 10) * ${GRID_DEFAULT},
              coalesce(s.start_y, ${DEFAULT_SPOT}) + ((g.i - 1 + c.n) / 10) * ${GRID_DEFAULT},
              case when $5::boolean then coalesce((select max(t.number) from v2.scene_tokens t where t.scene_id = s.id and t.adversary_id = a.id), 0) + g.i end
         from v2.scenes s join v2.adversaries a on a.id = $3::uuid and a.adventure_id = s.adventure_id,
              generate_series(1, $4::int) as g(i),
              lateral (select count(*)::int as n from v2.scene_tokens e where e.scene_id = s.id and e.kind = 'marker') c
        where s.id = $2::uuid and s.adventure_id = $1::uuid returning id`,
      [adventureId, sceneId, adversaryId, quantity, numbered],
    ),
  );
  return rows.length > 0;
}

export interface InScene {
  tokenId: string;
  adversaryId: string;
  kind: Kind;
  name: string;
  number: number | null;
  conditions: string[];
  hpMarked: number;
  sheet: Sheet;
}

/** What is placed in a scene, with its sheet: the Games Master's view only */
export async function inScene(adventureId: string, sceneId: string, run: Run = withDatabase): Promise<InScene[]> {
  const rows = await run((x) =>
    x.all(
      `select t.id as token_id, t.number, t.conditions, t.hp_marked, a.id as adversary_id, a.kind, a.name, a.sheet
         from v2.scene_tokens t join v2.scenes s on s.id = t.scene_id and s.adventure_id = $1::uuid
         join v2.adversaries a on a.id = t.adversary_id
        where t.scene_id = $2::uuid
        order by lower(a.name), t.number nulls first, t.created_at, t.id`,
      [adventureId, sceneId],
    ),
  );
  return rows.map((r) => ({
    tokenId: r.token_id as string,
    adversaryId: r.adversary_id as string,
    kind: r.kind as Kind,
    name: r.name as string,
    number: r.number == null ? null : Number(r.number),
    conditions: Array.isArray(r.conditions) ? (r.conditions as string[]) : [],
    hpMarked: Number(r.hp_marked),
    sheet: cleanSheet(r.kind as Kind, r.sheet),
  }));
}

/** Sets how many HP slots are marked on one placed adversary (0 to its HP). Returns the stored value, or null if it isn't one. */
export async function setHpMarked(adventureId: string, tokenId: string, marked: number, run: Run = withDatabase): Promise<number | null> {
  const rows = await run((x) =>
    x.all(
      `update v2.scene_tokens t set hp_marked = least(greatest($3::int, 0), greatest((a.sheet ->> 'hp')::int, 0))
         from v2.scenes s, v2.adversaries a
        where t.id = $2::uuid and s.id = t.scene_id and s.adventure_id = $1::uuid and a.id = t.adversary_id and a.kind = 'adversary'
        returning t.hp_marked`,
      [adventureId, tokenId, marked],
    ),
  );
  return rows[0] ? Number(rows[0].hp_marked) : null;
}

/** For the budget: adversaries placed in a scene, by type */
export const placedTypes = (items: InScene[]): Placed[] => {
  const counts = new Map<string, number>();
  for (const i of items) if (i.kind === "adversary" && typeDef(i.sheet.type)) counts.set(i.sheet.type, (counts.get(i.sheet.type) ?? 0) + 1);
  return [...counts].map(([type, count]) => ({ type, count }));
};
