"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { emailProblem, identifierKind, maskEmail, safeNext } from "@/lib/accounts/rules";
import { Field, focusFirstInvalid, NETWORK_NOTICE, Notice, pending, postJson, ShowPassword, useBusy } from "./parts";

type Problem = null | { title: string; text: string; resend?: boolean };

export function LogInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});
  const [problem, setProblem] = useState<Problem>(null);
  const [banner, setBanner] = useState<"verified" | "reset" | "invalid" | "social" | "noemail" | "suspended" | null>(
    params.get("verified") ? "verified" : params.get("reset") ? "reset" : params.get("link") === "invalid" ? "invalid" : params.get("social") === "failed" ? "social" : params.get("social") === "noemail" ? "noemail" : params.get("suspended") ? "suspended" : null,
  );
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: typeof errors = {};
    // Only something clearly meant as an email (it has an @) is held to email rules; a username never is
    if (identifierKind(identifier) === "empty") local.identifier = "You must enter your username or email address";
    else if (identifierKind(identifier) === "email" && emailProblem(identifier)) local.identifier = "You must enter a valid email address";
    if (!password) local.password = "You must enter your password";
    setErrors(local);
    setProblem(null);
    if (Object.keys(local).length) return focusFirstInvalid();
    setBusy(true);
    const { status, data } = await postJson("/api/account/login", { identifier, password, next });
    setBusy(false);
    if (status === 200) {
      router.replace(String(data.next ?? "/"));
      return router.refresh();
    }
    setBanner(null);
    if (status === 403 && data.error === "unverified") {
      const email = identifierKind(identifier) === "email" ? identifier.trim() : undefined;
      if (email) pending.set({ email });
      return setProblem({ title: "Activate your account", text: String(data.message ?? "Check your email and follow the link to activate your account."), resend: Boolean(email) });
    }
    if (status === 403 && data.error === "suspended") return setProblem({ title: "Account suspended", text: String(data.message) });
    if (status === 0) return setProblem({ title: NETWORK_NOTICE.title, text: NETWORK_NOTICE.text });
    if (status >= 500) return setProblem({ title: "Something went wrong", text: String(data.message ?? "Something went wrong on our side, not with your details. Try again in a moment.") });
    if (status === 429) return setProblem({ title: "Slow down", text: String(data.message ?? "Too many tries. Wait a few minutes and try again.") });
    setProblem({ title: "We couldn’t log you in", text: String(data.message ?? "The username or password you entered is incorrect. Please try again or reset your password.") });
  }

  return (
    <>
      {banner === "verified" && <Notice tone="ok" title="Email verified" onClose={() => setBanner(null)}>Your account is active. Log in to continue.</Notice>}
      {banner === "reset" && <Notice tone="ok" title="Password reset" onClose={() => setBanner(null)}>Log in with your new password.</Notice>}
      {banner === "invalid" && <Notice title="That link didn’t work" onClose={() => setBanner(null)}>It may have expired or already been used. Log in, or ask for a new email.</Notice>}
      {banner === "social" && <Notice title="That sign-in didn’t finish" onClose={() => setBanner(null)}>It may have been cancelled, or the service couldn’t be reached. Try again, or log in with your email.</Notice>}
      {banner === "noemail" && (
        <Notice title="We need an email address" onClose={() => setBanner(null)}>
          That service didn’t share one. Add and verify an email on your account there and try again, or <Link href="/sign-up">sign up with email</Link> and connect it from your account page afterwards.
        </Notice>
      )}
      {banner === "suspended" && <Notice title="Account suspended" onClose={() => setBanner(null)}>This account can’t be used right now.</Notice>}
      {problem && (
        <Notice title={problem.title} onClose={() => setProblem(null)}>
          {problem.text}
          {problem.resend && (
            <>
              {" "}
              <Link href={`/confirm-email?to=${encodeURIComponent(maskEmail(pending.get().email ?? ""))}`}>Send the email again</Link>.
            </>
          )}
        </Notice>
      )}
      <form onSubmit={submit} noValidate className="stack">
        <Field label="Username or email address" name="identifier" value={identifier} onChange={setIdentifier} error={errors.identifier} autoComplete="username" autoFocus />
        <Field label="Password" name="password" type={show ? "text" : "password"} value={password} onChange={setPassword} error={errors.password} autoComplete="current-password" />
        <ShowPassword checked={show} onChange={setShow} />
        <p>
          <Link className="standalone" href="/forgot-password">
            I’ve forgotten my password
          </Link>
        </p>
        <div className="actions">
          <button className="btn" type="submit" disabled={busy}>
            {busy ? "Logging in…" : "Log in"}
          </button>
        </div>
      </form>
    </>
  );
}
