"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FeedEvent } from "@/lib/feedEvent";
import { FeedNotification } from "@/components/sheet/FeedNotification";
import { useNotificationFeed } from "@/components/sheet/useNotificationFeed";
import { useSmallScreen } from "@/components/sheet/useSmallScreen";

const STAY_MS = 6000;
const ENTER_MS = 250;
const LEAVE_MS = 200;
const AFTER_HOVER_MS = 2000;
const GUARD_MS = 300;

interface Item {
  uid: number;
  key: string;
  step: number;
  title: string;
  body: FeedEvent["body"];
  avatar: string | null;
  phase: "enter" | "shown" | "leave";
}

/**
 * The notifications on a Hero sheet: a short message that slides in when something happens in the adventure, stays six seconds and leaves.
 * This holds the clocks, the limit and the ways of getting rid of them. One notification is `FeedNotification`.
 * Always on the page, even when empty, so a screen reader reads the first message (role="log").
 */
export function NotificationFeed({ adventureId }: { adventureId: string | null }) {
  const small = useSmallScreen();
  const max = small ? 2 : 4;
  const [items, setItems] = useState<Item[]>([]);
  const uid = useRef(0);
  const left = useRef(new Map<number, number>()); // ms left on each clock, counted once it stops moving
  const hovering = useRef(0);
  const guard = useRef<{ until: number; rect: DOMRect | null }>({ until: 0, rect: null });
  const root = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<Item[]>([]);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const leave = useCallback((ids: number[], rect?: DOMRect | null) => {
    if (!ids.length) return;
    if (rect) guard.current = { until: Date.now() + GUARD_MS, rect };
    setItems((all) => all.map((i) => (ids.includes(i.uid) && i.phase !== "leave" ? { ...i, phase: "leave" } : i)));
    setTimeout(() => setItems((all) => all.filter((i) => !ids.includes(i.uid))), LEAVE_MS + 30);
  }, []);
  const leaveAll = useCallback(() => {
    const live = itemsRef.current.filter((i) => i.phase !== "leave").map((i) => i.uid);
    if (!live.length) return false;
    const box = root.current?.getBoundingClientRect() ?? null;
    leave(live, box);
    return true;
  }, [leave]);

  const add = useCallback(
    (e: FeedEvent) => {
      // This one stands in for an earlier one, which leaves as this arrives. It is always a new notification, never words changed in place.
      const old = e.replaces ? itemsRef.current.find((i) => i.key === e.replaces && i.phase !== "leave") : null;
      if (old) {
        left.current.delete(old.uid);
        leave([old.uid]);
      }
      const same = itemsRef.current.find((i) => i.key === e.key && i.phase !== "leave");
      if (same) {
        // The roll changed after it was sent: change the words in place and start its time again
        left.current.set(same.uid, STAY_MS);
        setItems((all) => all.map((i) => (i.uid === same.uid ? { ...i, step: e.step, title: e.title, body: e.body, avatar: e.avatar } : i)));
        return;
      }
      const id = ++uid.current;
      const item: Item = { uid: id, key: e.key, step: e.step, title: e.title, body: e.body, avatar: e.avatar, phase: "enter" };
      setItems((all) => {
        const next = [...all, item];
        const live = next.filter((i) => i.phase !== "leave");
        // No room: the oldest leaves early. There is no queue.
        const over = live.slice(0, Math.max(0, live.length - max)).map((i) => i.uid);
        if (over.length) setTimeout(() => leave(over), 0);
        return next;
      });
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          setItems((all) => all.map((i) => (i.uid === id && i.phase === "enter" ? { ...i, phase: "shown" } : i)));
          left.current.set(id, STAY_MS + ENTER_MS);
        }),
      );
    },
    [leave, max],
  );
  useNotificationFeed(adventureId, add);

  // Each notification has its own clock. Hovering stops every clock; when the pointer leaves, each has at least 2 seconds.
  useEffect(() => {
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      if (hovering.current > 0 || document.visibilityState !== "visible") return;
      const done: number[] = [];
      left.current.forEach((ms, id) => {
        const rest = ms - dt;
        left.current.set(id, rest);
        if (rest <= 0) done.push(id);
      });
      if (done.length) {
        done.forEach((id) => left.current.delete(id));
        leave(done);
      }
    }, 100);
    return () => clearInterval(t);
  }, [leave]);

  // Esc, focus moving under them, a press on the roll dialogue (large screens), and a press landing where one just left
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && leaveAll()) {
        e.stopImmediatePropagation(); // a second Esc closes the roll dialogue
        e.preventDefault();
      }
    };
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.getBoundingClientRect || !root.current || root.current.contains(el)) return;
      // The feed sits above the floating dice button by design. When the dialogue closes, focus goes back to that button while the feed is still moving up, and it must not clear what has just arrived.
      if (el.closest?.(".roller-trigger")) return;
      const r = el.getBoundingClientRect();
      const covered = [...root.current.querySelectorAll(".feed-note")].some((n) => {
        const b = n.getBoundingClientRect();
        return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
      });
      if (covered) leaveAll();
    };
    const onDown = (e: PointerEvent) => {
      const g = guard.current;
      if (Date.now() < g.until && g.rect && e.clientX >= g.rect.left && e.clientX <= g.rect.right && e.clientY >= g.rect.top && e.clientY <= g.rect.bottom) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (!small && (e.target as HTMLElement | null)?.closest?.(".roller")) leaveAll(); // the press still does its job
    };
    const onClick = (e: MouseEvent) => {
      const g = guard.current;
      if (Date.now() < g.until && g.rect && e.clientX >= g.rect.left && e.clientX <= g.rect.right && e.clientY >= g.rect.top && e.clientY <= g.rect.bottom) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("click", onClick, true);
    };
  }, [leaveAll, small]);

  return (
    <div ref={root} className="feed-notes" role="log" aria-live="polite" aria-label="What is happening">
      {items.map((i) => (
        <Slot key={i.uid} item={i} onLeave={(rect) => leave([i.uid], rect)} onHover={(on) => {
          hovering.current += on ? 1 : -1;
          if (!on) left.current.forEach((ms, id) => left.current.set(id, Math.max(ms, AFTER_HOVER_MS)));
        }} />
      ))}
    </div>
  );
}

