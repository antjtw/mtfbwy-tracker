"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface ItemSheetAction {
  label: string;
  /** Returns text to announce when it finishes (or an error), or nothing */
  run: () => Promise<{ error?: string; done?: string } | void> | { error?: string; done?: string } | void;
  /** Why it can't be used now. The button stays, dimmed, with the reason underneath. */
  blocked?: string;
}

/**
 * An inventory entry's details, as a sheet from the bottom of the screen: name, tags, description, then the main action
 * (Equip, Un-equip) and Remove, kept apart. A native modal dialog, so focus stays inside, the page behind is inert, Escape closes
 * it and focus goes back to the row that opened it. Tapping the dimmed area closes it without changing anything.
 */
export function ItemSheet({ title, tags, description, main, remove, removeConfirm, onClose, onRemoved }: { title: string; tags: string[]; description: string; main?: ItemSheetAction; remove?: ItemSheetAction; /** Asks first when set ("Remove all 3?") */ removeConfirm?: string; onClose: () => void; /** Called after Remove succeeds, once the sheet has gone */ onRemoved: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) d.showModal();
    document.documentElement.classList.add("item-sheet-open");
    return () => {
      document.documentElement.classList.remove("item-sheet-open");
      if (d.open) d.close();
    };
  }, []);

  const run = async (a: ItemSheetAction, afterwards?: () => void) => {
    if (pending || a.blocked) return;
    setPending(true);
    setError("");
    try {
      const r = (await a.run()) ?? {};
      if (r.error) setError(r.error);
      else {
        setMessage(r.done ?? "");
        afterwards?.();
      }
    } catch {
      setError("That didn’t work. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="item-sheet"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onClose();
      }}
      onClick={(e) => {
        // Only a tap on the dimmed area lands on the dialog itself; the sheet's own content sits inside the wrapper
        if (e.target === e.currentTarget && !pending) onClose();
      }}
    >
      <div className="item-sheet-in">
        <button type="button" className="item-close" aria-label="Close item details" onClick={onClose} disabled={pending}>
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
        <div className="item-head">
          <h2 id={titleId} className="item-title">{title}</h2>
          {tags.length > 0 && (
            <ul className="item-tags" aria-label="Details">
              {tags.map((t, i) => <li key={`${t}-${i}`} className={`item-tag${t === "Equipped" ? " equipped" : ""}`}>{t}</li>)}
            </ul>
          )}
        </div>
        {description && <p className="item-desc">{description}</p>}
        {(main || remove) && (
          <div className="item-actions">
            {main && <button type="button" className="item-btn" disabled={pending} aria-disabled={main.blocked ? true : undefined} onClick={() => run(main)}>{main.label}</button>}
            {remove && !confirming && <button type="button" className="item-btn ghost danger" disabled={pending} onClick={() => (removeConfirm ? setConfirming(true) : run(remove, onRemoved))}>{remove.label}</button>}
          </div>
        )}
        {main?.blocked && <p className="hint item-note">{main.blocked}</p>}
        {remove && confirming && (
          <div className="item-confirm" role="group" aria-label="Confirm removal">
            <p>{removeConfirm}</p>
            <div className="item-actions">
              <button type="button" className="item-btn ghost danger" disabled={pending} onClick={() => run(remove, onRemoved)}>{remove.label}</button>
              <button type="button" className="item-btn" disabled={pending} onClick={() => setConfirming(false)}>Keep it</button>
            </div>
          </div>
        )}
        {error && <p className="err item-note" role="alert">{error}</p>}
        <p className="sr-only" role="status">{message}</p>
      </div>
    </dialog>
  );
}
