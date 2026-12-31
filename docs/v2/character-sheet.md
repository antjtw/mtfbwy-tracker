# Character sheet

`/c/<id>` shows the full sheet for any Hero built in the builder (older tracked characters without a Hero keep the slot tracker).

## Layout
Follows the wireframe: two halves.
- **Left half:** the six trait scores across the top (press one to roll it). Beneath, two quarters: Bonuses, Saving rolls, Passive skills and Proficiencies and languages in the first; Skills in the second.
- **Right half:** one status block with Movement (Evasion, Speed, Grid), Willpower, Armour, Health and damage (real thresholds; pressing a card marks hit points) and Conditions. Below it, the tab bar and its content: Load out, Taking action (Passives, Manoeuvres, Moves, Trigger moves, Rituals), Inventory (credits and items), Background.
- **Conditions** come from the rulebook's Conditions section: press one to say you have it and its wording opens underneath. They are saved with the Hero.
- **Breakdown** (toggle beside the title): what builds each trait score, the Minor and Major thresholds, Evasion and proficiency bonus, and what each level added. Edit character and Level up sit beside it.
- On tablets the right half drops below the left; on phones everything stacks.

## Rolling
A number you can roll is a bordered button; a number that is only a value is plain. Traits, saving rolls, skills, the casting modifier and a weapon's attack open the Dyad roller with the modifier ready. A path die and a weapon's damage throw their dice straight away (damage adds its flat bonus). Proficiency bonus, Fury bonus, level and passive skills are values only.

## Data
- Weapons, items, credits and notes live in `hero.play` (`loadout`, `inventory`, `credits`, `notes`), saved through `PATCH /api/heroes/<id>/sheet`; all input is cleaned in `lib/hero/playData.ts` (including `parseDamage` for "1d6+1").
- `lib/hero/sheet.ts` builds everything else from the Hero. New: thresholds and the ledgers behind them (the engine now returns `thresholdLedger` and `evasionLedger`), proficiencies, languages (species languages plus any chosen in the builder), path progress.
- Components are in `components/sheet/` (`CharacterSheet`, `Loadout`, `ActionTabs`, `Breakdown`).

## Not yet
- Conditions do not change any numbers yet; they are reminders with the rules text.
- Armour and equipment feeding Evasion and armour slots.
- Rolling a power or ability from its card; unarmed and weapon damage types and ranges are free text.
- The sheet design you are making in Figma: this is built on the existing tokens, ready to restyle.

## Lockup and skills list (Figma "Hero sheet", large and small)

- **Lockup** (`components/sheet/CharacterLockup.tsx`): a 64 px portrait, then the name (24/32 on large, 19/28 on small, 20 px then 12 px gap), the build line with gold bullets that can wrap, and "Edit this Hero". A Hero has no picture yet, so the portrait shows the first letter of the name; pass `portrait` when there is one. "Edit this Hero" replaces the toolbar's "Edit character"; "Level up" stays in the toolbar. The player's name above the heading is no longer shown.
- **Skills list** (`.cs-skills` in the left half): 18 rows of 44 px in the design's order (Athletics, Astrogation, Animal Handling, Coercion, then alphabetical). Each row has the 12 px tier marker, the trait, the name, any Advantage or Disadvantage mark, and the modifier in a 48 × 44 px target with a 48 × 32 px face (12 px between parts). The list is 255 px wide on large screens and at most 360 px on small. The row's tier name is read out to screen readers.
- **Legend** sits directly under the last row and uses the same marker component (`SkillTier`, SVGs in `public/skill-tiers/`): outlined circle, half-filled circle, filled circle, diamond.
- The values in the designs (+7, -1 and so on) are sample data. Modifiers still come from the engine.

## Amended hero sheet (skills row, Mastery, small-screen carousel)

- Skill row order: tier marker, trait, signed modifier (48 x 44 target, 48 x 32 face), name, roll status. Rows are 52px. On large screens the name ellipsizes on one line when a status icon is present; on small screens it wraps. The full name is always in the accessible label.
- `rollModifiers` now returns `effects` per skill or save (`kind`, `source`, `text`, `conditional`). Conditional effects (a lead-in such as "when concealing items", or a trailing condition) show a context block under the skill and a status icon, but are never added to the roll: the roller shows a reminder and the player adds the die. Unconditional effects still preset one die.
- Mastery is drawn only for a proficiency step of 4 or more. The engine only produces 0 to 3 today, so nothing shows it yet; the legend lists it.
- At 768px and under the sheet shows one section at a time (Stats and bonuses, Slots, Skills, Abilities, Inventory, Notes), stepped by the header arrow. Sections are hidden by CSS from `data-sec` attributes, so nothing jumps before hydration. The overview icon is inactive by design. Weapons move under Moves on small screens.
- Follow-up, not built: an optional portrait chooser in the builder (upload limits, types, storage and errors to confirm).

