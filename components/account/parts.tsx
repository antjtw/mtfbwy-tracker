"use client";

import { IconButton } from "@/components/ui/IconButton";
import { useId, useState } from "react";

/** A labelled field with optional hint and error, as in the Figma form controls */
export function Field({
  label,
  hint,
  error,
  type = "text",
  value,
  onChange,
  name,
  autoComplete,
  autoFocus,
  inputMode,
  optional,
  success,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  name: string;
  autoComplete?: string;
  autoFocus?: boolean;
  inputMode?: "text" | "email";
  /** Adds the quiet "(Optional)" tag after the label */
  optional?: boolean;
  /** The success state: a green-gold outline and tick, and this message under the control. Never shown with an error. */
  success?: string | null;
}) {
  const id = useId();
  const ok = !error && success ? success : null;
  const descIds = [hint ? `${id}-hint` : "", error ? `${id}-err` : "", ok ? `${id}-ok` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`field ${error ? "error" : ""} ${ok ? "success-on" : ""}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="optional">(Optional)</span>}
      </label>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        inputMode={inputMode}
        autoCapitalize="none"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={descIds}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && (
        <div className="err" id={`${id}-err`}>
          {error}
        </div>
      )}
      {ok && (
        <div className="ok-msg" id={`${id}-ok`}>
          {ok}
        </div>
      )}
    </div>
  );
}

/**
 * One question with each option in its own box (Figma "Radio box"). Native radios share a name inside a fieldset whose
 * legend is the label, so the arrow keys move between boxes and screen readers say which one is picked.
 */
export function RadioBoxes<V extends string>({
  label,
  name,
  value,
  onChange,
  options,
  hint,
  error,
  optional,
  invalidRef,
}: {
  label: string;
  name: string;
  value: V | null;
  onChange: (v: V) => void;
  options: { value: V; label: string; help?: string }[];
  hint?: string;
  error?: string | null;
  optional?: boolean;
  /** Set on the first box, so a failed submit can move focus to it */
  invalidRef?: React.Ref<HTMLInputElement>;
}) {
  const id = useId();
  const group = [hint ? `${id}-hint` : "", error ? `${id}-err` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset className={`field radio-boxes ${error ? "error" : ""}`} aria-describedby={group}>
      <legend>
        {label}
        {optional && <span className="optional">(Optional)</span>}
      </legend>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {options.map((o, i) => (
        <label key={o.value} className="radio-box">
          <input
            ref={i === 0 ? invalidRef : undefined}
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            aria-invalid={error ? true : undefined}
            aria-describedby={o.help ? `${id}-${i}-help` : undefined}
            onChange={() => onChange(o.value)}
          />
          <span className="rb-text">
            <span className="rb-label">{o.label}</span>
            {o.help && (
              <span className="rb-help" id={`${id}-${i}-help`}>
                {o.help}
              </span>
            )}
          </span>
        </label>
      ))}
      {error && (
        <div className="err" id={`${id}-err`}>
          {error}
        </div>
      )}
    </fieldset>
  );
}

export function ShowPassword({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      Show password
    </label>
  );
}

/** Notification box. `tone` ok is a confirmation; error is the red one from the code page. */
export function Notice({ tone = "error", title, children, onClose }: { tone?: "ok" | "error"; title: string; children?: React.ReactNode; onClose?: () => void }) {
  return (
    <div className={`banner ${tone === "ok" ? "ok" : ""}`} role={tone === "ok" ? "status" : "alert"}>
      <div>
        <strong>{title}</strong>
        {children}
      </div>
      {onClose && (
        <IconButton icon="cross" label="Dismiss" onClick={onClose} />
      )}
    </div>
  );
}

export async function postJson(url: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { status: 0, data: {} };
  }
}

export const NETWORK_NOTICE = { title: "Lost in hyperspace", text: "Couldn’t reach the server. Check your connection and try again." };

/** Small sessionStorage helpers: the email or username to resend to, kept only for this tab */
const KEY = "mtfbwy_pending";
export const pending = {
  set(v: { email?: string; identifier?: string }) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(v));
    } catch {
      /* private mode: resend just asks again */
    }
  },
  get(): { email?: string; identifier?: string } {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
    } catch {
      return {};
    }
  },
};

/** After a failed submit, put focus on the first field that is flagged, once the errors are on screen */
export function focusFirstInvalid() {
  setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
}

/** "Stay up to date": the optional consent for emails, the same wherever it is asked */
export function EmailUpdatesField({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="field">
      <p className="label-like">Stay up to date</p>
      <p className="hint">
        We may use your email address to send updates about rule changes and new features, and will not use it for anything else. If we plan to use your email for other purposes, we’ll ask for your consent again
      </p>
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label="Email me occasional updates about MTFBWY. I can unsubscribe at any time." />
        I consent to emails
      </label>
    </div>
  );
}

export function useBusy() {
  const [busy, setBusy] = useState(false);
  return { busy, setBusy };
}
