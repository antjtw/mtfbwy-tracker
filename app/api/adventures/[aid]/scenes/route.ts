import { NextResponse } from "next/server";
import { createScene, listScenes } from "@/lib/groups/scenes";
import { requireGm } from "@/lib/groups/gmAuth";

export const dynamic = "force-dynamic";

/** The adventure's scenes, for its Games Master */
export async function GET(_req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  return NextResponse.json({ scenes: await listScenes(aid) });
}

/** Adds a scene: { name } */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || name.length > 80) return NextResponse.json({ error: "invalid_name" }, { status: 400 });
  return NextResponse.json({ scene: await createScene(aid, name) });
}