## Abilities and mobile navigation (second handoff)

- Next arrow: pale gold at rest with a dark glyph; hover (only where the device can hover) is Surface/Gold/Darker with a light gold glyph; press adds an inset gold outline; keyboard focus is an outer gold ring. Accessible name "Next section".
- Abilities: five tabs (Passives, Manoeuvres, Moves, Trigger moves, Rituals) in a 3 + 2 grid on small screens with 44px targets, wrapping rather than scrolling. Features are a flat list: source, title, text, divider.
- Limited uses: `SheetAbility.uses` is read from the wording ("twice per short rest" is 2; "once per" is 1). A small Use button and "n of N used · Per full rest" replace the checkbox. The server caps at `uses`; `usePlay` now keeps the last confirmed counts so a failed save restores them. Resources such as Fury usages still use the boxes in Bonuses.
- Mobile overview: the four-part control opens a vertical list of full-width tiles (Stats and bonuses to Imagery) with Breakdown set apart. Breakdown is a destination reached from there, with a way back; on large screens it is a link beside Level up. The Sheet / Breakdown tab strip and the standalone Level up link are gone; Level up now sits under Edit this Hero.
- Despair sits under the lockup with no card, on both sizes.
- Imagery: the app has no Hero images yet, so the section shows an empty state. It is hidden on large screens until there is a gallery.

## Six tabs (29 December 2026)

The small-screen carousel, its header and the overview are gone. The sheet has six tabs, in one list in `components/sheet/heroTabs.ts`: Foundations, Skills, Passives, Moves, Loadout, Inventory.

- **Phones (768px and under):** Hero name and picture, Despair and Conditions, Vitals, the icon tab bar, the open tab, then links to Short rest, Full rest, Breakdown, Background and notes and Imagery. 16px between blocks. Hit Points, Armour and Willpower are one row of tiles pinned to the top while scrolling; pressing one opens its slots (only one at a time). Evasion and Speed are read-only tiles under them.
- **Large screens (769px and up):** Foundations (trait scores, saving rolls, bonuses, proficiencies and languages) and Skills stay open in the left half. The right half has the vitals tiles, then a strip of four tabs with an icon and a label (Passives, Moves, Loadout, Inventory), opening on Moves. The strip fills its column and scrolls sideways when the tabs don't fit (about 555px needed, 481px in a 1025px window); choosing a tab slides it into view without moving the page. No scrollbar. Between 769 and 1024px the page is one column: vitals, left half, tabs.
- Every tab's content is drawn once. `data-active` (the open tab) and `data-large` (the tab the right half shows) on `.cs` choose what the stylesheet shows. Only the vitals and the tab bar have two versions, one hidden by CSS on each size.
- **Moves** has four headed sections (Manoeuvres, Moves, Trigger moves, Rituals), empty ones left out. **Passives** is one list with the source above each name. Passive senses are gone, from the sheet and from `buildSheet`.
- **Loadout** has five cards: Unarmed attack (names the ability that improves it), Primary weapon, Secondary weapon, Armour, Shield. Each of the last four has a Change link that opens a bottom sheet of the matching things the Hero carries, plus Nothing equipped. A swap is one save and the old item goes back to the pack. Career armour can't be taken off. The Change sheet also has Remove, which empties the slot without putting the thing back in the Inventory; a weapon typed in by hand offers only Remove.
- **Shields** are worn as well as armour. `hero.equipment.shieldId` sits beside `armourId`; `armourId` takes armour only. A shield an older Hero saved as armour is read as their shield. A shield adds its armour score to the armour slots, taking it off removes them, marked slots are kept and never exceed the slots there are (`armourPatch` in `lib/hero/applyEquipment.ts`). The shield card reminds the player when a two-handed weapon is equipped, and does not block it.
- **Inventory** lists everything carried that is not in the Loadout (`inventoryRows` in `lib/hero/inventoryItems.ts`): slots used, credits, Equipment, then the two ways to add. Equipped things are left out of the list but still count towards the slots. Equipping from the details keeps them open, saying Equipped, with Un-equip. Someone else's sheet hides both ways to add.
- Skill, saving and trait rolls roll as soon as they are pressed (`RollRequest.now`). A roll with a "when this applies" reminder opens the roller ready instead. The casting modifier is a plain value; the path die is always a button.

## Forms, notes and rolls (30 December 2026)

