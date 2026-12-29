import { NextResponse } from "next/server";
import { requireGm } from "@/lib/groups/gmAuth";
import { createShip } from "@/lib/nav/server";
import { readShip } from "@/lib/nav/shipInput";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ aid: string }> }) {
  const { aid } = await params;
  const gate = await requireGm(aid);
  if (!gate.ok) return gate.res;
  const ship = readShip(await req.json().catch(() => null));
  if ("error" in ship) return NextResponse.json({ error: ship.error }, { status: 400 });
  return NextResponse.json({ ship: await createShip(aid, ship) });
}
