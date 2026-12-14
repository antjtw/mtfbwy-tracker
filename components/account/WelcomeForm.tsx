"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { EMAIL_UPDATES_WORDING, usernameProblem } from "@/lib/accounts/rules";
import { Field, NETWORK_NOTICE, Notice, postJson, useBusy } from "./parts";

/** The last step of a first sign-in with Google or Discord: pick a username, and give the invite code while the beta is closed */
export function WelcomeForm({ inviteRequired, next, provider }: { inviteRequired: boolean; next: string; provider?: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [invite, setInvite] = useState("");
  const [updates, setUpdates] = useState(false);
  const [errors, setErrors] = useState<{ username?: string; invite?: string }>({});
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: typeof errors = {};
    const u = usernameProblem(username);
    if (u) local.username = u;
    if (inviteRequired && !invite.trim()) local.invite = "Enter your invite code";
    setErrors(local);
    setNotice(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    const { status, data } = await postJson("/api/account/complete", { username, invite, emailUpdates: updates, next });
    setBusy(false);
    if (status === 200) {
      router.replace(String(data.next ?? "/"));
      return router.refresh();
    }
    if (status === 400 && data.fields) return setErrors(data.fields as typeof errors);
    setNotice(status === 0 ? NETWORK_NOTICE.text : status === 429 ? "Too many tries. Wait a few minutes and try again." : String(data.message ?? "We couldn’t finish setting up your account. Try again in a moment."));
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Something went wrong"} onClose={() => setNotice(null)}>{notice}</Notice>}
      {provider && <p className="hint">You’re signed in with {provider}. One more step and you’re in.</p>}
      {inviteRequired && <Field label="Invite code" hint="The closed beta is invite only. Your code came with your invitation" name="invite" value={invite} onChange={setInvite} error={errors.invite} autoComplete="off" autoFocus />}
      <Field label="Choose a username" name="username" value={username} onChange={setUsername} error={errors.username} autoComplete="username" autoFocus={!inviteRequired} />
      <label className="check">
        <input type="checkbox" checked={updates} onChange={(e) => setUpdates(e.target.checked)} aria-label={EMAIL_UPDATES_WORDING} />
        I consent to emails about rule changes and new features
      </label>
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Continue"}</button>
      </div>
    </form>
  );
}
