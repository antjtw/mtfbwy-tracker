import { NextResponse } from "next/server";
import { adminClient } from "@/lib/accounts/clients";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";
import { getScene, MAP_BUCKET, removeScene, updateScene, type ScenePatch } from "@/lib/groups/scenes";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ aid: string; sid: string }> };

const int = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

/** Edits a scene: any of { name, gridOn, gridSize (10 to 400), gridX, gridY } */
export async function PATCH(req: Request, { params }: Ctx) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const patch: ScenePatch = {};
  if ("name" in b) {
    const name = typeof b.name === "string" ? b.name.trim() : "";
    if (!name || name.length > 80) return NextResponse.json({ error: "invalid_name" }, { status: 400 });
    patch.name = name;
  }
  if ("gridOn" in b) {
    if (typeof b.gridOn !== "boolean") return NextResponse.json({ error: "invalid" }, { status: 400 });
    patch.gridOn = b.gridOn;
  }
  for (const [key, min, max] of [["gridSize", 10, 400], ["gridX", 0, 400], ["gridY", 0, 400]] as const) {
    if (!(key in b)) continue;
    const v = int(b[key], min, max);
    if (v === null) return NextResponse.json({ error: "invalid", field: key }, { status: 400 });
    patch[key] = v;
  }
  for (const key of ["startX", "startY"] as const) {
    if (!(key in b)) continue;
    const v = b[key];
    if (v !== null && !(typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 20000)) return NextResponse.json({ error: "invalid", field: key }, { status: 400 });
    patch[key] = v === null ? null : Math.round(v);
  }
  const scene = await updateScene(aid, sid, patch);
  return scene ? NextResponse.json({ scene }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}

/** The Games Master removes a scene (the page asks them to confirm first) */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const scene = await getScene(aid, sid);
  if (!scene) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!(await removeScene(aid, sid))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (scene.mapPath) await adminClient().storage.from(MAP_BUCKET).remove([scene.mapPath]).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
