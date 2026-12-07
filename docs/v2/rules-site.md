# Rules site (first version)

`/rules` is the rulebook as one long page with a contents tree on the left (Figma "Rules / Template": a 347px contents column and a 713px reading column).

## How it works
- **Content:** `content/rules/rules.json`, generated from the Notion page "MTFBWY Closed Beta Playtest v1.2.0". It is a tree: the five parts (introduction, Creating a Hero, Creating a Starship, Playing, Running), their sections, and sub-sections (the species, origins, paths and careers each get their own entry). Notion's plain toggles become collapsible blocks; tables, callouts and quotes carry over. The "Legal Information" toggle is left out because the site has its own Legal page.
- **Contents tree:** `components/rules/RulesNav.tsx`. It opens down to where you are, follows your scrolling, updates the web address as you read, and becomes a "Sections" menu on a phone. Section bodies use `content-visibility: auto`, so the browser only draws the part you are near.
- **Refreshing the content:** fetch the Notion page, save the JSON result to a file, then run `npm run rules:ingest <file>` and commit the new `rules.json`. A rules change in Notion does not appear on the site until this is done.

## Known gaps
- No search yet (phase 3 plans keyword search and "ask the rules").
- Links to other Notion pages (for example the Luminous Beings Collection) keep their words but lose the link.
- Species, origin and career names in the contents are as written in the rulebook (for example "Twi-lek").
- The page ships the whole rulebook in one go (about 310 KB of text). If that becomes slow it can be split per section and loaded as you scroll.
