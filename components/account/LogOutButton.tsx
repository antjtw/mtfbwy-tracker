"use client";

import { useRouter } from "next/navigation";

export function LogOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="link-button"
      onClick={async () => {
        await fetch("/api/account/logout", { method: "POST" }).catch(() => undefined);
        router.push("/log-in");
        router.refresh();
      }}
    >
      Log out
    </button>
  );
}
