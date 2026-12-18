import type { Executor } from "@/lib/migrate";
import { withDatabase } from "@/lib/pgExecutor";

type Run = <T>(fn: (x: Executor) => Promise<T>) => Promise<T>;

export interface Scene {
  id: string;
  name: string;
  /** Where the map image can be loaded from, when one has been uploaded */
  mapUrl: string | null;
  mapPath: string | null;
  gridOn: boolean;
  gridSize: number;
  gridX: number;
  gridY: number;
  /** Where Heroes first appear (map pixels), when the Games Master has set it */
  startX: number | null;
  startY: number | null;
  /** The scene players are looking at now */
  live: boolean;
}

export const MAP_BUCKET = "maps";
export const mapUrl = (path: string | null) => (path && process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL}/storage/v1/object/public/${MAP_BUCKET}/${path}` : null);

const toScene = (r: Record<string, unknown>): Scene => ({
  id: r.id as string,
  name: r.name as string,
  mapPath: (r.map_path as string | null) ?? null,
  mapUrl: mapUrl((r.map_path as string | null) ?? null),
  gridOn: r.grid_on === true,
  gridSize: Number(r.grid_size),
  gridX: Number(r.grid_x),
  gridY: Number(r.grid_y),
  startX: r.start_x == null ? null : Number(r.start_x),
  startY: r.start_y == null ? null : Number(r.start_y),
  live: r.live === true,
});

const SELECT = `select s.*, (a.active_scene_id = s.id) as live from v2.scenes s join v2.adventures a on a.id = s.adventure_id`;

export async function listScenes(adventureId: string, run: Run = withDatabase): Promise<Scene[]> {
  const rows = await run((x) => x.all(`${SELECT} where s.adventure_id = $1::uuid order by s.position, s.created_at`, [adventureId]));
  return rows.map(toScene);
}

export async function getScene(adventureId: string, sceneId: string, run: Run = withDatabase): Promise<Scene | null> {
  const rows = await run((x) => x.all(`${SELECT} where s.adventure_id = $1::uuid and s.id = $2::uuid`, [adventureId, sceneId]));
  return rows[0] ? toScene(rows[0]) : null;
}

/** The scene live for players, or null when none has been launched */
export async function liveScene(adventureId: string, run: Run = withDatabase): Promise<Scene | null> {
  const rows = await run((x) => x.all(`${SELECT} where a.id = $1::uuid and s.id = a.active_scene_id`, [adventureId]));
  return rows[0] ? toScene(rows[0]) : null;
}

export async function createScene(adventureId: string, name: string, run: Run = withDatabase): Promise<Scene> {
  const rows = await run((x) =>
    x.all("insert into v2.scenes (adventure_id, name, position) values ($1::uuid, $2, coalesce((select max(position) + 1 from v2.scenes where adventure_id = $1::uuid), 0)) returning id", [adventureId, name]),
  );
  return (await getScene(adventureId, rows[0].id as string, run))!;
}

export interface ScenePatch {
  name?: string;
  gridOn?: boolean;
  gridSize?: number;
  gridX?: number;
  gridY?: number;
  startX?: number | null;
  startY?: number | null;
  mapPath?: string | null;
}

export async function updateScene(adventureId: string, sceneId: string, p: ScenePatch, run: Run = withDatabase): Promise<Scene | null> {
  const sets: string[] = [];
  const vals: unknown[] = [adventureId, sceneId];
  const add = (col: string, v: unknown) => {
    vals.push(v);
    sets.push(`${col} = $${vals.length}`);
  };
  if (p.name !== undefined) add("name", p.name);
  if (p.gridOn !== undefined) add("grid_on", p.gridOn);
  if (p.gridSize !== undefined) add("grid_size", p.gridSize);
  if (p.gridX !== undefined) add("grid_x", p.gridX);
  if (p.gridY !== undefined) add("grid_y", p.gridY);
  if (p.startX !== undefined) add("start_x", p.startX);
  if (p.startY !== undefined) add("start_y", p.startY);
  if (p.mapPath !== undefined) add("map_path", p.mapPath);
  if (sets.length) await run((x) => x.all(`update v2.scenes set ${sets.join(", ")} where adventure_id = $1::uuid and id = $2::uuid`, vals));
  return getScene(adventureId, sceneId, run);
}

/** The Games Master removes one of their scenes. If it was live, players go back to "Scene not loaded yet". */
export async function removeScene(adventureId: string, sceneId: string, run: Run = withDatabase): Promise<boolean> {
  await run((x) => x.all("update v2.adventures set active_scene_id = null where id = $1::uuid and active_scene_id = $2::uuid", [adventureId, sceneId]));
  const rows = await run((x) => x.all("delete from v2.scenes where adventure_id = $1::uuid and id = $2::uuid returning id", [adventureId, sceneId]));
  return rows.length > 0;
}

/** Makes a scene the one players see (or none, with null). False when the scene isn't in the adventure. */
export async function setLiveScene(adventureId: string, sceneId: string | null, run: Run = withDatabase): Promise<boolean> {
  if (sceneId === null) {
    await run((x) => x.all("update v2.adventures set active_scene_id = null where id = $1::uuid", [adventureId]));
    return true;
  }
  const rows = await run((x) =>
    x.all("update v2.adventures a set active_scene_id = s.id from v2.scenes s where a.id = $1::uuid and s.id = $2::uuid and s.adventure_id = a.id returning a.id", [adventureId, sceneId]),
  );
  return rows.length > 0;
}
