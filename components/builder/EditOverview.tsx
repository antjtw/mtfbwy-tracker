"use client";

import Link from "next/link";
import { PageHeading } from "@/components/PageHeading";
import type { Task } from "@/lib/hero/overview";
import type { StepKey } from "@/lib/hero/steps";

/** The parts of a Hero that are fixed once it has taken a level: who they are and how they were built. Name and equipment stay open. */
export const LOCKED_AT_LEVEL_2: readonly StepKey[] = ["species", "origin", "path", "career", "traits", "powers"];

/**
 * Where "Edit this Hero" lands: the name and the build as a task list, like creating a Hero. At level 1 every part can be changed
 * (a mistake at the start is easy to fix); once the Hero has taken a level, the build is locked and only the name and equipment stay open.
 */
export function EditOverview({ characterId, name, onName, tasks, locked, busy, saveError, saved, onSave }: {
  characterId: string;
  name: string;
  onName: (v: string) => void;
  tasks: Task[];
  locked: boolean;
  busy: boolean;
  saveError: string | null;
  saved: string[] | null;
  onSave: () => void;
}) {
  return (
    <>
      <PageHeading title="Edit your Hero" eyebrow="Edit your Hero">
        <p className="lede">{locked ? "Your Hero has taken a level, so who they are is settled. You can still rename them and change their equipment." : "Change anything you like while your Hero is still at level 1."}</p>
      </PageHeading>

      <div className="stack">
        <div className="field">
          <label htmlFor="hero-name">Name</label>
          <input id="hero-name" value={name} maxLength={80} autoComplete="off" onChange={(e) => onName(e.target.value)} />
        </div>

        <p className="hint"><Link className="standalone" href={`/c/${characterId}/level-up`}>Level up this Hero</Link></p>

        <section aria-labelledby="edit-build-heading" className="task-section">
          <h2 id="edit-build-heading" className="task-heading">Your Hero</h2>
          <ol className="task-list">
            {tasks.map((t) => {
              const isLocked = locked && LOCKED_AT_LEVEL_2.includes(t.step as StepKey);
              const href = t.step === "equipment" ? `/c/${characterId}/equipment` : `?step=${t.step}${t.part && t.part !== "pick" ? `&part=${t.part}` : ""}`;
              return (
                <li key={t.step}>
                  {isLocked || !t.titleIsLink ? <span className="task-link plain">{t.title}</span> : <Link href={href} className="task-link" aria-describedby={`edit-task-${t.step}`}>{t.title}</Link>}
                  <span className={`tag ${t.state === "done" ? "gold" : ""}`}>{isLocked ? "Locked" : t.tag}</span>
                  <span className="task-summary" id={`edit-task-${t.step}`}>{t.summary}</span>
                  {!isLocked && !t.titleIsLink && <Link href={href} className="task-change">{t.linkText}</Link>}
                </li>
              );
            })}
          </ol>
        </section>

        {saveError && <p className="err-text" role="alert">{saveError}</p>}
        {saved && (
          <div className="note" role="status">
            <strong>Saved.</strong> {saved.length ? "Still to sort before this Hero is complete:" : ""}
            <ul>{saved.map((m, n) => <li key={n}>{m}</li>)}</ul>
          </div>
        )}
        <div className="actions">
          <button type="button" className="btn" disabled={busy || !name.trim()} onClick={onSave}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </div>
      <p className="section"><Link className="standalone" href={`/c/${characterId}`}>Back to the hero sheet</Link></p>
    </>
  );
}
