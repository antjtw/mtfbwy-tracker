import { NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/groups/gmAuth";
import { liveScene } from "@/lib/groups/scenes";
import { tokensForScene } from "@/lib/groups/tokens";

export const dynamic = "force-dynamic";

/** The scene players are looking at now (null when none) with its tokens, for anyone in the adventure's group */
export async function GET(_req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireMemberAccess(aid);
  if (!gate.ok) return gate.res;
  const s = await liveScene(aid).catch(() => null);
  if (!s) return NextResponse.json({ scene: null, tokens: [], gm: gate.gm });
  const tokens = await tokensForScene(aid, s.id, gate.userId, gate.gm).catch(() => []);
  return NextResponse.json({ scene: { id: s.id, name: s.name, mapUrl: s.mapUrl, gridOn: s.gridOn, gridSize: s.gridSize, gridX: s.gridX, gridY: s.gridY }, tokens, gm: gate.gm });
}
