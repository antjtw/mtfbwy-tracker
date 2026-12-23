# Mechanics branch: what to test

Branch `mechanics` builds the interaction spec (Claude Docs: "MTFBWY sheet mechanics: interaction spec") into the sheet and the adventure table. Nothing here is on `main`. Everything was checked by type-check and unit tests only (370 tests), never in a browser or with two accounts.

## How to run it

- Solo: any Hero sheet. State lives in the Hero's play record (`hero.play.used`).
- Shared: open the same adventure as a GM and two or more players. Shared table state lives in `v2.adventures.state` (column already added to the live database) and is polled every 3 seconds.
- The test adventure is the heist, `d0a1c7e2-5b3f-4c19-9a68-2f4e8b1c7d90`. The GM is Naoise.
- Every automatic change should post a line to the feed with Undo. If a change happens without a feed line, that is a bug.

## Four rules to hold the app to

1. The app does the bookkeeping, the table does the judgement.
2. Every automatic change is visible and undoable.
3. Your own sheet changes at once. Other people's sheets change by offer.
4. It never blocks, it always warns.

## Checks

Tick each one off. "Shared" means it needs a table.

### Willpower, uses and costs
- Pressing Use on an ability with a Willpower cost marks that Willpower and spends a use. Undo gives both back.
- The same press while Dying marks double the Willpower.
- With no Willpower slots left, the feed says how many it was short. It still lets you carry on.

### Fury
- Enter Fury: marks 1 Willpower (2 with Adrenaline surge), spends a use, shows the Furious banner with the Fury damage.
- Speed tile adds +3m in Fury with Adrenaline surge.
- Fury damage is added to damage rolls for standard and advanced physical weapons, unarmed and natural attacks. Not blasters.
- Savage Fury adds its extra d6 to melee damage while Furious (Berserker, level 5).
- Fury ends when the last Hit Point slot is marked, on End Fury, on gaining Dying or Unconscious, and on a rest.
- Deathless Fury (Berserker, level 9): Fury carries on at 0 Hit Points, then the Hero falls Dying when it ends.
- Juggernaut's Resolve (Marauder Tank): if Fury ends on 0 Willpower, the Hero falls Unconscious.
- War cry (Berserker): the Fury banner has the Coercion roll. The Tusken War cry opens the same roll from its Use button.
- Losing the Focus in Fury without attacking asks whether to sustain it.

### Focus and Countdowns
- While the GM holds the Focus, controls that need your own Focus are disabled with the reason in a tooltip and on screen: ability Use buttons (except trigger moves), Enter Fury, weapon Roll to hit and Reload, skill rolls, casting rolls, area powers, offers to allies, Assess and Target Score work. Saving rolls, damage rolls, trigger moves, incoming attacks, rests and Interrupt the GM stay open. Taking the Focus unlocks everything.
- Focus passes to the GM on a failed Dyad roll. "I take the Focus" is free. "Interrupt the GM" costs 3 Willpower (6 when Dying).
- Countdowns tick down on every Hero roll, not the GM's. At zero they end with a feed line.
- Abilities that name a Countdown in their wording start it when used (Jury-rig starts one at 4). Undo ends it.
- Weakened and Immobilised start a Countdown (6) when added and end with it. Weakened also ends when a rest is taken.
- Ignited: taking the Focus rolls 1d6 Fire. "Douse the flames" marks 1 Willpower and clears it.

### Conditions
- Weakened and Dying: every action roll starts with Disadvantage and names the condition as the source. Damage dice do not.
- Dying doubles the Willpower penalty on rolls. Weakened and Dying halve Speed. Immobilised sets it to 0.
- Frightened and Prone appear as reminders on the roll card. Stunned and Unconscious warn when taking the Focus.

### Rests (shared)
- A player proposes a rest. Others vote. It starts on a majority or tie, the proposer counting as yes.
- The GM can start a rest directly, and can interrupt it. Interrupted short gives nothing. Interrupted full counts as short.
- The rest closes on its own once every player has taken it. The banner counts who has.
- Full rest, "Work on a project": enter a Target and Difficulty and the tracker opens on the sheet.
- Prepared charges, Countdowns and states clear on the right rest.

