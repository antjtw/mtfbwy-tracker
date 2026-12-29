import type { JourneyRow, NavState, ShipRow } from "./server";
import type { Option } from "./plan";

export interface NavData {
  gm: boolean;
  state: NavState;
  ships: ShipRow[];
  journeys: JourneyRow[];
}
export interface PlanResult {
  options: Option[];
  showOdds: boolean;
  pace: number;
}

/** Small fetch wrapper: returns the parsed body, or the error sentence the server gave */
export async function call<T>(method: string, url: string, body?: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: typeof data.error === "string" && data.error.includes(" ") ? data.error : "Something went wrong. Try again." };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection." };
  }
}
