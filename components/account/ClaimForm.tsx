"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field, NETWORK_NOTICE, Notice, postJson, useBusy } from "./parts";

export function ClaimForm({ open }: { open: { id: string; name: string }[] }) {
  const router = useRouter();
  const [playerId, setPlayerId] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<{ player?: string; code?: string }>({});
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, setBusy } = useBusy();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: typeof errors = {};
    if (!playerId) local.player = "Choose who you are";
    if (!code.trim()) local.code = "You must enter your old passcode";
    setErrors(local);
    setNotice(null);
    if (Object.keys(local).length) return;
    setBusy(true);
    const { status, data } = await postJson("/api/account/claim", { code, playerId });
    setBusy(false);
    if (status === 200) {
      router.push("/heroes");
      return router.refresh();
    }
    if (status === 400 && data.error === "invalid_code") return setErrors({ code: String(data.message) });
    setNotice(status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t do that. Try again in a moment."));
  }

  if (!open.length) return <p className="sub">Every player has already been claimed. If one of them is yours, message the GM.</p>;

  return (
    <form onSubmit={submit} noValidate className="stack">
      {notice && <Notice title="Couldn’t claim that player" onClose={() => setNotice(null)}>{notice}</Notice>}
      <div className={`field ${errors.player ? "error" : ""}`}>
        <label htmlFor="claim-player">Who are you?</label>
        <select id="claim-player" value={playerId} onChange={(e) => setPlayerId(e.target.value)} aria-invalid={errors.player ? true : undefined} aria-describedby={errors.player ? "claim-player-err" : undefined}>
          <option value="">Choose your name</option>
          {open.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {errors.player && <div className="err" id="claim-player-err">{errors.player}</div>}
      </div>
      <Field label="Your old passcode" hint="The code you used before accounts. You only need it once, to claim your Heroes." name="code" type="password" value={code} onChange={setCode} error={errors.code} autoComplete="off" />
      <div className="actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Claiming…" : "Claim my Heroes"}
        </button>
      </div>
    </form>
  );
}
