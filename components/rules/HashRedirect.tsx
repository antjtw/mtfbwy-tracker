"use client";

import { useEffect } from "react";

/** Old links pointed at /rules#section when the whole rulebook was one page: send them to the part that holds it */
export function HashRedirect({ parts }: { parts: Record<string, string> }) {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const part = parts[id];
    if (part) window.location.replace(part === id ? `/rules/${part}` : `/rules/${part}#${id}`);
  }, [parts]);
  return null;
}
