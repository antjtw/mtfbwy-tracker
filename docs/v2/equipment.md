# Equipment

Weapons, armour and tools come from the item cards in Figma ("MTFBWY Abilities and Items", page "Beta cards (Current)"), saved as `content/items/items.json` (73 weapons, 21 armours including two robes and a shield, 13 tools). Fix wording in Figma first, then in that file. `lib/hero/data/itemSource.ts` types it; `lib/hero/items.test.ts` checks it.

## What a career gives

- **Starter pack and tool:** always, from the career. Pack contents and the storage item (with its inventory slots) are in `lib/hero/data/starterPacks.ts`, taken from the rules' Starter packs section. They show under "From your career" in the Inventory tab and cannot be removed there.
- **Fixed kit:** the lines on the career (common clothes, Jedi robes and so on).
- **A weapon and armour to choose:** limited by the career's "Starting equipment" line (`lib/hero/data/careerEquipment.ts`) and by the Hero's tier.

## Rules the picker follows

- Items up to the Hero's starting tier are open. A Hero starting at level 1 is Tier 0; levels 2 to 4 are Tier 1; 5 to 8 Tier 2; 9 and over Tier 3. Mythical items are never offered.
- "Any weapon" on the eight general careers means any weapon except kyber weapons. Jedi careers take kyber weapons only and no armour. Other careers follow their own line (standard blasters, pistols, melee and so on).
- "Light armour" (Outlaw, Treasure Hunter) is every armour except Medium and Full coverage plastoid.

## Where to find it

Equipment is chosen from two places: the **Add equipment** button at the top of the Inventory tab on the sheet (`/c/<id>/equipment`), and an optional **Equipment** step in the builder, listed last on the "Create your Hero" page, below "Progress your path" (which reads "Not started: Begin your adventure at a higher level"). It reads "Not started" until a weapon or armour is picked and never blocks creating the Hero. The picker is limited by the tier of the level a Hero starts at (`startingLevel`). Levelling up in play does not open more starting gear: later items come from stores and the story, and can be added from the item list in the Inventory tab.

- Saving puts the weapon in the primary slot of the loadout (with its damage, trait, distance and properties) and stores the choice on the Hero (`hero.equipment`).
- Armour sets the armour slots on the sheet to its armour score. Its Evasion change is worked out by the engine and shows in the Breakdown. Jedi careers count Jedi Robes (+2 Evasion) without a pick.
- The Inventory tab has "Add from the item list" for anything else: loot, spares, tools.

## Not yet

- Changing armour later resets the armour slots used to zero.

## Open rules

- **Swapping armour:** the rules may allow it only on a rest, for free, or as a ritual (to be decided). The equipment page does not enforce any of this yet, so armour can be changed at any time.
- **Shields:** a shield adds its score to the armour worn. Gladiators take a shield or armour at creation (it is one list), not both; other Heroes can add a shield from the inventory list and raise their armour slots on the sheet.
- **Robes:** Scholar's Robes (Force scholar, +2 Evasion) and Traveller's Robes (Jedi Outcast, +1) are counted automatically, like Jedi Robes.

## Carrying (inventory slots)

The Inventory tab shows "Carrying 9 of 12 slots" with a breakdown (`lib/hero/carrying.ts`).

- **Capacity:** 4 for belts and pockets, plus the pack's storage item. Careers can add slots as a feature (`CAREER_CAPACITY`: Smuggler +3, hidden compartments to smuggle goods). Species can add or remove slots later (`SPECIES_CAPACITY`, empty for now).
- **Counts:** weapons in the primary and secondary loadout slots (swapping them is a manoeuvre, and loadouts still count), the career tool, each pack item (a stack is one slot), and anything added to the inventory.
- **Does not count:** armour, power cells, ammunition and casting components, the unarmed attack, and worn clothing and robes from the fixed kit.
- **Over capacity:** the sheet warns and explains the Willpower cost (1 for each slot over). It does not take Willpower itself, because the table rules on it for now.
- **Later:** an item size field on the cards, for things that take more than one slot.

## Starting above level 1

"Progress your path (Optional)" on "Create your Hero" is a link to `/heroes/new/level-up`: the ordinary level-up flow, run on the draft Hero before it exists (`components/builder/DraftLevelUp.tsx`, `LevelUp` in draft mode). It needs the creation steps finished first. Each level taken is kept in the draft's level log; the row then reads "Starting at level N" with "Take another level" and "Start again at level 1" (which also drops equipment above Tier 0).

On Create Hero the levels are checked (the engine's issues, plus each level's picks and card via `lib/hero/startingLevels.ts`) and saved as the Hero's level log, with `startingLevel` set to the level reached. That is what opens higher-tier starting equipment. Changing species, path or traits after taking levels can make a level illegal; the row then reads "In progress" until it is fixed or reset.

## Attacks and damage

- **Attack roll:** the weapon's trait modifier plus the proficiency bonus when the Hero is proficient with it, rolled with the Dyad. A weapon from the item list is proficient when the Path's (or a level-up's) weapon proficiencies cover it (`lib/hero/proficiency.ts`: "Standard blasters", "All physical weapons", "All kyber weapons, standard physical melee weapons", "All ichor weapons", or the weapon's own name). The tick is set when the weapon is picked and turns on if the Hero later gains the proficiency. A tick a player sets by hand is kept.
- **Damage roll:** the dice are thrown and the flat bonus is added for you, so 1d8+2 shows the die, the +2 and the total.
- **Locked row:** "Progress your path" on "Create your Hero" is locked ("Choose a path first") until a path is chosen; only the path is needed to take starting levels.
