# Species: one source

The species wording lives in Notion once (the playtest manual and the source books). `content/species/species.json` is that
text, read into structured data, and the builder reads from it.

## Refreshing it

1. Fetch each rulebook page with the Notion tool and save the result as a `.json` file in one folder (the playtest manual,
   Allies and adversaries, Beyond the Stormwall, Myths and Fables, the Unlikely Intergalactic Collection, Luthen Rael's, the
   Essential Guide to Droids).
2. `npm run species:ingest <that folder>` rewrites `content/species/species.json`.
3. `npx vitest run lib/hero/speciesSource.test.ts` says where the builder's mechanical data has drifted from the text.

## What reads it

- `lib/hero/data/speciesSource.ts` looks a species up (builder id to source id, e.g. `droid-2` is "Second class droids").
- Blurbs (`blurbs.ts`) come straight from it.
- Named abilities (`features.ts`) take their wording from it. The hand-copied list still decides which are shown as abilities
  (proficiency-only lines and cosmetic optional ones stay out), and the rulebook adds any real ability the hand list missed,
  such as Light-sensitive vision.
- `speciesSource.test.ts` checks damage thresholds, fixed trait increases, blurbs and ability text against it.

## Not yet

- Pantoran, Pkorian, Besalisk and Anzellan are not in the pages read so far, so they keep their hand-copied text.
- Human's ancestral origins are not read (its block lays them out differently).
- Grants (trait increases, skills, choices) are still typed in `species.ts` and only checked, not generated.
- Starting languages are still typed in `languages.ts`; the source has them as text ("Galactic Basic and one other of choice").
- The rules site shows species from the playtest page, as written in the rulebook. (A species guide page built from this file was tried and removed: the rules already cover it.)

## Origins and careers

Same idea, same folder of fetched pages: `npm run entries:ingest <folder>` writes `content/entries/entries.json` (13 origins,
24 careers). Each entry has its blurb, its named lines (starting equipment, proficiencies, abilities), and the book it says it is
"Included in". Add the Galactic Occupations page to the folder; it lists every career.

- `lib/hero/data/entrySource.ts` looks entries up and holds the house typography (`house()`: curly apostrophes, no spaced dash).
- Blurbs and ability wording come from it, the same hand-list-decides-what-is-shown rule as species.
- The book groups on the origin and career lists (`pickInfo.ts`) come from the "Included in" line. "XX" means no book yet:
  Meknek, Outlaw, Criminal and Treasure Hunter sit under the working title "Atlas Dahlia’s Meditations".
- `entrySource.test.ts` checks every origin and career has an entry, the book groups, and the ability wording.



## Paths and archetypes

`npm run paths:ingest <folder>` reads "Shadows & Light: A Book of Paths" into `content/paths/paths.json`: for each of the eight
paths its blurb, its "Proficiencies and bonuses" lines, its resource sections, and each archetype with its blurb, whether it is
"Unavailable for Beta Pre-Release", and its features at levels 1, 5 and 9.

- `lib/hero/data/pathSource.ts` looks them up. Archetype feature text (`archetypeFeatures.ts`) now comes from it; the old hand
  copy had gone stale (Choir of the unseen was missing two of its three stances, Cosmic flow had old wording).
- The path list and the archetype list show the rulebook's blurbs.
- `pathSource.test.ts` checks that the builder's paths have the same archetypes, the same ones locked, features at 1, 5 and 9,
  and the same skill choices and saving roll proficiencies as the rulebook.
- Still typed in `paths.ts`: trait pairs, casting, resource dice and weapon proficiency (checked only for skills and saves).
