# Layout audit (proximity and measure)

Checked on 1280px and 390px wide: home, sign up, rules, rules search, species guide, legal, the Create your Hero overview and the builder pages.

Rules the site follows now:

- **Proximity.** A heading sits closer to what it heads than to what is above it (book headings 16px above their list, 48px below the last book). Related controls share a gap (the rules search and the All rules link, then a larger gap before Sections).
- **One source of top padding.** `<main>` supplies the 32px under the header. Page containers (`.home`, `.rules-layout`) add none of their own, so pages no longer start 100px or more down.
- **Heading to content.** `.page-heading` ends 32px above the page body (was 48px).
- **Paragraph spacing.** 12px between paragraphs of 19px text, 8px for 16px text (`--para-md`, `--para-sm`).
- **Measure.** Running text stays near 70 characters: Legal at 760px, card text at 72ch, rules reading column at 713px. Wide cards (species, origins) stay full width, their text does not.
- **Phones.** No horizontal scroll on any audited page (the species guide table wraps on narrow screens).

Not audited: the account and admin pages (they need a signed-in session), the character sheet and the GM pages.
