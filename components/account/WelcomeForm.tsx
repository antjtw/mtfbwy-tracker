"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { usernameProblem } from "@/lib/accounts/rules";
import { EmailUpdatesField, Field, focusFirstInvalid, NETWORK_NOTICE, Notice, postJson, useBusy } from "./parts";

/** The last step of a first sign-in with Google or Discord: pick a username */
export function WelcomeForm({ next }: { next: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [updates, setUpdates] = useState(false);
  const [errors, setErrors] = useState<{ username?: string }>({});
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: typeof errors = {};
    const u = usernameProblem(username);
    if (u) local.username = u;
    setErrors(local);
    setNotice(null);
    if (Object.keys(local).length) return focusFirstInvalid();
    setBusy(true);
    const { status, data } = await postJson("/api/account/complete", { username, emailUpdates: updates, next });
    setBusy(false);
    if (status === 200) {
      router.replace(String(data.next ?? "/"));
      return router.refresh();
    }
    if (status === 400 && data.fields) {
      setErrors(data.fields as typeof errors);
      return focusFirstInvalid();
    }
    setNotice(status === 0 ? NETWORK_NOTICE.text : status === 429 ? "Too many tries. Wait a few minutes and try again." : String(data.message ?? "We couldn’t finish setting up your account. Try again in a moment."));
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Something went wrong"} onClose={() => setNotice(null)}>{notice}</Notice>}
            <Field label="Choose a username" name="username" value={username} onChange={setUsername} error={errors.username} autoComplete="username" autoFocus />
      <EmailUpdatesField checked={updates} onChange={setUpdates} />
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Continue"}</button>
      </div>
    </form>
  );
}
