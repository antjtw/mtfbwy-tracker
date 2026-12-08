"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { emailProblem, maskEmail, passwordMessage, usernameProblem, EMAIL_UPDATES_WORDING } from "@/lib/accounts/rules";
import { Field, NETWORK_NOTICE, Notice, pending, postJson, ShowPassword, useBusy } from "./parts";

type Errors = { username?: string; email?: string; password?: string; invite?: string };

export function SignUpForm({ inviteRequired = false, next = "" }: { inviteRequired?: boolean; next?: string }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState("");
  const [show, setShow] = useState(false);
  const [updates, setUpdates] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Errors = {};
    const u = usernameProblem(username);
    if (u) local.username = u;
    const m = emailProblem(email);
    if (m) local.email = m;
    const p = passwordMessage(password);
    if (p) local.password = p;
    if (inviteRequired && !invite.trim()) local.invite = "Enter your invite code";
    setErrors(local);
    setNotice(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    const { status, data } = await postJson("/api/account/signup", { username, email, password, emailUpdates: updates, invite, next });
    setBusy(false);
    if (status === 200) {
      pending.set({ email: email.trim() });
      return router.push(`/confirm-email?to=${encodeURIComponent(maskEmail(email.trim()))}`);
    }
    if (status === 400 && data.fields) return setErrors(data.fields as Errors);
    setNotice(status === 429 ? String(data.message ?? "Too many tries. Wait a few minutes and try again.") : status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t create the account. Try again in a moment."));
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && (
        <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Something went wrong"} onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}
      {inviteRequired && <Field label="Invite code" hint="The closed beta is invite only. Your code came with your invitation" name="invite" value={invite} onChange={setInvite} error={errors.invite} autoComplete="off" autoFocus />}
      <Field label="Choose a username" name="username" value={username} onChange={setUsername} error={errors.username} autoComplete="username" autoFocus={!inviteRequired} />
      <Field label="Email address" name="email" type="email" inputMode="email" value={email} onChange={setEmail} error={errors.email} autoComplete="email" />
      <Field
        label="Create a password"
        hint="Must be at least 8 characters and contain at least one number, one uppercase letter. Passwords are case sensitive"
        name="password"
        type={show ? "text" : "password"}
        value={password}
        onChange={setPassword}
        error={errors.password}
        autoComplete="new-password"
      />
      <ShowPassword checked={show} onChange={setShow} />
      <div className="field">
        <p className="label-like">Stay up to date</p>
        <p className="hint">
          We may use your email address to send updates about rule changes and new features, and will not use it for anything else. If we plan to use your email for other purposes, we’ll ask for your consent again
        </p>
        <label className="check">
          <input type="checkbox" checked={updates} onChange={(e) => setUpdates(e.target.checked)} aria-label={EMAIL_UPDATES_WORDING} />
          I consent to emails
        </label>
      </div>
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Signing up…" : "Sign up"}
        </button>
      </div>
    </form>
  );
}
