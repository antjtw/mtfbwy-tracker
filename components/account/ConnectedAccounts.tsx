"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PROVIDERS, type Provider } from "@/lib/accounts/oauth";
import type { SignInMethod } from "@/lib/accounts/identities";
import { NETWORK_NOTICE, Notice, postJson } from "./parts";
import { SocialButtons } from "./SocialButtons";

/** The account page's "Sign-in methods": what can be used to sign in, with the means to connect another or disconnect one */
export function ConnectedAccounts({ methods, available, flash }: { methods: SignInMethod[]; available: readonly Provider[]; flash?: "linked" | "failed" | "noemail" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const connected = new Set(methods.map((m) => m.provider));
  const toConnect = available.filter((p) => !connected.has(p));

  async function disconnect(provider: string) {
    setBusy(provider);
    setError(null);
    const { status, data } = await postJson("/api/account/identities", { provider });
    setBusy(null);
    if (status === 200) return router.refresh();
    setError(status === 0 ? NETWORK_NOTICE.text : String(data.message ?? "We couldn’t disconnect that. Try again in a moment."));
  }

  return (
    <section className="section" aria-labelledby="methods-h">
      <h2 id="methods-h">Sign-in methods</h2>
      {flash === "linked" && <Notice tone="ok" title="Connected">You can now sign in with it.</Notice>}
      {flash === "failed" && <Notice title="That didn’t connect">It may have been cancelled, or it’s already attached to another account.</Notice>}
      {flash === "noemail" && <Notice title="We need an email address">That service didn’t share one. Add and verify an email on your account there, then try connecting again.</Notice>}
      {error && <Notice title="Couldn’t disconnect" onClose={() => setError(null)}>{error}</Notice>}
      <ul className="connected">
        {methods.map((m) => (
          <li key={m.provider}>
            <div className="method">
              <p className="method-name">{m.label}</p>
              {m.detail && <p className="method-detail">{m.detail}</p>}
            </div>
            {methods.length > 1 && m.provider in PROVIDERS && (
              <button type="button" className="link-action" disabled={busy === m.provider} onClick={() => disconnect(m.provider)} aria-label={`Disconnect ${m.label}`}>
                {busy === m.provider ? "Disconnecting…" : "Disconnect"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {toConnect.length > 0 && <SocialButtons providers={toConnect} link />}
    </section>
  );
}
