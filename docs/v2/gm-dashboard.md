# Games Master dashboard (planned for 1.2)

One place per adventure for the Games Master. It is the Games Master's view of the adventure, separate from the player-facing adventure page.
See also `vtt.md` for the full virtual tabletop spec.


## Parts

1. **Vitals view.** Every active Hero in the adventure: HP, WP, conditions, armour.
2. **Despair view.** The adventure's pool, with +/- controls. The Games Master can always correct it (errors, or a player who prefers to roll manually). Starting value is 1 per active Hero, set once when the adventure first starts; after that only the Games Master changes it.
3. **Adversaries, NPCs and environments.** Add and track them for the adventure.
4. **Maps.** Add maps for the VTT.
5. **Items.** Create new items and assign them to Heroes.

## Despair history

A read-only log of who added or spent Despair and when. The roll events table already records additions.

## VTT roll feed (later)

A sidebar in the VTT showing a running thread of rolls, spends, attacks and misses for everyone in the adventure.

## Open questions

- Which of the five parts ship first. Suggested: Despair view, then vitals.
- Whether the Games Master can see Hero sheets read-only from the dashboard (they can already open them from the adventure page).
