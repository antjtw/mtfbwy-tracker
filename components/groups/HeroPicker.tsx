"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { NETWORK_NOTICE, postJson } from "@/components/account/parts";

export interface HeroChoice {
  id: string;
  name: string;
  description: string;
}

/**
 * Pick which of your Heroes goes to a group. Used to join from an invite link (mode "join") and to bring another Hero afterwards (mode "change").
 */
export function HeroPicker({ mode, heroes, groupId, adventureId, code, current }: { mode: "join" | "change"; heroes: HeroChoice[]; groupId?: string; adventureId?: string; code?: string; current?: string | null }) {
  const router = useRouter();
  const id = useId();
  const [heroId, setHeroId] = useState(mode === "change" ? heroes[0]?.id ?? "" : current ?? heroes[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = mode === "join" ? await postJson("/api/groups/join", { code, heroId }) : await putJson(`/api/groups/${groupId}/hero`, { heroId, adventureId });
    setBusy(false);
    if (res.status === 200) {
      if (mode === "join") return router.push(`/adventure-groups/${res.data.id}`);
      setSaved(true);
      return router.refresh();
    }
    setError(res.status === 0 ? NETWORK_NOTICE.text : String(res.data.message ?? "Something went wrong. Try again."));
  }

  return (
    <form onSubmit={submit} className="stack hero-picker" noValidate>
      <div className={`field ${error ? "error" : ""}`}>
        <label htmlFor={id}>{mode === "join" ? "Which Hero are you bringing?" : "Which Hero?"}</label>
        <select id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} value={heroId} onChange={(e) => setHeroId(e.target.value)}>
          {mode === "join" && <option value="">None yet, I’ll add one later</option>}
          {heroes.map((h) => <option key={h.id} value={h.id}>{h.name}{h.description ? `, ${h.description}` : ""}</option>)}
        </select>
        {error && <div className="err" id={`${id}-err`} role="alert">{error}</div>}
      </div>
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : mode === "join" ? "Join this group" : adventureId ? "Add to this adventure" : "Add to this group"}</button>
        {saved && <span className="hint" role="status">Saved</span>}
      </div>
    </form>
  );
}

async function putJson(url: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { status: 0, data: {} };
  }
}
