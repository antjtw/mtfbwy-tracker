import type { Part } from "./feedWords";

/** One entry of the adventure's feed, already worded for the person looking at it */
export interface FeedEvent {
  id: number;
  /** The same for every step of one roll. The newest step replaces the older ones. */
  key: string;
  /** 1 when the dice land, 2 when the player answers. A step already seen is ignored. */
  step: number;
  at: string;
  kind: string;
  /** Already written for this viewer: "You" or the Hero's name */
  title: string;
  /** Pieces of the body, in order. Never HTML. */
  body: Part[];
  avatar: string | null;
  /** False for things that belong only in the roll feed, and for slots the viewer ticked by hand */
  notify: boolean;
  /** The key of an earlier notification that leaves as this one arrives (what a roll did to your sheet replaces "You made a Stealth roll") */
  replaces?: string;
}

/** The roller tells the feed about the viewer's own roll at once, from the browser */
export const FEED_LOCAL_EVENT = "mtfbwy:feed";
export const sendLocalFeedEvent = (e: Omit<FeedEvent, "id" | "at" | "notify" | "kind"> & { kind?: string }) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(FEED_LOCAL_EVENT, { detail: { id: 0, at: new Date().toISOString(), kind: "roll", notify: true, ...e } }));
};