### Ammunition
- Weapons with a Reload property show tick boxes. Each attack roll marks one. A 12 on either die (Lucky shot) marks none.
- Empty weapon shows "Reload (manoeuvre)". The GM can switch tracking off for the adventure.

### Incoming attacks (shared and solo)
- The GM sends an attack at a Hero, or the player types the numbers. The card compares against Evasion. A hit is attack greater than or equal to Evasion.
- Evade (+3, 1 Willpower), Block (best of STR or FOR, 1 Willpower), Improved evade (+5, 2 Willpower).
- Damage: resistance halves (rounded down), then threshold reductions, then armour (1 per slot) last. Twice the Massive threshold is death.
- Stand firm, Mental toughness (drop a threshold), Parry and Slip the blade (type the die roll) appear only for Heroes who have them.
- Apply marks Hit Points, Willpower and Armour at once, with one Undo line.
- Prone and Hidden reminders show on the card.

### Watched interrupts
- Marking the last Hit Point slot offers Two hearts, Tragic Resilience or Get back up. Last Willpower slot offers Transcendent will or Nothing Left to Lose. Never spends without asking.

### Area powers (shared)
- Concussive Wave, System shatterer (needs Fury), Ichor bind: one roll against every adversary in range.
- At a table, the Hero says how many adversaries. The GM sets each Difficulty (hidden from the player's UI) and can override hits.
- Major critical success hits all. Major critical failure hits none.

### Offers to allies (shared)
- Patch Up: pick an ally and a Hit Point slot (2 with Bacta Veteran) or a condition. The ally accepts or declines on their own sheet.
- Litany: one press offers 1 Willpower to every ally.

### Stances and Assess
- Stances (Form mastery, Battle harmony): chosen when taking the Focus. First is free. Switching mid-Focus costs 1 Willpower.
- Assess (Vanguard): pick Target, Threat or Weakness, name the subject, 1 Willpower and a use. Countdown (4), or 6 with Steady Read. Allies see a chip. Ends on its Countdown, on heavy damage (Massive only with Steady Read) or on assessing again.

### Prepared resources and rituals
- Sabotage charges, Heavy ordnance, Combat Stims, Field Snares: Prepare sets the count (proficiency bonus, or INT modifier with a minimum of 1). Use spends one. A full rest clears the rest.
- Sabotage Blind starts its Countdown (4).
- Target Score tracker: set Target and Difficulty, work on it with a tool choice (none is -12, proficient +1d6, expertise +2d6) and optionally a casting modifier. Progress follows the rules table.
- Security spike: finishing the Target Score gives "Controls the system" with a Let go button. At a table it is shared: the GM's panel lists it with "End their control (3 Despair)" and the Hero's banner disappears. The GM's Despair itself is tracked outside the app.

### Inventory
- Over capacity asks before marking Willpower, remembers what was paid or waved through, and asks again only when the load rises further.

## Rule readings that are mine, not the rules'

Confirmed by Ant: hit on greater than or equal to Evasion; each armour slot takes 1 off damage, applied last; one of each trigger move with bonuses stacking; resistance rounds down.

Not yet confirmed:
- "Drops one threshold" lands the damage at the top of the tier below (Massive twice-over drops to Massive).
- Parry, Slip the blade and Mental toughness have no stated Willpower cost beyond what the card says. Parry and Slip are free, Mental toughness and Stand firm cost 1.
- Target Score progress uses the roll's total including its modifier as the "dice total".
- Timed conditions (Weakened, Immobilised) start a Countdown (6) as soon as they are added.

## Known gaps

- Droid Saviour (needs to know which allies are droids).
- Delay it and Ask the GM (Assess) mark Willpower and post a feed line, but nothing reaches the GM.
- Hidden Difficulties for area powers are hidden in the UI only; the shared state is visible to members through the API.
- Difficult terrain, multi-target Frenzy Fury, Form mastery's effects-index entry, companion sheet tags.
- None of this has been tried with real devices or two accounts.
