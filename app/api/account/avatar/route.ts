import { AVATAR_MAX, AVATAR_PATTERN, setAvatar } from "@/lib/accounts/db";
import { json, notConfigured, readBody } from "@/lib/accounts/http";
import { getAccount } from "@/lib/accounts/session";

export const dynamic = "force-dynamic";

/** Sets the signed-in person's picture: { avatar: "data:image/jpeg;base64,..." }, already resized small by the browser */
export async function POST(req: Request) {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account?.profile) return json({ error: "unauthorised" }, 401);
  const avatar = (await readBody(req)).avatar;
  if (typeof avatar !== "string" || avatar.length > AVATAR_MAX || !AVATAR_PATTERN.test(avatar)) return json({ error: "validation", message: "Choose a smaller picture (PNG, JPEG or WebP)." }, 400);
  await setAvatar(account.userId, avatar);
  return json({ ok: true });
}

/** Removes the picture */
export async function DELETE() {
  const off = notConfigured();
  if (off) return off;
  const account = await getAccount();
  if (!account?.profile) return json({ error: "unauthorised" }, 401);
  await setAvatar(account.userId, null);
  return json({ ok: true });
}
