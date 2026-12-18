import { NextResponse } from "next/server";
import { requireMember } from "@/lib/groups/gmAuth";
import { liveScene } from "@/lib/groups/scenes";

export const dynamic = "force-dynamic";

/** The scene players are looking at now (null when none), for anyone in the adventure's group */
export async function GET(_req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireMember(aid);
  if (!gate.ok) return gate.res;
  const s = await liveScene(aid).catch(() => null);
  return NextResponse.json({ scene: s ? { id: s.id, name: s.name, mapUrl: s.mapUrl, gridOn: s.gridOn, gridSize: s.gridSize, gridX: s.gridX, gridY: s.gridY } : null });
}
