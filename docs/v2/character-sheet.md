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
- **Skills list** (`.cs-skills` in the left half): 18 rows of 44 px in the design's order (Athletics, Astrogation, Animal Handling, Coercion, then alphabetical). Each row has the 12 px tier marker, the trait, the name, any Advantage or Disadvantage mark, and the modifier in a 44 × 44 px target with a 44 × 28 px face. The list is 255 px wide on large screens and at most 360 px on small. The row's tier name is read out to screen readers.
- **Legend** sits directly under the last row and uses the same marker component (`SkillTier`, SVGs in `public/skill-tiers/`): outlined circle, half-filled circle, filled circle, diamond.
- The values in the designs (+7, -1 and so on) are sample data. Modifiers still come from the engine.

## Amended hero sheet (skills row, Mastery, small-screen carousel)

- Skill row order: tier marker, trait, signed modifier (44 x 44 target, 44 x 28 face), name, roll status. Rows are 52px. On large screens the name ellipsizes on one line when a status icon is present; on small screens it wraps. The full name is always in the accessible label.
- `rollModifiers` now returns `effects` per skill or save (`kind`, `source`, `text`, `conditional`). Conditional effects (a lead-in such as "when concealing items", or a trailing condition) show a context block under the skill and a status icon, but are never added to the roll: the roller shows a reminder and the player adds the die. Unconditional effects still preset one die.
- Mastery is drawn only for a proficiency step of 4 or more. The engine only produces 0 to 3 today, so nothing shows it yet; the legend lists it.
- At 768px and under the sheet shows one section at a time (Stats and bonuses, Slots, Skills, Abilities, Inventory, Notes), stepped by the header arrow. Sections are hidden by CSS from `data-sec` attributes, so nothing jumps before hydration. The overview icon is inactive by design. Weapons move under Moves on small screens.
- Follow-up, not built: an optional portrait chooser in the builder (upload limits, types, storage and errors to confirm).
