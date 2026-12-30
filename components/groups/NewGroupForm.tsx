"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { BLURB_MAX, groupOnlyProblems, type GroupProblems } from "@/lib/groups/rules";
import { Field, NETWORK_NOTICE, Notice, postJson, useBusy } from "@/components/account/parts";

/** Title, a short description */
export function NewGroupForm({ group }: { /** Present when editing an existing group */ group?: { id: string; title: string; blurb: string; vttUrl: string } }) {
  const router = useRouter();
  const [title, setTitle] = useState(group?.title ?? "");
  const [blurb, setBlurb] = useState(group?.blurb ?? "");
  const [vttUrl, setVttUrl] = useState(group?.vttUrl ?? "");
  const [errors, setErrors] = useState<GroupProblems>({});
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();
  const blurbId = useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local = groupOnlyProblems({ title, blurb, vttUrl });
    setErrors(local);
    setNotice(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    const { status, data } = group ? await putJson(`/api/groups/${group.id}`, { title, blurb, vttUrl }) : await postJson("/api/groups", { title, blurb, vttUrl });
    setBusy(false);
    if (status === 201) return router.push(`/adventure-groups/${data.id}`);
    if (status === 200 && group) {
      router.push(`/adventure-groups/${group.id}`);
      return router.refresh();
    }
    if (status === 400 && data.fields) return setErrors(data.fields as GroupProblems);
    setNotice(status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t create the group. Try again in a moment."));
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && (
        <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Something went wrong"} onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}
      <Field label="Title" name="title" value={title} onChange={setTitle} error={errors.title} autoFocus={!group} />
      <div className={`field ${errors.blurb ? "error" : ""}`}>
        <label htmlFor={blurbId}>Description <span className="optional">(Optional)</span></label>
        <p className="hint">A line or two to tell your players what this group is about</p>
        <textarea id={blurbId} aria-invalid={errors.blurb ? true : undefined} aria-describedby={errors.blurb ? `${blurbId}-err` : undefined} name="blurb" rows={4} maxLength={BLURB_MAX + 100} value={blurb} onChange={(e) => setBlurb(e.target.value)} />
        {errors.blurb && <div className="err" id={`${blurbId}-err`}>{errors.blurb}</div>}
      </div>
      <Field label="Virtual tabletop link" optional hint="Where your game runs, for example your Roll20 or Foundry link. Your players get a Launch game button" name="vttUrl" type="url" inputMode="text" value={vttUrl} onChange={setVttUrl} error={errors.vttUrl} autoComplete="off" />
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>{busy ? (group ? "Saving…" : "Creating…") : group ? "Save changes" : "Create group"}</button>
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
