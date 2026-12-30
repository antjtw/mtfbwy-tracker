"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { NETWORK_NOTICE } from "@/components/account/parts";

async function send(method: "PATCH" | "DELETE", url: string, body?: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { status: 0, data: {} };
  }
}

/**
 * How one Hero takes part in an adventure group. Its owner switches it active or inactive and chooses whether the other players
 * can read the sheet; the Games Master can switch it active or inactive and take it out of the group, but never changes a sheet.
 */
export function HeroEditForm({ groupId, groupTitle, heroId, heroName, owner, active: startActive, visible: startVisible, ownerName, adventureId }: {
  adventureId?: string; groupId: string; groupTitle: string; heroId: string; heroName: string; owner: boolean; active: boolean; visible: boolean; ownerName: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(startActive);
  const [visible, setVisible] = useState(startVisible);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/groups/${groupId}/heroes/${encodeURIComponent(heroId)}`;
  const fromAdventure = Boolean(adventureId);
  const back = adventureId ? `/adventure-groups/${groupId}/adventures/${adventureId}` : `/adventure-groups/${groupId}`;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = await send("PATCH", url, owner ? { active, visibility: visible ? "group" : "gm", adventureId } : { active, adventureId });
    setBusy(false);
    if (res.status === 200) {
      setSaved(true);
      return router.refresh();
    }
    setError(res.status === 0 ? NETWORK_NOTICE.text : "Couldn’t save that. Try again.");
  }

  async function unassign() {
    setBusy(true);
    const res = await send("DELETE", adventureId ? `${url}?adventure=${adventureId}` : url);
    setBusy(false);
    if (res.status === 200) return router.push(back);
    dialog.current?.close();
    setError(res.status === 0 ? NETWORK_NOTICE.text : "Couldn’t do that. Try again.");
  }

  const verb = "Remove";
  return (
    <>
      <form onSubmit={save} className="stack" noValidate>
        <div className="hero-switches">
          <label className="switch">
            <input type="checkbox" role="switch" aria-describedby={error ? "hero-edit-err" : undefined} checked={active} onChange={(e) => setActive(e.target.checked)} />
            <span>
              <strong>Active</strong>
              <span className="hint block">Active heroes are in play. Switch off when {heroName} sits a session out; you can bring them back any time.</span>
            </span>
          </label>
          {owner && (
            <label className="switch">
              <input type="checkbox" role="switch" aria-describedby={error ? "hero-edit-err" : undefined} checked={visible} onChange={(e) => setVisible(e.target.checked)} />
              <span>
                <strong>Character sheet visible to players</strong>
                <span className="hint block">Other players can open the sheet and read it. Your Games Master can always read it. Nobody else can change it. Your species, origin, path and career are never listed on the group page.</span>
              </span>
            </label>
          )}
        </div>
        {error && <div className="err" id="hero-edit-err" role="alert">{error}</div>}
        <div className="actions hero-actions">
          <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <button className="btn quiet" type="button" onClick={() => router.push(back)}>{fromAdventure ? "Back to the adventure" : "Back to the group"}</button>
          {saved && <span className="hint" role="status">Saved</span>}
        </div>
      </form>

      <div className="danger-zone">
        <h2 className="group-h">{fromAdventure ? "Remove from the adventure" : "Remove from the group"}</h2>
        <p className="hint">{owner ? `Takes ${heroName} out of ${fromAdventure ? "this adventure" : "this group"}.` : `Takes ${heroName} out of ${fromAdventure ? "this adventure" : "this group"}. ${ownerName} can bring them back.`}</p>
        <button className="btn danger" type="button" onClick={() => dialog.current?.showModal()}>{verb} {heroName}</button>
      </div>

      <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirm-h" onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
        <div className="confirm-body">
          <h2 id="confirm-h">{verb} {heroName}?</h2>
          <p>{heroName} will leave {fromAdventure ? "this adventure" : groupTitle}.</p>
          <ul>
            <li>They won’t be available in the VTT for this game.</li>
            <li>The Games Master and other players will no longer see them {fromAdventure ? "in the adventure" : "in the group"}.</li>
            <li>Nothing on their sheet changes, and they can be assigned again later.</li>
          </ul>
          <div className="actions">
            <button className="btn danger" type="button" onClick={unassign} disabled={busy}>{busy ? "Working…" : verb}</button>
            <button className="btn quiet" type="button" onClick={() => dialog.current?.close()}>Keep them in</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
