import { NextResponse } from "next/server";
import { logAdventure } from "@/lib/groups/dashboard";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";
import { getScene, setLiveScene } from "@/lib/groups/scenes";

export const dynamic = "force-dynamic";

/** The Games Master puts a scene in front of the players: { sceneId }, or { sceneId: null } to clear the screen */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const sceneId = b.sceneId === null ? null : typeof b.sceneId === "string" && isUuid(b.sceneId) ? b.sceneId : undefined;
  if (sceneId === undefined) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const scene = sceneId ? await getScene(aid, sceneId) : null;
  if (sceneId && !scene) return NextResponse.json({ error: "not_found" }, { status: 404 });
  await setLiveScene(aid, sceneId);
  await logAdventure(aid, gate.userId, "scene", { name: scene?.name ?? null });
  return NextResponse.json({ ok: true, sceneId });
}