- **Condition notes:** `ConditionBlocks` is the only component that draws them. Under a skill there is no marker (the row shows one); under the saving rolls Advantage and Disadvantage notes carry a 24px A or D. A third kind, "note", is plain wording with no dice (a reroll). It is recorded as an effect with op "note" in `content/effects/effects.json`, shown under the skill or saving roll, and never changes a roll or sends a reminder to the roller. Four abilities have one today (P'korian Keen senses, Deceptive Charm, Fortune Favours the Bold, Overflowing with Power).
- **Weapon levels:** a weapon has an optional `level` (0 untrained, 1 trained, 2 proficient, 3 expertise). Trained adds half the proficiency bonus (rounded down), proficient all of it, expertise double. It changes the roll to hit only. A weapon saved without a level counts as 2 if it was proficient and 0 if not. A Path that grants the weapon raises the level to 2 if it is lower, and never lowers it. Mastery has no number in the rules, so it is left out.
- **Rolls:** every roll button opens a configure panel, and nothing rolls until Roll is pressed. Pressing Roll closes the panel, throws the dice across the page, and opens the result when they settle (with reduced motion the panel stays open and the result replaces it). Willpower and Despair are marked once, when the main button on a result is pressed; if Despair can't be saved nothing is marked and the player can press again.
- **Results:** a critical (matching dice) needs no question; any other result asks whether the roll succeeded or failed. Confirm, Continue (the roll deals damage and succeeded) or Roll a d20 (critical failure, 3 Willpower and 3 Despair, then the d20 table in `lib/critFailureTable.ts`; the sheet never applies the row's effect).
- **Damage:** minor critical doubles the weapon's dice and flat bonuses (Fury damage too); major critical deals the dice's most, doubled. Path dice and added dice are never doubled. The proficiency bonus is never part of damage.
- **Defiant:** offered on the result of an action roll with no matching dice, while its use is unmarked. Switching it on marks the use and rolls a d4 in the background. Its Use button is gone from the Passives list; the count and when it comes back stay.
- **Reading someone else's sheet:** every roll still works and leads through every panel, but nothing is marked and the result says so.
- Path dice, skills, traits and saving rolls no longer roll as soon as they are pressed; each opens its configure panel first.

## Luminous spec, 30 December 2026

- **Weapon levels** run 0 to 4 (Mastery adds a Mastery Advantage). A weapon's level is saved by its inventory item, so swapping a weapon keeps it.
- **Path dice:** `pathDiceRows` (`lib/hero/pathDice.ts`) lists the rows in Add adjustments from the features in `content/effects/effects.json`. A cost is marked once, together with the result's own Willpower change; Targeted navigator marks its use at the same time.
- **Phones:** vitals tiles use label 12/16 Medium, amount 19/28 Bold, 6px pips; the open panel sits 12px under the tiles and the damage buttons are 78px high.
- **Armour slots** use the shared `Stepper`; message boxes use `Notification`.

## Vital gauges (gauges spec, draft 1)

The Hero sheet's vitals are three gauges, not tiles. Built in `components/sheet/VitalGauge.tsx` (the drawing), `Vitals.tsx` (gauges, marking buttons, help line, damage levels, Movement), `VitalsPin.tsx` (the strip) and `lib/vitals.ts` (what each gauge shows, the help line, the screen reader words; tested in `lib/vitals.test.ts`).

- One set of vitals and one tab bar sit outside every tab panel. Pressing a tab swaps the panel only, so the gauges are never redrawn.
- Each piece of an outline is a slot, drawn as a dash of one path. Left is thick gold, left with a Willpower penalty is thick amber (the first `wp_max - 6` pieces), marked is thin navy, locked is faint.
- Minus marks one slot, plus clears one, so the number you see moves the way the buttons say.
- The strip (58px, 8px from the top, tab bar 8px under it) appears when the gauges scroll off the top. Pressing it scrolls back and focuses the "Vitals" heading. Changing tab while it shows scrolls the new panel to sit under the tab bar.
- The armour slots stepper lives on the Armour card in the Loadout tab. The older tracker, the Games Master's view, `SlotGrid` and `Stepper` are unchanged.

Decisions taken as the spec's "for now" answers: damage levels turn off at 0 Hit Points; gold means "left" on the Hero sheet only; the strip is pinned on large screens as well as phones.

Choices made where the spec was silent:
- The help line, when Willpower is past 6 marked with some left, says how many are left ("Mark 2 more and you fall Unconscious"), not always "1".
- On someone else's sheet the damage levels drop their "Mark N" line, as nothing can be marked.
- The Damage heading over the levels, and the "Evasion" and "Speed" row text on phones, were not named in the spec.
