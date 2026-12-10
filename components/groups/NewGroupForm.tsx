"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { BLURB_MAX, ERAS, groupProblems, type GroupProblems } from "@/lib/groups/rules";
import { Field, NETWORK_NOTICE, Notice, postJson, useBusy } from "@/components/account/parts";

/** Title, a canon year with BBY or ABY, and a short description */
export function NewGroupForm({ group }: { /** Present when editing an existing group */ group?: { id: string; title: string; year: number; era: string; blurb: string } }) {
  const router = useRouter();
  const [title, setTitle] = useState(group?.title ?? "");
  const [year, setYear] = useState(group ? String(group.year) : "");
  const [era, setEra] = useState<string>(group?.era ?? "BBY");
  const [blurb, setBlurb] = useState(group?.blurb ?? "");
  const [errors, setErrors] = useState<GroupProblems>({});
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();
  const yearId = useId();
  const eraId = useId();
  const blurbId = useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local = groupProblems({ title, year, era, blurb });
    setErrors(local);
    setNotice(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    const { status, data } = group ? await putJson(`/api/groups/${group.id}`, { title, year, era, blurb }) : await postJson("/api/groups", { title, year, era, blurb });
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
      <div className={`field ${errors.year || errors.era ? "error" : ""}`}>
        <label htmlFor={yearId}>Year</label>
        <p className="hint">The canon year your adventures begin, before (BBY) or after (ABY) the Battle of Yavin</p>
        <div className="year-row">
          <input id={yearId} name="year" inputMode="numeric" autoComplete="off" value={year} onChange={(e) => setYear(e.target.value)} aria-invalid={errors.year ? true : undefined} />
          <label htmlFor={eraId} className="sr-only">BBY or ABY</label>
          <select id={eraId} name="era" value={era} onChange={(e) => setEra(e.target.value)}>
            {ERAS.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        {(errors.year || errors.era) && <div className="err">{errors.year ?? errors.era}</div>}
      </div>
      <div className={`field ${errors.blurb ? "error" : ""}`}>
        <label htmlFor={blurbId}>Description (optional)</label>
        <p className="hint">A line or two to tell your players what this adventure is about</p>
        <textarea id={blurbId} name="blurb" rows={4} maxLength={BLURB_MAX + 100} value={blurb} onChange={(e) => setBlurb(e.target.value)} />
        {errors.blurb && <div className="err">{errors.blurb}</div>}
      </div>
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>{busy ? (group ? "Saving…" : "Creating…") : group ? "Save changes" : "Create adventure group"}</button>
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
