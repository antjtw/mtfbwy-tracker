# Design audit: alpha play 1.1 (11 December 2026)

Method: rendered at 1280px and 390px (home, rules, rules part, legal, log in, sign up, the character sheet and its Inventory tab, Create your Hero, Select equipment, level-up, adventure group as GM and as player, the builder career step), with axe-core (WCAG 2.2 AA plus best practice) run on each, then read by eye against the Gestalt principles. Pages that need a sign-in were rendered from the real components with sample data. Audited against the existing system (the `--pad-*` tokens, the 4px grid, the gold-on-navy palette), not a new one.

## Summary

The structure is strong. The sheet reads as clear groups (traits, then skills, then status, then actions), the slot tiles use common region well, and the gold accent is rare enough to work as a focal point. Spacing follows the scale and every page passed at 390px with no sideways scroll. The weak spots were underneath: site-wide landmark and heading structure, 14 pages with no title, one contrast failure, and a few places where the same thing was said twice. Those are fixed. What is left is mostly about how the sheet behaves on a phone, which needs a conversation.

| Area | Score | Note |
|---|---|---|
| Gestalt | 4 | Grouping, similarity and figure/ground are good. The Inventory tab's fixed career list outweighs the player's own items |
| Layout and spacing | 4 | On-grid and consistent. Armour tile had dead space (fixed) |
| Typography | 3 | Clear levels, but 11 to 14px labels and notes throughout the sheet, and a stray 19px label (fixed) |
| Colour | 4 | One real contrast failure (fixed). No forced-colours support |
| States and components | 4 | Focus, disabled and empty states are present. Disclosure affordance was missing (fixed) |
| Content | 4 | Plain and consistent. A few repeats and an unlabelled line (fixed) |
| Accessibility | 3 | Good bones; no skip link, untitled pages and nested landmarks (fixed). Target sizes and the roller button need decisions |
| Semantics | 4 | Native elements throughout. Heading order and empty headings (fixed) |
| Craft | 4 | Few arbitrary values left |

## Fixed in this pass (small)

| ID | Principle | What was wrong | Fix |
|---|---|---|---|
| A-01 | WCAG 1.3.1 / landmarks | The Beta banner sat outside every landmark (axe `region`, every page) | It is now a named region, "Beta notice" |
| A-02 | WCAG 2.4.1 | No way past the header for keyboard users | Skip link, and `id="main"` on all 31 pages' `<main>` |
| A-03 | Landmarks | Rules callouts were `<aside>` elements nested inside `<main>`: 9 on the Creating a Hero page | They are notes (`role="note"`) |
| A-04 | WCAG 1.3.1 headings | Rules sections skipped heading levels; the builder lists jumped from h1 to h3 and h4 | Rules headings now follow nesting depth; builder groups are h2 and items h3 |
| A-05 | Headings | Empty heading above the "None yet" option in the equipment pickers | Not rendered when the group has no name |
| C-01 | WCAG 1.4.3 | The locked Willpower penalty numbers (-8 to -12) were 3.2:1 | Now 6.4:1 |
| A-06 | WCAG 2.4.2 | 14 pages had the default title "MTFBWY Tracker" | Each page has its own title |
| W-01 | Content | The career list said "A skill you already have becomes Expertise" twice, left the starter pack unlabelled ("Advanced survival pack") and repeated a feature as a note | Sentence once, "Starter pack: ...", duplicate notes dropped |
| S-01 | Affordance | "What counts" in Carrying looked like plain text, not something that opens | Caret that turns when open (still motion-safe) |
| G-01 | Layout | The Armour tile was mostly empty below its slots | It names the armour worn |
| T-01 | Hierarchy | "Fury usages" was 19px next to 16px rows | 16px |

## For discussion (big things)

1. **The dice button covers the sheet on a phone (High, S/A).** The floating roller button sits at the right edge and covers the modifier buttons in the skill and saving columns as you scroll, which is the thing you tap most. Options: dock it as a bar along the bottom, move it to the left edge, or add right padding on the sheet so nothing sits under it.
2. **Where Willpower and Hit Points sit on a phone (High, usability).** The sheet stacks in one long column, so Willpower is about 2,400px down and Hit Points about 3,000px, below 18 skills. They are what you touch most in a fight. Options: put the status tiles directly under the traits on small screens, or add a slim sticky strip with Hit Points and Willpower.
3. **Target sizes on the sheet (Medium, WCAG 2.5.8 passes at 24px, 44px aim).** Roll buttons are 56x32 (28 of them), slots and use boxes are 28px, the armour stepper is 32px, tabs are 40px. All pass AA. They are below the 44px aim on a touch screen, and slots are packed tightly. Raising them costs vertical space, so it ties in with item 2.
4. **Inventory order (Medium, hierarchy).** "From your career" lists 17 fixed rows before the player's own items, so their own inventory is a screen down. Option: collapse pack contents behind one row ("Spacer's pack, 8 items") and put the player's items first.
5. **Small text on the sheet (Medium, T).** Labels and notes are 11 to 14px (18 rules at 12px, 17 at 14px). That suits a dense tool, but it is below the 16px floor. Worth checking with real players on a phone before deciding.
6. **Long lists in the builder (Medium, Hick's law).** Species cards fold their details away; origins, careers and paths show every detail for every option, so the career step is 2,600px tall. Option: use the same "What you get" fold for all four.
7. **Forced colours and high contrast (Medium).** No `forced-colors` rules. Slots show used and unused mostly by fill, which a forced palette can flatten. Needs a pass with real high-contrast settings.
8. **Rules pages (Low).** The page title and the first section heading are the same words (h1 then h2). Could be one heading.
9. **Dark only (Low).** No light theme and no `prefers-contrast` response. Fine for the audience, but it is a decision to make on purpose.
10. **Wording (Low).** "VTT" on the group page is jargon, though it follows your sketch. Could read "Virtual tabletop".

## Quick wins already done

A-01, A-02, A-04, C-01, A-06 (the five with the most reach).

## To check by hand

- A screen reader pass on the sheet, the roller and the Conditions dialog.
- Real touch devices (sizes, the roller button, thumb reach).
- 200% text size and 400% zoom on the sheet (tested only at 390px width).
- Reduced motion with the 3D dice (the CSS honours it; the dice stage was not tested).
- The account, admin and GM pages that need a sign-in beyond the ones above.
- Loading, offline and error states of the sheet's save strip ("Synced").

## Not covered

Colour-blind simulation, the rules site search results, the admin screens, email templates, and any page that needs live data.
