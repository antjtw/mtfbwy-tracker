"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EMAIL_UPDATES_WORDING } from "@/lib/accounts/rules";
import { Field, NETWORK_NOTICE, Notice, postJson, useBusy } from "./parts";

export function AccountActions({ emailUpdates, hasPassword = true, username = "" }: { emailUpdates: boolean; /** An account that only signs in with Google or Discord has no password to confirm with: it types its username instead */ hasPassword?: boolean; username?: string }) {
  const router = useRouter();
  const [updates, setUpdates] = useState(emailUpdates);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();

  async function toggle(on: boolean) {
    setUpdates(on);
    setSaved(false);
    const { status } = await postJson("/api/account/preferences", { emailUpdates: on });
    if (status === 200) setSaved(true);
    else setUpdates(!on);
  }

  async function remove(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return setError(hasPassword ? "You must enter your password" : "Type your username to confirm");
    setError(null);
    setBusy(true);
    const { status, data } = await postJson("/api/account/delete", hasPassword ? { password } : { confirmUsername: password });
    setBusy(false);
    if (status === 200) {
      router.push("/log-in");
      return router.refresh();
    }
    setError(status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t delete your account. Try again."));
  }

  return (
    <>
      <section className="section">
        <h2>Update emails</h2>
        <label className="check">
          <input type="checkbox" checked={updates} onChange={(e) => toggle(e.target.checked)} aria-label={EMAIL_UPDATES_WORDING} />
          I consent to emails about rule changes and new features
        </label>
        {saved && <p className="sub" role="status">Saved.</p>}
      </section>

      <section className="section">
        <h2>Your data</h2>
        <p className="sub">Download everything we hold about you as a file: your account details, your consent record and the Heroes you’ve claimed.</p>
        <p>
          <a className="btn" href="/api/account/export" download>
            Download my data
          </a>
        </p>
      </section>

      <section className="section">
        <h2>Delete your account</h2>
        <p className="sub">This removes your login and profile and frees up the players you claimed. Your Heroes stay with the game. To have them removed too, message the GM.</p>
        {!confirming ? (
          <p>
            <button className="btn" type="button" onClick={() => setConfirming(true)}>
              Delete my account
            </button>
          </p>
        ) : (
          <form onSubmit={remove} noValidate className="stack">
            {error && <Notice title="Couldn’t delete your account" onClose={() => setError(null)}>{error}</Notice>}
            <Field label={hasPassword ? "Enter your password to confirm" : `Type your username (${username}) to confirm`} name="password" type={hasPassword ? "password" : "text"} value={password} onChange={setPassword} autoComplete={hasPassword ? "current-password" : "off"} autoFocus />
            <div className="actions">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? "Deleting…" : "Delete my account for good"}
              </button>{" "}
              <button className="btn" type="button" onClick={() => { setConfirming(false); setPassword(""); setError(null); }}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
