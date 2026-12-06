import { NextResponse } from "next/server";
import { getRole } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GM only. Downloads everything the tracker holds as one JSON file: a restore point before changing the database. */
export async function GET() {
  const role = await getRole();
  if (role !== "gm") return NextResponse.json({ error: role ? "forbidden" : "unauthorised" }, { status: role ? 403 : 401 });
  try {
    const backup = await getStore().exportAll();
    const day = backup.exportedAt.slice(0, 10);
    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="mtfbwy-backup-${day}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    const err = e as { message?: string; code?: string };
    return NextResponse.json({ error: "database", message: err.message ?? "unknown", code: err.code }, { status: 500 });
  }
}
