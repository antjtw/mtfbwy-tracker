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
- The rules site still shows species from the playtest page as before. Giving it species cards from this file is the next step.
