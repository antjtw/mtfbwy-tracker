# Feed notifications

Built 30 December 2026 on `luminous-forms-and-rolls`, from the Feed notifications spec (Ant's draft 2) and the Feed notifications page in Luminous (`2168:4019`).

A short message slides in on a Hero sheet when something happens in the adventure. It stays six seconds, then leaves. It never asks for anything.

## What is built

| Part | File |
|---|---|
| Every title and body, as "you" and as "they", with a test for each row | `lib/feedWords.ts`, `lib/feedWords.test.ts` |
| The event shape and the in-browser channel the roller uses | `lib/feedEvent.ts` |
| One notification: picture, title, body | `components/sheet/FeedNotification.tsx` |
| Clocks, limit (4 large, 2 small), hover, press, drag, Esc, click off, focus | `components/sheet/NotificationFeed.tsx` |
| Asks the feed for new events, starts from the newest, holds back while the tab is hidden | `components/sheet/useNotificationFeed.ts` |
| Server: log a roll step, word the feed per viewer, `after`, `before`, `latest` | `lib/groups/feed.ts`, `app/api/adventures/[aid]/feed/route.ts`, `app/api/feed/route.ts` |
| Styles | `.feed-notes`, `.feed-note` and friends in `app/globals.css` |

The roller (`components/roller/RollerDrawer.tsx`) tells the feed about each roll in steps with one key: the dice land, the player answers (or disregards), the d20 outcome, damage, path dice and other dice. The viewer's own roll shows at once in the browser; the same step coming back from the server is dropped.

## Storage

Events are stored as facts, never words, in `v2.adventure_log` (the table from the `vtt` branch, whose migration is copied here byte for byte so a later merge has nothing to resolve). A roll step is `{ key, step, fact, hero: { id, name, owner }, avatar }`. The server checks every number and label from the browser (`cleanRollFact`), names the Hero itself and writes nothing for a Hero outside a current adventure. A step already logged for a key is ignored; an old entry is never edited. The words are made when the feed is read, so each viewer gets "You" or the name, and an old entry still reads correctly.

`lib/groups/feed.ts` is new rather than a copy of `lib/groups/dashboard.ts` from `vtt`, so the two branches do not collide. When `vtt` merges, its `feedSince` and `describe` should hand over to this file.

## Not built yet

Words and tests exist for every row in the spec, but nothing sends these yet:

- Fury beginning or ending, damage taken, healing, Dying, conditions, features used and death moves. They need the character route to write facts when slots, conditions or Fury change (with the 1.5 second wait for ticked slots, and no notification for the viewer's own hand ticks).
- Anything from the GM or an adversary (attacks, Despair, rests, Countdowns, maps). Adversaries do not exist on this branch.
- The "hold back during a full-screen condition takeover" rule: there is no takeover on this branch.
- A path die's cost marked on Done is not sent as its own step.
- The history screen. The feed route already goes backwards (`?before=<id>&limit=50`, one entry for each roll).

## Checks done

Typecheck, 476 tests and the build pass. In a browser at 1366 x 768 and 393 x 852: notifications arrive, a changed roll updates in place, six at once leave the newest four (two on a phone), Esc and a press send them away, they leave on their own after six seconds, hovering stops the clock, the feed sits above the dice button and drops to the corner when the roll dialogue opens. The roller's own steps were checked on a sheet with the feed forced on. Two browsers in one real adventure, drag, reduced motion and a screen reader were not run.
