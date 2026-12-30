"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { BLURB_MAX, adventureProblems, parseYear, type GroupProblems } from "@/lib/groups/rules";
import { Field, NETWORK_NOTICE, Notice, postJson, useBusy } from "@/components/account/parts";

/** Title, a canon year ("19 BBY" or "3 ABY"), an optional description and whether the adventure is active */
export function NewAdventureForm({ groupId }: { groupId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [year, setYear] = useState("");
  const [blurb, setBlurb] = useState("");
  const [active, setActive] = useState(true);
  const [errors, setErrors] = useState<GroupProblems>({});
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();
  const blurbId = useId();
  const activeId = useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const parsed = parseYear(year);
    const local = adventureProblems({ title, year: parsed?.year, era: parsed?.era, blurb });
    if (!parsed) local.year = "Enter the year like 19 BBY or 3 ABY";
    setErrors(local);
    if (Object.keys(local).length || !parsed) return;
    setBusy(true);
    const { status, data } = await postJson(`/api/groups/${groupId}/adventures`, { title, year: parsed.year, era: parsed.era, blurb, active });
    setBusy(false);
    if (status === 201) {
      router.push(`/adventure-groups/${groupId}`);
      return router.refresh();
    }
    if (status === 400 && data.fields) return setErrors(data.fields as GroupProblems);
    setNotice(status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t start the adventure. Try again in a moment."));
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && (
        <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Something went wrong"} onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}
      <Field label="Adventure title" name="title" value={title} onChange={setTitle} error={errors.title} autoFocus />
      <Field label="Year" hint="The canon year it begins, for example 19 BBY or 3 ABY" name="year" value={year} onChange={setYear} error={errors.year ?? errors.era} autoComplete="off" />
      <div className={`field ${errors.blurb ? "error" : ""}`}>
        <label htmlFor={blurbId}>Description <span className="optional">(Optional)</span></label>
        <textarea id={blurbId} aria-invalid={errors.blurb ? true : undefined} aria-describedby={errors.blurb ? `${blurbId}-err` : undefined} name="blurb" rows={4} maxLength={BLURB_MAX + 100} value={blurb} onChange={(e) => setBlurb(e.target.value)} />
        {errors.blurb && <div className="err" id={`${blurbId}-err`}>{errors.blurb}</div>}
      </div>
      <div className="field">
        <label htmlFor={activeId} className="switch">
          <input id={activeId} type="checkbox" role="switch" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span>Active adventure</span>
        </label>
        <p className="hint">Active adventures show under Current. Switch this off to file it under Past adventures.</p>
      </div>
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Starting…" : "Start adventure"}</button>
      </div>
    </form>
  );
}