/** One notification with its sliding, hover and dragging. A press, or a drag past a third of its width (or a flick), sends it away. */
function Slot({ item, onLeave, onHover }: { item: Item; onLeave: (rect: DOMRect) => void; onHover: (on: boolean) => void }) {
  const slide = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; t: number; moved: boolean; id: number } | null>(null);
  const inside = useRef(false);
  useEffect(() => () => {
    if (inside.current) onHover(false);
  }, [onHover]);

  const reset = () => {
    const el = slide.current;
    if (!el) return;
    el.classList.remove("dragging");
    el.style.removeProperty("--dx");
  };
  return (
    <div className="feed-note-wrap" data-phase={item.phase}>
      <div
        ref={slide}
        className="feed-note-slide"
        aria-atomic="true"
        onPointerEnter={() => {
          if (!inside.current) {
            inside.current = true;
            onHover(true);
          }
        }}
        onPointerLeave={() => {
          if (inside.current && !drag.current) {
            inside.current = false;
            onHover(false);
          }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          drag.current = { x: e.clientX, t: e.timeStamp, moved: false, id: e.pointerId };
          slide.current?.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = Math.max(0, e.clientX - d.x);
          if (dx > 5) d.moved = true;
          if (d.moved) {
            slide.current?.classList.add("dragging");
            slide.current?.style.setProperty("--dx", `${dx}px`);
          }
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          const el = slide.current;
          if (!d || !el) return;
          const dx = Math.max(0, e.clientX - d.x);
          const flick = dx / Math.max(1, e.timeStamp - d.t) > 0.6 && dx > 20;
          if (!d.moved || dx > el.offsetWidth / 3 || flick) {
            const rect = el.getBoundingClientRect();
            if (d.moved) {
              el.classList.remove("dragging");
              el.style.setProperty("--dx", `${el.offsetWidth + 80}px`);
            }
            if (inside.current) {
              inside.current = false;
              onHover(false);
            }
            onLeave(rect);
          } else reset();
          if (!el.matches(":hover") && inside.current) {
            inside.current = false;
            onHover(false);
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
          reset();
        }}
      >
        <FeedNotification avatar={item.avatar} title={item.title} body={item.body} />
      </div>
    </div>
  );
}
