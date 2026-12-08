"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/components/account/parts";

/** "Leave group" for a player, "Remove" for the Games Master beside a player */
export function MemberAction({ kind, groupId, userId, who }: { kind: "leave" | "remove"; groupId: string; userId?: string; who?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function go() {
    const ask = kind === "leave" ? "Leave this adventure group?" : `Remove ${who ?? "this player"} from the group?`;
    if (!window.confirm(ask)) return;
    setBusy(true);
    const { status } = await postJson(`/api/groups/${groupId}/${kind}`, kind === "remove" ? { userId } : {});
    setBusy(false);
    if (status === 200) {
      if (kind === "leave") router.push("/adventure-groups");
      else router.refresh();
    }
  }

  return (
    <button type="button" className={kind === "leave" ? "danger-link" : "link-action"} onClick={go} disabled={busy}>
      {kind === "leave" ? "Leave this group" : "Remove"}
      {kind === "remove" && who && <span className="sr-only"> {who}</span>}
    </button>
  );
}
