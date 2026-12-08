"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { postJson } from "@/components/account/parts";

/** The invite link for a group, with Copy. The Games Master can replace it, which stops the old one working. */
export function InviteLink({ groupId, code, canReset }: { groupId: string; code: string; canReset: boolean }) {
  const router = useRouter();
  const [current, setCurrent] = useState(code);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const link = typeof window === "undefined" ? `/join/${current}` : `${window.location.origin}/join/${current}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      input.current?.select(); // no clipboard access: leave it selected to copy by hand
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  async function reset() {
    if (!window.confirm("Make a new link? The old one will stop working.")) return;
    setBusy(true);
    const { status, data } = await postJson(`/api/groups/${groupId}/invite`, {});
    setBusy(false);
    if (status === 200 && typeof data.code === "string") {
      setCurrent(data.code);
      router.refresh();
    }
  }

  return (
    <div className="invite">
      <label htmlFor="invite-link" className="sr-only">Invite link</label>
      <div className="invite-row">
        <input id="invite-link" ref={input} readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
        <button type="button" className="btn" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
      </div>
      <p className="hint" aria-live="polite">{copied ? "Link copied. Send it to your players." : "Anyone with this link can join, once they have an account."}</p>
      {canReset && <button type="button" className="link-action" onClick={reset} disabled={busy}>Make a new link</button>}
    </div>
  );
}
