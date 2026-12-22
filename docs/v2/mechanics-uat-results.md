# Mechanics branch: UAT results

Tested `mechanics` at 86d35d4 on 22 December 2026. The blockers, majors and minors are now fixed on this branch: see [Fixes](#fixes). The findings below describe 86d35d4.

## How it was tested

- Type check and 371 unit tests pass.
- Production build in Chromium: a GM and up to six players, each in their own browser session, with forced dice.
- Local Postgres with the repo's migrations. Nothing was written to the live database.
- Eight purpose-built Heroes (the heist party has no Fury Hero).

Limits: sign-in was a stand-in server, cards came from the bundled snapshot rather than the live table, and there were no real devices. The interaction spec doc was not accessible, so checks are against the checklist and the rules.

After confirming finding 1, undo was patched locally so the behaviour behind it could be tested. That patch is not committed.

## Blockers

1. **Undo does nothing.** The feed line disappears, no request is sent, and nothing is given back. Seen on every attempt (Fury, Focus, Countdown).
   Cause: `components/sheet/useFeed.ts:24` reads the line inside a `setLines` updater, which has not run yet when `undo` is called. Reading from a ref fixes it.
2. **Saves overwrite each other.** `/play` and `/sheet` each read the whole Hero, change it and write it back, and the sheet fires several at once.
   - Three solo Countdowns and one blaster attack: a tick or the shot mark was lost in 3 of 3 runs.
   - Adding Immobilised: its Countdown was not saved in 2 of 6 runs, so it never expires.
   - Target Score completing Security spike: progress stayed at 13 of 20 in every run, although the feed said Complete and control was granted.
3. **Shared timed conditions break.** Countdowns are matched by name, and only the roller's sheet reacts when one ends.
   - Another Hero's roll ends your Weakened Countdown: you stay Weakened for good.
   - Two Heroes Weakened: the roller lost their own condition while its Countdown still had 5 to run. The Hero whose Countdown ended kept theirs.
   - The GM presses End on Immobilised: the Countdown goes, the condition stays, Speed stays 0m.

## Major

4. **Dying Heroes mark Hit Points from incoming damage.** The rules say Willpower (armour still usable).
5. **Fury does not end when it should.** A Berserker with Deathless Fury stays Furious when Unconscious. A Tank with Juggernaut's Resolve stays Furious when Dying. Either feature switches off both checks (`CharacterSheet.tsx:117`).
6. **Undo, once fixed, is still wrong in places.**
   - It restores an old total: enter Fury, use Adrenaline surge, undo only Fury, and both payments come back.
   - Undoing a stance switch refunds Willpower but keeps the new stance.
   - Undoing Interrupt the GM refunds Willpower but the Heroes keep the Focus.
7. **Rests.**
   - "Back to the hero sheet" without taking the rest counts you as having taken it.
   - You can take the same rest again, clearing more slots each time.
   - If the GM interrupts a short rest while you are on the rest page, you can still take it and get the benefit.
8. **Offers.** If the sender undoes before the ally answers, the cost is refunded and the offer stays, so the ally can still accept it.
9. **Area power Difficulties are labelled a tier out.** The GM sees 14 (Tier 1) up to 20 (Mythical). Ruling R-02 is T0 14, T1 16, T2 18, T3 20 (`lib/hero/areaPowers.ts:36`).
10. **Adrenaline surge has its own Use button**, which charges 1 Willpower on top of the 2 taken by Enter Fury.

## Minor

- Only one incoming attack can be live at the table. Sending a second silently replaces the first.
- Assess ends on heavy damage from the incoming card, but not from the Massive button on the sheet.
- Sabotage charges: detonating marks no Willpower, though the card says 1 per detonation. Please confirm which is meant.
- Tragic Resilience is still offered after Two hearts has already cleared the slot.
- The Sustain Fury question is lost on reload.
- Changes with no feed line: a Countdown ending on someone else's roll, an offer being answered (nothing on the sender's sheet), the GM ending your system control, a rest ending Fury.
- Any group member can clear another Hero's incoming attack or end a Countdown through the API.
- On `main` too: the armour "+" button returns 403 for account Heroes.

## Fixes

Type check and 382 unit tests pass. Scenarios were re-run in the same browser setup.

