"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { NETWORK_NOTICE, Notice, useBusy } from "./parts";

const SIZE = 128;

/** Shrinks a picked image to a small centred square in the browser, so only a few kilobytes are stored */
async function toAvatar(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** The account page's "Picture": shown beside your name to the people you play with */
export function AvatarForm({ current, username }: { current: string | null; username: string }) {
  const router = useRouter();
  const id = useId();
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, setBusy } = useBusy();

  async function send(method: "POST" | "DELETE", avatar?: string) {
    setBusy(true);
    setNotice(null);
    setSaved(false);
    try {
      const res = await fetch("/api/account/avatar", { method, headers: { "Content-Type": "application/json" }, body: avatar ? JSON.stringify({ avatar }) : undefined });
      if (res.ok) {
        setSaved(true);
        router.refresh();
      } else {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        setNotice(data.message ?? "We couldn’t save that. Try again in a moment.");
      }
    } catch {
      setNotice(NETWORK_NOTICE.text);
    }
    setBusy(false);
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setNotice("Choose a PNG, JPEG or WebP picture.");
    try {
      await send("POST", await toAvatar(file));
    } catch {
      setNotice("We couldn’t read that picture. Try another one.");
    }
  }

  return (
    <section className="section" aria-labelledby="avatar-h">
      <h2 id="avatar-h">Picture</h2>
      <p className="sub">The people you play with see this beside your name in groups and adventures.</p>
      {notice && <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Couldn’t save it"} onClose={() => setNotice(null)}>{notice}</Notice>}
      <div className="avatar-edit">
        <span className="group-avatar mini big" aria-hidden="true">{current ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={current} alt="" /> : <span>{username.trim().charAt(0).toUpperCase()}</span>}</span>
        <div className="actions">
          <label htmlFor={id} className="btn">{busy ? "Saving…" : current ? "Change picture" : "Add a picture"}</label>
          <input id={id} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} disabled={busy} />
          {current && <button type="button" className="link-action" onClick={() => send("DELETE")} disabled={busy}>Remove</button>}
        </div>
      </div>
      {saved && <p className="sub" role="status">Saved.</p>}
    </section>
  );
}
