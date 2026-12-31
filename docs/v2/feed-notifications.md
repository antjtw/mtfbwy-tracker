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

## Also sent, from the server

| Event | Where it is seen to change |
|---|---|
| Fury begins, Fury ends (chosen, or by a rest) | `app/api/heroes/[id]/play/route.ts` |
| A path die's cost marked when a damage roll is finished (the damage notification gains ", marking 1 Willpower slot") | the roller |
| A limited feature used, with the uses left (a use that belongs to a roll is sent quiet, so it is not told twice) | same |
| A condition begins or ends, and Dying begins or ends | `app/api/heroes/[id]/sheet/route.ts` |
| Hit Points marked or cleared | `app/api/characters/[id]/route.ts` |

Hit Point ticks are written as they happen and joined when the feed is read (`joinVitals` in `lib/groups/feed.ts`): ticks within 1.5 seconds of each other are one event, a tick put back is nothing, and a run that may still go on is held back, with everything after it, until it is 1.5 seconds old. Willpower ticked by hand is joined the same way ("marked Willpower, marked 3 Willpower slots, 4 left"); Willpower a roll changes is part of the roll and is sent quiet. A damage level pressed on the sheet names the hit ("took severe damage"); a run of several hits shows just the slots. Armour slots are never logged.

**Your own changes.** Ant, 30 December: you do not need to see your own changes after the fact. Everything you do is logged, but only other people's sheets show it. The one exception is your own roll, which shows at once from your browser ("You made an attack roll"), so you see the result of pressing the button. The tabletop feed (later) shows everything, yours included.

## Not built yet

- A reason for a condition ending, and the Willpower marked when entering Fury or using a feature. The app does not record either, so those lines say nothing rather than guess. Dying ending does not say how many Hit Point slots were cleared, for the same reason.
- Healing by another Hero ("[Healer] healed [Hero]"): there is no way yet for one Hero to heal another. The words exist.
- Death moves: the app does not record which move was chosen.
- Anything from the GM or an adversary (attacks, Despair, rests, Countdowns, maps). Adversaries do not exist on this branch. The words exist and are tested.
- "Fury ends because the last Hit Point slot was marked": Fury only ends when the player ends it or at a rest.
- The "hold back during a full-screen condition takeover" rule: there is no takeover on this branch.
- Despair changes by the GM: this branch only has "set the pool to a number", which the spec says is never a notification. Raised, spent and reasoned Despair need the GM dashboard from `vtt`.
- The history screen. The feed route already goes backwards (`?before=<id>&limit=50`, one entry for each roll).

## Checks done

Typecheck, 476 tests and the build pass. In a browser at 1366 x 768 and 393 x 852: notifications arrive, a changed roll updates in place, six at once leave the newest four (two on a phone), Esc and a press send them away, they leave on their own after six seconds, hovering stops the clock, the feed sits above the dice button and drops to the corner when the roll dialogue opens. The roller's own steps were checked on a sheet with the feed forced on. The Fury, Hit Point, feature and condition routes still answer for a Hero without an account; the lines they write need an account and a current adventure, so they are covered by tests of the facts, the words and the joining of ticks, not by a live run. Two browsers in one real adventure, drag, reduced motion and a screen reader were not run.

## Who sees them: one adventure, never the group (31 December 2026)

A group holds adventures and an adventure holds Heroes. Notifications belong to the adventure.

- `isAdventureMember` (`lib/groups/feed.ts`) is the only gate on reading a feed, for `latest`, `after` and `before` alike. It is true for the adventure's GM (`v2.adventures.gm_id`) and for the owner of a Hero that is active in it (`v2.adventure_heroes.active`). Being in the group, owning the group, or having a Hero only in another of its adventures is not enough. Anyone else gets "not found", and the server sends nothing rather than hiding it.
- A Hero's events are saved under the one running adventure it is active in (`poolForHero`, current only). A Hero made inactive, or in a past adventure, writes nothing and its sheet shows nothing.
- Reading someone else's sheet (`app/c/[id]/page.tsx`) turns the feed on only when the reader is in that Hero's adventure themselves. Otherwise the sheet makes no requests for it.
- "You" comes from the account that owns the Hero. The person who made a change is not told about it. `HeroWho.by` carries that person when it is not the owner, so when the GM can edit a Hero's slots, the Hero's player is told ("You marked 2 Hit Point slots") and the GM is not. Today only owners can change their own Heroes through the app, so `by` is unused until then.
- Not run against a real database in this session: two accounts in two adventures of one group. The rule is covered by tests on the query's shape and on who is told.

