"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { usernameProblem, USERNAME_HINT } from "@/lib/accounts/rules";
import { Field, focusFirstInvalid, NETWORK_NOTICE, Notice, postJson, useBusy } from "./parts";

/** The account page's "Username": change it whenever you like. It is public to the people you play with. */
export function UsernameForm({ current }: { current: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(current);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setNotice(null);
    const problem = usernameProblem(username);
    setError(problem ?? undefined);
    if (problem) return focusFirstInvalid();
    setBusy(true);
    const { status, data } = await postJson("/api/account/username", { username });
    setBusy(false);
    if (status === 200) {
      setSaved(true);
      return router.refresh();
    }
    if (status === 400 && data.fields) {
      setError((data.fields as { username?: string }).username);
      return focusFirstInvalid();
    }
    setNotice(status === 0 ? NETWORK_NOTICE.text : status === 429 ? "You’ve changed it a few times just now. Wait a little and try again." : "We couldn’t save that. Try again in a moment.");
  }

  return (
    <section className="section" aria-labelledby="username-h">
      <h2 id="username-h">Username</h2>
      <p className="sub">The people you play with see this name. Once it changes, use the new one to log in.</p>
      {notice && <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Couldn’t change it"} onClose={() => setNotice(null)}>{notice}</Notice>}
      <form onSubmit={submit} noValidate className="stack">
        <Field label="Username" hint={USERNAME_HINT} name="username" value={username} onChange={(v) => { setUsername(v); setSaved(false); }} error={error} autoComplete="username" />
        <div className="actions">
          <button className="btn" type="submit" disabled={busy || username === current}>{busy ? "Saving…" : "Save username"}</button>
        </div>
        {saved && <p className="sub" role="status">Saved.</p>}
      </form>
    </section>
  );
}
