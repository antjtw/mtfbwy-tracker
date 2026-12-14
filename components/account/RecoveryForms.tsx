"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeading } from "@/components/PageHeading";
import { emailProblem, identifierKind, maskEmail, passwordMessage } from "@/lib/accounts/rules";
import { Field, focusFirstInvalid, NETWORK_NOTICE, Notice, pending, postJson, ShowPassword, useBusy } from "./parts";

export function ForgotForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (identifierKind(identifier) === "empty") return setError("You must enter your username or email address");
    setError(null);
    setBusy(true);
    const { status, data } = await postJson("/api/account/forgot", { identifier });
    setBusy(false);
    if (status === 200) {
      pending.set({ identifier: identifier.trim() });
      return router.push("/forgot-password/sent");
    }
    setNotice(status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "Something went wrong. Try again."));
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && <Notice title={notice === NETWORK_NOTICE.text ? NETWORK_NOTICE.title : "Something went wrong"} onClose={() => setNotice(null)}>{notice}</Notice>}
      <Field label="Username or email address" name="identifier" value={identifier} onChange={setIdentifier} error={error} autoComplete="username" autoFocus />
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send reset email"}
        </button>
      </div>
    </form>
  );
}

/** How long to wait between emails: Supabase refuses a second one to the same address inside a minute, so we count it down rather than let a press fail */
const COOLDOWN_SECONDS = 60;

/** "Resend" with the confirmation notification the design describes: a repeat press closes and reloads it, and the button waits out the cooldown */
function useResend(send: () => Promise<{ status: number; data: Record<string, unknown> }>) {
  const [state, setState] = useState<{ n: number; ok: boolean; text: string } | null>(null);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const { busy, setBusy } = useBusy();
  useEffect(() => {
    if (until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [until]);
  const wait = Math.max(0, Math.ceil((until - now) / 1000));
  async function resend() {
    if (busy || wait > 0) return;
    setState(null); // closes the old notice so a repeat reloads it
    setBusy(true);
    const { status, data } = await send();
    setBusy(false);
    // The request was accepted, not delivered: the wording says "sent", and the wait starts either way unless nothing got through
    if (status !== 0) {
      setNow(Date.now());
      setUntil(Date.now() + COOLDOWN_SECONDS * 1000);
    }
    setState({ n: Date.now(), ok: status === 200, text: status === 200 ? "Email sent again. It can take a minute to arrive." : status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t send that. Try again in a moment.") });
  }
  const label = busy ? "Sending…" : wait > 0 ? `Send again in ${wait}s` : "Resend email";
  return { state, resend, busy, wait, label };
}

export function ResetSent() {
  const { state, resend, busy, wait, label } = useResend(() => postJson("/api/account/forgot", { identifier: pending.get().identifier ?? "" }));
  // Only an address the person typed themselves is shown back (masked). A username is never turned into an address.
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    const id = pending.get().identifier ?? "";
    setShown(identifierKind(id) === "email" ? maskEmail(id) : null);
  }, []);
  return (
    <>
      <PageHeading title="Password reset">
        <p className="lede">{shown ? `Check your comms, we’ve sent a password reset email to ${shown}.` : "Check your comms, we’ve sent a password reset email."}</p>
        <p className="lede">
          If an account exists with {shown ? "that email address" : "those details"}, you’ll receive a password reset email shortly. Be sure to check your spam folder.
        </p>
      </PageHeading>
      {state && <Notice key={state.n} tone={state.ok ? "ok" : "error"} title={state.ok ? "Email sent" : "Couldn’t send"}>{state.text}</Notice>}
      <div className="actions-only">
        <button className="btn" type="button" onClick={resend} disabled={busy || wait > 0}>
          {label}
        </button>
      </div>
    </>
  );
}

/**
 * Under "Confirm email": send the activation email again. When the link has expired (or was already used) there may be no address
 * remembered in this browser, so it is asked for. "Request accepted" is never worded as "delivered", and help is one click away.
 */
export function ConfirmEmailActions({ expired = false, contact }: { expired?: boolean; contact?: string }) {
  const [typed, setTyped] = useState("");
  const [typedError, setTypedError] = useState<string | undefined>();
  const [remembered, setRemembered] = useState(true);
  useEffect(() => setRemembered(Boolean(pending.get().email)), []);
  const askForAddress = expired || !remembered;
  const { state, resend, busy, wait, label } = useResend(async () => {
    const email = askForAddress ? typed.trim() : pending.get().email;
    return email ? postJson("/api/account/resend", { email }) : { status: 400, data: { message: "We’ve lost track of your address. Enter it to get a new link." } };
  });
  function press() {
    if (askForAddress) {
      const problem = emailProblem(typed);
      setTypedError(problem ?? undefined);
      if (problem) return focusFirstInvalid();
    }
    void resend();
  }
  return (
    <>
      {expired && <Notice title="That link has expired or was already used">If your account is already active, <Link href="/log-in">log in</Link>. If not, we’ll send you a new link.</Notice>}
      {state && <Notice key={state.n} tone={state.ok ? "ok" : "error"} title={state.ok ? "Email sent" : "Couldn’t send"}>{state.text}</Notice>}
      {askForAddress && (
        <div className="stack">
          <Field label="Email address" name="email" type="email" inputMode="email" value={typed} onChange={setTyped} error={typedError} autoComplete="email" autoFocus={expired} />
        </div>
      )}
      <div className="actions-only">
        <button className="btn" type="button" onClick={press} disabled={busy || wait > 0}>
          {label}
        </button>
      </div>
      {contact && <p className="sub">Still nothing after a few minutes? <a href={`mailto:${contact}`}>Contact us</a>.</p>}
    </>
  );
}

export function NewPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const p = passwordMessage(password);
    if (p) return setError(p);
    setError(null);
    setBusy(true);
    const { status, data } = await postJson("/api/account/password", { password });
    setBusy(false);
    if (status === 200) return router.push("/log-in?reset=1");
    if (status === 401) return router.push("/forgot-password?expired=1");
    if (status === 400 && data.fields) return setError(String((data.fields as { password?: string }).password));
    setNotice(status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t change your password. Try again."));
  }

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && <Notice title="Something went wrong" onClose={() => setNotice(null)}>{notice}</Notice>}
      <Field
        label="Create a new password"
        hint="Must be at least 8 characters and contain at least one number, one uppercase letter. Passwords are case sensitive"
        name="password"
        type={show ? "text" : "password"}
        value={password}
        onChange={setPassword}
        error={error}
        autoComplete="new-password"
        autoFocus
      />
      <ShowPassword checked={show} onChange={setShow} />
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </div>
    </form>
  );
}