| # | Fix |
|---|---|
| 1 | Undo reads the line from a ref, and a second press does nothing. |
| 2 | One save queue per Hero in the browser, and account Heroes are rewritten with the row locked. |
| 3 | A timed condition follows the Hero's own Countdown, whoever rolled it down or ended it. |
| 4 | A Dying Hero marks Willpower from incoming damage and from the damage buttons. Armour still works. |
| 5 | Deathless Fury carries Dying only; Juggernaut's Resolve carries Unconscious only, on 0 Willpower. |
| 6 | Undo takes back only what that press did. Stance and Focus are restored too. |
| 7 | Backing out is not taking a rest. A taken rest can't be taken again from the banner, and the footer warns. An interruption reaches the open rest page. The phone overview now respects the vote. |
| 8 | Undo withdraws an unanswered offer. Once accepted, it says it can't be undone. |
| 9 | Labels read Tier 0 to Tier 3. |
| 10 | Adrenaline surge has no Use button of its own. |

Judgement calls to check:

- A taken rest ends timed conditions (Weakened, Immobilised), since a rest outlasts any Countdown.
- A player who has already taken the table's rest can still open it from the footer, with a warning rather than a block.
- Accepted offers cannot be undone by the sender, so the cost stays paid.
- A timed condition added before this change, with no Countdown running, stays until removed by hand.

### Minor findings

| Finding | Fix |
|---|---|
| One incoming attack at a time | Attacks queue. The card shows how many are waiting, and the GM can withdraw each one. |
| Massive button left Assess running | The sheet's damage buttons end it under the same rules as the card. |
| Sabotage detonation cost nothing | Detonate now marks 1 Willpower, as the card says, and the separate Use button is gone. |
| Tragic Resilience offered after Two hearts | An offer drops away once a slot on that track is free, and returns if that is undone. |
| Sustain Fury question lost on reload | Kept with the Hero until answered. |
| Missing feed lines | Lines for a Countdown ending on another's roll, the Focus passing, a GM ending a Countdown or your system control, an offer being answered, and a rest ending Fury. The feed keeps six lines, up from four. |
| Anyone could clear others' attacks and Countdowns | Only that Hero's player or the GM, in the app and the API. |
| Armour "+" returned 403 | Account owners can set their own armour slots. The old player Heroes are unchanged: GM only. |

Still open:

- Any group member can still answer or withdraw another Hero's offer through the API.
- The rule readings below are unchanged.

## Checklist status

| Area | Result |
|---|---|
| Willpower, uses, costs | Cost, uses, Dying doubling and the short-of-slots line pass. Undo fails (1). |
| Fury | Entry, banner, +3m, damage bonus, Savage Fury, Sustain, last HP, Deathless at 0 HP, Juggernaut on 0 WP and War cry pass. See 5 and 10. |
| Focus and Countdowns | Focus passing, Interrupt (6 when Dying), ignore damage dice, Ignited and Douse pass. Solo ticks fail (2), timed conditions fail (3). |
| Conditions | Disadvantage with sources, Speed, penalty doubling, reminders and Stunned warning pass. |
| Rests | Propose, vote, GM start, interrupted full, auto-close and project tracker pass. See 7. |
| Ammunition | Marking, Lucky shot, empty, reload and GM switch pass solo. Marks can be lost (2). |
| Incoming attacks | Hit on >=, Evade, Block, resistance, armour last, Stand firm with Mental toughness pass. See 4. Parry and Slip not driven in the browser. |
| Watched interrupts | Two hearts, Get back up, Transcendent will pass. Nothing Left to Lose not tested. |
| Area powers | Concussive Wave, System shatterer, GM override and hidden Difficulties in the UI pass. See 9. Ichor bind not tested. |
| Offers | Patch Up (2 slots with Bacta Veteran), accept, decline and Litany pass. See 8. |
| Stances and Assess | First free, switching costs 1, Countdown (6) with Steady Read, ally chip pass. |
| Prepared resources and rituals | Prepare counts, use, Blind Countdown, shared Security spike pass. Solo progress fails (2). |
| Inventory | Over capacity asks, remembers and asks again pass. |

Simultaneous rolls from three players all counted on a shared Countdown, so the shared-state row lock works. No sideways scroll at 390px wide.

## Your unconfirmed rule readings

- **Parry and Slip the blade free:** this conflicts with the core rule that Trigger moves cost 1 Willpower each. I would charge 1.
- **Drop one threshold:** the reading is sound. Note that one Stand firm turns instant death into Massive; decide whether you want that.
- **Target Score uses the total with modifier:** reasonable, and it only differs for rituals.
- **Timed conditions:** Stunned and Ionised also have Countdown (6) in the rules, and neither starts one.

## Before a live test

The heist adventure is currently marked inactive in the live database, so its Despair pool will show as frozen.