## The tabletop on `vtt` (31 December 2026)

When `main` was merged into `vtt`, the tabletop's own feed code was handed over to this one. `feedSince`, `describe`, `logForHero` and the group-based `isAdventureMember` in `lib/groups/dashboard.ts` are gone. The roll feed (`components/vtt/RollFeed.tsx`) and the GM's log read `/api/adventures/[aid]/feed` and `feedRecent`, so they use the same adventure check and the same words ("You" for your own Hero). Lines the tabletop wrote before facts were kept (scenes, conditions, Journeys, Despair set by hand) are shown as plain text by `legacyText`. `requireMember` in `lib/groups/gmAuth.ts` now means someone in the adventure, not anyone in its group. The GM marking Hit Points or Willpower on a Hero (`setVital`) goes through `logVitals` with `by` set, so the Hero's player is told and the GM is not; Armour stays a plain line.
## What a roll did to your sheet (31 December 2026, draft 4 of the spec, section 5)

When you press Confirm, Continue or Roll a d20, the app marks or clears your Willpower for you and the dialogue closes. You are told what changed, in a notification of your own.

- **Words.** `sheetChangeWords` in `lib/feedWords.ts`, with a test for each row of the spec's tables (success and failure with Balance and Despair, minor and major critical, critical failure, "your last slot", nothing to clear, every slot already marked, the three path die rows, the cost on a damage roll, and a Hero with no Willpower to clear).
- **Numbers.** `applyWillpower` in `lib/dyad.ts` now also returns `cleared`, `resultMarked` and `costMarked`, the amounts that really changed once the limits are applied. The words never work them out from the dice. A major critical clears everything, so its cost is 0.
- **Roller.** `emit` is split in `components/roller/RollerDrawer.tsx`. `tell` shows a notification on your own sheet and needs no running adventure. `send` posts to the server and needs the adventure. `emit` does both, and what it sends is unchanged. The `feed` prop now carries the Hero's name and picture whenever the sheet is yours, and `adventureId` is null with no running adventure.
- **When.** `applyRoll` keeps what changed in `sheetRef`. `mainResult` tells you once `applyRoll` succeeded and never before, so a failed Despair save shows its error and no notification. Disregarding marks nothing and tells you nothing new. A path die's cost on a damage roll is told when Done is pressed.
- **Key.** The notification has the key `<roll id>:sheet` and `replaces: <roll id>` (new, optional, on `FeedEvent`). `NotificationFeed` sends the replaced notification away as the new one arrives, and the new one is always a separate notification, never words changed in place.
- **Your own "succeeded" step.** Step 2 of your own roll is still sent to everyone else but is no longer shown to you (`quiet`), because this notification takes its place.
- **Not sent to the server.** Only you get it. Everyone else still reads one notification about the roll.
- **Critical failure outcome.** Your own words end with "This is not done for you." for rolls 1, 2, 5, 7, 10, 11, 14, 15 and 16 (`NOT_DONE_FOR_YOU`). Everyone else's words are unchanged.
- **Two small fixes.** A damage roll with the unarmed attack now says "with your unarmed attack". A roll with no name (a custom roll) is called "custom", so it reads "You made a custom roll".
- **Focus and the feed.** Focus returning to the floating dice button no longer clears the notifications (`NotificationFeed`). The button is covered for a moment as the dialogue closes and the feed moves up, and this made the new notification leave as it arrived whenever the roll cleared Willpower.

Where the spec was silent: a failure that marks Willpower and also pays a path die cost says "You marked 1, then 1 more for Guided Actions.", and the title gives the total. Several features that cost Willpower are joined with "and". An unnamed cost says "for your path die".

**Checked in a browser, with no running adventure** (1366 x 768, reduced motion, dice forced by stubbing `Math.random`): success and failure with Balance and Despair, nothing marked, minor and major critical, critical failure on 16 and on 20 with the d20 outcome, taking the last 2 slots, a failed Despair save (error shown, no notification, nothing sent to the server), and Disregard (words change in place, nothing marked). The count in each matched the Willpower tile. Nothing was posted to `/api/feed`.

**Not checked.** Anything needing a running adventure and two accounts (the second browser's words, in place or as a new one), a path die that costs Willpower in the browser (only in the words tests), the 40 character name, a phone screen, a screen reader and the keyboard route. The press-over-Confirm checks rely on code this change did not touch.
