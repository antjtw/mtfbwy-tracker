import { NextResponse } from "next/server";
import { adminClient } from "@/lib/accounts/clients";
import { isUuid, requireGm } from "@/lib/groups/gmAuth";
import { getScene, MAP_BUCKET, updateScene } from "@/lib/groups/scenes";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
/** The page shrinks maps before sending, because a request to the site can't be much bigger than this */
const MAX_BYTES = 4_400_000;

/** Replaces a scene's map with the image in the request body */
export async function POST(req: Request, { params }: { params: Promise<{ aid: string; sid: string }> }) {
  const { aid, sid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  if (!isUuid(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const scene = await getScene(aid, sid);
  if (!scene) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim();
  const ext = TYPES[type];
  if (!ext) return NextResponse.json({ error: "invalid_type" }, { status: 400 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const path = `${aid}/${sid}-${Date.now()}.${ext}`;
  const store = adminClient().storage.from(MAP_BUCKET);
  const up = await store.upload(path, bytes, { contentType: type, upsert: false });
  if (up.error) return NextResponse.json({ error: "upload_failed" }, { status: 502 });
  const saved = await updateScene(aid, sid, { mapPath: path });
  if (scene.mapPath) await store.remove([scene.mapPath]).catch(() => undefined);
  return NextResponse.json({ scene: saved });
}
