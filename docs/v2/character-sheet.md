# Character sheet

`/c/<id>` shows the full sheet for any Hero built in the builder (older tracked characters without a Hero keep the slot tracker).

## Layout
- **Top:** the six traits (press one to roll it), then Movement (Evasion, Speed, Grid), Willpower, Armour and Health and damage. The damage cards use the Hero's real thresholds and mark hit points when pressed. Armour slots have a stepper until equipment exists.
- **Below, in 1/4, 1/4, 1/2:**
  - Bonuses (level, proficiency bonus, path die, Fury bonus and usages, casting modifier), Saving rolls, Passive skills, Proficiencies (weapons and armour, tools, languages).
  - Skills, with the proficiency mark, trait, modifier and any Advantage or Disadvantage.
  - Load out (unarmed, primary, secondary), then tabs: Taking action (Passives, Manoeuvres, Moves, Trigger moves, Rituals), Inventory (credits and items), Background.
- **Breakdown** (the toggle beside the tabs): what builds each trait score, Minor and Major threshold, Evasion and proficiency bonus, and what each level added (the printed sheet's second page). Edit character and Level up sit beside it.

## Rolling
A number you can roll is a bordered button; a number that is only a value is plain. Traits, saving rolls, skills, the casting modifier and a weapon's attack open the Dyad roller with the modifier ready. A path die and a weapon's damage throw their dice straight away (damage adds its flat bonus). Proficiency bonus, Fury bonus, level and passive skills are values only.

## Data
- Weapons, items, credits and notes live in `hero.play` (`loadout`, `inventory`, `credits`, `notes`), saved through `PATCH /api/heroes/<id>/sheet`; all input is cleaned in `lib/hero/playData.ts` (including `parseDamage` for "1d6+1").
- `lib/hero/sheet.ts` builds everything else from the Hero. New: thresholds and the ledgers behind them (the engine now returns `thresholdLedger` and `evasionLedger`), proficiencies, languages (species languages plus any chosen in the builder), path progress.
- Components are in `components/sheet/` (`CharacterSheet`, `Loadout`, `ActionTabs`, `Breakdown`).

## Not yet
- Conditions beyond the Unconscious, Dying and Dead banners.
- Armour and equipment feeding Evasion and armour slots.
- Rolling a power or ability from its card; unarmed and weapon damage types and ranges are free text.
- The sheet design you are making in Figma: this is built on the existing tokens, ready to restyle.
