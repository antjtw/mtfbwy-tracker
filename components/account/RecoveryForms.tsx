"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeading } from "@/components/PageHeading";
import { identifierKind, maskEmail, passwordMessage } from "@/lib/accounts/rules";
import { Field, NETWORK_NOTICE, Notice, pending, postJson, ShowPassword, useBusy } from "./parts";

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

/** "Resend" with the confirmation notification the design describes: a repeat press closes and reloads it */
function useResend(send: () => Promise<{ status: number; data: Record<string, unknown> }>) {
  const [state, setState] = useState<{ n: number; ok: boolean; text: string } | null>(null);
  const { busy, setBusy } = useBusy();
  async function resend() {
    setState(null); // closes the old notice so a repeat reloads it
    setBusy(true);
    const { status, data } = await send();
    setBusy(false);
    setState({ n: Date.now(), ok: status === 200, text: status === 200 ? "Email sent again. It can take a minute to arrive." : status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t send that. Try again in a moment.") });
  }
  return { state, resend, busy };
}

export function ResetSent() {
  const { state, resend, busy } = useResend(() => postJson("/api/account/forgot", { identifier: pending.get().identifier ?? "" }));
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
        <button className="btn" type="button" onClick={resend} disabled={busy}>
          {busy ? "Sending…" : "Resend email"}
        </button>
      </div>
    </>
  );
}

export function ConfirmEmailActions() {
  const { state, resend, busy } = useResend(async () => {
    const email = pending.get().email;
    return email ? postJson("/api/account/resend", { email }) : { status: 400, data: { message: "We’ve lost track of your address. Sign up again, or log in with your email to get a new link." } };
  });
  return (
    <>
      {state && <Notice key={state.n} tone={state.ok ? "ok" : "error"} title={state.ok ? "Email sent" : "Couldn’t send"}>{state.text}</Notice>}
      <div className="actions-only">
        <button className="btn" type="button" onClick={resend} disabled={busy}>
          {busy ? "Sending…" : "Resend email"}
        </button>
      </div>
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
