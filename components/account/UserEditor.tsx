"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, NETWORK_NOTICE, Notice, useBusy } from "./parts";

interface U {
  id: string;
  email: string;
  username: string;
  status: "active" | "suspended";
  isAdmin: boolean;
  envAdmin: boolean;
  self: boolean;
}
interface P {
  id: string;
  name: string;
  base: boolean;
  enabled: boolean;
}

async function call(url: string, method: string, body?: unknown) {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { status: 0, data: {} as Record<string, unknown> };
  }
}

export function UserEditor({ user, packs }: { user: U; packs: P[] }) {
  const router = useRouter();
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [status, setStatus] = useState(user.status);
  const [isAdmin, setIsAdmin] = useState(user.isAdmin);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; title: string; text: string } | null>(null);
  const [chosen, setChosen] = useState<Record<string, boolean>>(Object.fromEntries(packs.map((p) => [p.id, p.enabled])));
  const details = useBusy();
  const reset = useBusy();
  const packBusy = useBusy();

  const fail = (status: number, data: Record<string, unknown>, fallback: string) =>
    setMsg({ tone: "error", title: "Couldn’t do that", text: status === 0 ? NETWORK_NOTICE.text : String(data.message ?? fallback) });

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErrors({});
    details.setBusy(true);
    const { status: s, data } = await call(`/api/admin/users/${user.id}`, "PATCH", { username, email, status, isAdmin });
    details.setBusy(false);
    if (s === 200) {
      setMsg({ tone: "ok", title: "Saved", text: "Their details are updated." });
      return router.refresh();
    }
    if (s === 400 && data.fields) return setErrors(data.fields as Record<string, string>);
    fail(s, data, "We couldn’t save that.");
  }

  async function sendReset() {
    setMsg(null);
    reset.setBusy(true);
    const { status: s, data } = await call(`/api/admin/users/${user.id}/reset`, "POST");
    reset.setBusy(false);
    if (s === 200) return setMsg({ tone: "ok", title: "Email sent", text: `A password reset link is on its way to ${user.email}.` });
    fail(s, data, "We couldn’t send that email.");
  }

  async function savePacks() {
    setMsg(null);
    packBusy.setBusy(true);
    const { status: s, data } = await call(`/api/admin/users/${user.id}/packs`, "PUT", { packs: chosen });
    packBusy.setBusy(false);
    if (s === 200) return setMsg({ tone: "ok", title: "Saved", text: "Their content packs are updated." });
    fail(s, data, "We couldn’t save that.");
  }

  return (
    <>
      {msg && <Notice tone={msg.tone} title={msg.title} onClose={() => setMsg(null)}>{msg.text}</Notice>}

      <form onSubmit={saveDetails} noValidate className="stack">
        <h2>Details</h2>
        <Field label="Username" name="username" value={username} onChange={setUsername} error={errors.username} autoComplete="off" />
        <Field label="Email address" name="email" type="email" inputMode="email" value={email} onChange={setEmail} error={errors.email} autoComplete="off" />
        <div className={`field ${errors.status ? "error" : ""}`}>
          <label htmlFor="status">Status</label>
          <select id="status" aria-invalid={errors.status ? true : undefined} aria-describedby={errors.status ? "status-err" : undefined} value={status} onChange={(e) => setStatus(e.target.value as U["status"])}>
            <option value="active">Active</option>
            <option value="suspended">Suspended (can’t log in)</option>
          </select>
          {errors.status && <div className="err" id="status-err">{errors.status}</div>}
        </div>
        <div className={`switch-group ${errors.isAdmin ? "error" : ""}`}>
          <label className="switch">
            <input type="checkbox" role="switch" aria-invalid={errors.isAdmin ? true : undefined} aria-describedby={[user.envAdmin ? "isadmin-hint" : "", errors.isAdmin ? "isadmin-err" : ""].filter(Boolean).join(" ") || undefined} checked={isAdmin} onChange={(e) => setIsAdmin(e.target.checked)} disabled={user.envAdmin} />
            <span>Admin access</span>
          </label>
          {user.envAdmin && <p className="hint" id="isadmin-hint">Set in the server settings, so it can’t be changed here.</p>}
          {errors.isAdmin && <div className="err" id="isadmin-err">{errors.isAdmin}</div>}
        </div>
        <div className="section-actions">
          <button className="btn" type="submit" disabled={details.busy}>{details.busy ? "Saving…" : "Save details"}</button>
        </div>
      </form>

      <section className="section">
        <h2>Password</h2>
        <p className="sub">Send them a password reset email, as if they had asked for one themselves.</p>
        <div className="section-actions"><button className="btn" type="button" onClick={sendReset} disabled={reset.busy}>{reset.busy ? "Sending…" : "Send reset email"}</button></div>
      </section>

      <section className="section">
        <h2>Content packs</h2>
        <p className="sub">The base rules are always on. Add-on books switch more species on for this person.</p>
        <div className="switch-list">
          {packs.map((p) => (
            <label className="switch" key={p.id}>
              <input type="checkbox" role="switch" checked={chosen[p.id] ?? false} disabled={p.base} onChange={(e) => setChosen((c) => ({ ...c, [p.id]: e.target.checked }))} />
              <span>{p.name}{p.base ? <span className="switch-note"> Always on</span> : ""}</span>
            </label>
          ))}
        </div>
        <div className="section-actions"><button className="btn" type="button" onClick={savePacks} disabled={packBusy.busy}>{packBusy.busy ? "Saving…" : "Save content packs"}</button></div>
      </section>
    </>
  );
}
