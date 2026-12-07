# v2 Heroes migration: plan (DEFERRED, not built)

**Decision (7 December 2026):** parked. Production stays as it is and this branch does not touch the old players or Heroes. Heroes will be added by hand from the JSON backups once friends have profiles, and assigned to adventure groups later. The claim page (`/claim`) and My Heroes list (`/heroes`) exist but are not linked. The plan below is kept in case it is wanted later.


## Principle
Copy, never move. The old tables (`characters`, `heroes`, `despair`, `roll_events`, `deleted_characters`) stay exactly as they are and stay the source of truth until the day v2 launches. The copy is a script that can be run any number of times. Rolling back means switching one setting back and, if wanted, dropping the new tables.

## What moves
| From (old) | To (new, in the `v2` schema) | Notes |
|---|---|---|
| `heroes` (build decisions, `data`) plus `characters` (name, species and so on) | `v2.heroes` | One row per Hero. Keeps `legacy_character_id` (unique) so the copy is repeatable and traceable |
| `characters` HP, Willpower, Armour slots | `v2.hero_state` | Standalone state, as in the spec. State inside a group arrives in Phase 2 |
| Owner | `v2.heroes.owner_id` | Filled from `legacy_claims`. A Hero whose player hasn't been claimed has no owner yet and gets one when they claim |

## What stays where it is for now
- Despair and the roll log: they belong to groups, so they move in Phase 2.
- Deleted characters: stay in the old table and in your backups. Not copied.
- Characters with no built Hero: the existing "build a half-built Hero for every character" step runs first, so every character has one to copy.

## Who can see what
Today a passcode, or a claimed account, shows every player's Heroes. After the move, the owner sees their own Heroes, and the GM sees all of them. Others see nothing until Phase 2 adds groups and sheet sharing.

## Order of work
1. Fresh backup (the download on `/admin/setup`).
2. New migration creates `v2.heroes` and `v2.hero_state`. Additive only.
3. A copy script, with a **dry run** that prints a report and changes nothing: counts, the Heroes it would create, any it can't read.
4. Real run, then a **verify** step that compares every copied Hero field by field with its original and lists any difference.
5. A setting, `HEROES_SOURCE` (`v1` or `v2`). Preview switched to `v2` to test. Flipping it back is the rollback.
6. Production stays on `v1` until v2 launches.

## The catch to decide
Preview (v2) and production (v1) share one Supabase project. Once preview reads the new tables, edits made there don't reach production, and edits players make in production don't reach the new tables. So:
- Until launch, treat the v2 copy as **disposable test data**. The script can wipe and re-copy it.
- On launch day: freeze v1 (read-only), take a backup, run one final copy and verify, then flip production to `v2`.

## Tests
The copy runs on a throwaway Postgres in the test suite, with edge cases: no build, odd characters in names, duplicate runs, unclaimed player, claimed later.
