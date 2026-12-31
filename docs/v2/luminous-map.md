# Luminous to code: one component per row

Figma file: Luminous Design System (`7boC3rf63FpKI7bLOBsvm4`), synced 21 December 2026. The Figma plan is Pro, so Code Connect cannot be used. This table does its job by hand: **before building from a design, find the component here and reuse its code twin. If a component has no row, or the row says "none", stop and ask rather than rebuild it.**

Status: **checked** means the code was read against the Figma component. **to check** means the likely twin is named but not yet compared (variants and props not confirmed). Most Luminous components are CSS classes in `app/globals.css`, not React components, so "code twin" is often a class plus the markup that uses it.

Tokens are separate: `design/tokens.json` is synced from the file's Colours, Responsive and Typography collections, and `lib/tokens.test.ts` fails if the CSS drifts.

## Components

| Figma component (node) | Variants | Code twin | Status |
|---|---|---|---|
| Button (`141:3144`: Default, Ghost; each Default and Hover) | 2 styles x 2 states | `.btn` (Default) and `.btn.ghost` (Ghost) in `globals.css`: Bold 19/28, pill, gold hover fill, pressed fill, disabled and loading (`.loading`) states; ghost has no outline and a 30% gold hover. Height is 44px, not the design's 40px, to keep a 44px pointer target. `.btn.quiet`, `.btn.danger`, `.btn.ghost-danger` have no Figma design | checked 21 Dec: weight, radius and hover fixed |
| Button group (`142:2957`) | none | `.actions` | to check |
| Card (`2016:503`) | none | `.card` (12 / 12 / 16 / 20 padding, 8px corners, no shadow) and `.species-card` (16px bottom padding) | done 30 Dec |
| Status tag (`220:30`) | 3 | `.tag`, `.tag.gold` | to check (only 2 styles in code) |
| Form control (`136:4222`), Form label (`136:2811`), Text input, Slot | 9 | `.field`, `.field input`, `.field.error`, `.field .err`; builders in `components/builder/fields.tsx` | to check |
| Checkbox, Toggle (`146:205`, `146:463`) | 2 each | `.switch` (toggle). No checkbox class found | to check |
| Helper text (`22:2775`) | none | `.note` | to check |
| Tabs: Tab bar (`250:1573`), Individual tab (`250:1008`) | 3 | Hero sheet, small screens: `HeroTabBar` (`variant="icons"`) in `components/sheet/HeroTabBar.tsx`, `.cs-tabbar-icons`, `.cs-tab`, `.cs-tab-glyph` (icons are `public/sheet-icons/tab-*.svg`, coloured by CSS mask). Large screens (Tab bar `Screen=Large` `2197:6266`, tab `2197:6241`): the same `HeroTabBar` with `variant="text"`, `.cs-tabbar-text`, `.cs-tab-text`, an icon and a label, scrolling sideways. `.tab-bar` and `.tab-item` remain for the slot tracker and the admin screens only. The icon bar is its own class because its selected state is a darker fill with a gold icon, not solid gold | checked 29 Dec: built from the design; keyboard and sizes tested |
| Vitals (`2103:238`) | 4 states | `components/sheet/VitalsStrip.tsx`, `.cs-vt*` (phone only; large screens keep the always-open `.cs-tile` tiles). Pressable tiles darker with an outline, read-only tiles (Evasion, Speed) lighter with none | checked 29 Dec: Evasion and Speed tiles are not drawn, built from the same padding and type |
| Section heading (`2204:3`) | 3 | `SectionHeading` in `components/sheet/parts.tsx` (`focusable` lets code move focus to it) | checked 31 Dec |
| Ability (`2204:32`) | 3 | `AbilityItem`, `.cs-abilities .ability`, `.ability-uses` in `ActionTabs.tsx` | checked 31 Dec: 16px above and below, uses row 8px above and 12px below |
| Loadout item (`2205:106`) | 3 | `.cs-lo-card`, `WornCard` in `LoadoutTab.tsx` | checked 31 Dec |
| Inventory item (`2205:131`) | 3 | `ItemRow`, `.inv-row`, `.inv-main` in `ActionTabs.tsx` | checked 31 Dec: 93px row |
| Item tag (`2203:1610`) | 3 | `.inv-tag`, `.item-tag`, `.cs-lo-tag` | checked 31 Dec: a darker fill inside the Change sheet |
| Tab panels: Foundations, Skills, Passives, Moves, Loadout, Inventory (`250:1893` to `250:1888`) | 6 | `CharacterSheet.tsx` (`cs-found`, `cs-skills-tab`, `cs-panel`), `PassivesPanel` and `MovesPanel` in `ActionTabs.tsx`, `LoadoutTab.tsx`, `Inventory` in `ActionTabs.tsx` | checked 29 Dec |
| Notification (`155:5`) | 5 (generic, error, success, warning, info) | `components/ui/Notification.tsx`, `.notification`. Used by the code page, account `Notice` and the Tracker condition notice (which keeps its slide) | done 30 Dec |
| Advantage or disadvantage (`2069:1962`) | 4 | `RollStatus` in `components/sheet/SkillList.tsx` | checked (hexagon, green A and red D) |
| Skill roll item (`2069:1906`) | optional advantage and contextual note | `.cs-skill`, `.cs-skill-main` in `SkillList.tsx`. Row 52 px, parts 12 px apart (tier, trait, modifier, name, status) | checked 21 Dec: spacing fixed |
| Skill roll - Training tier (`2069:1934`) | 5 | `components/sheet/SkillTier.tsx` (Untrained to Mastery) | checked (5 tiers match) |
| Skill roll - Modifier button (`2069:1109`) | 4 | `Rollable target` in `components/sheet/parts.tsx`: `.cs-roll-target` 48 x 44 target, `.cs-roll-face` 48 x 32 face. Static readout: `Plain`, `.cs-static-face` (lighter surface, no outline) | checked 21 Dec: was 44 x 28, now 48 x 32 |
| Modifier (`24:800`) | 2 | same as the modifier button above | checked 21 Dec |
| Saving roll item (`2071:2651`) | none | `.cs-save` in `CharacterSheet.tsx` (Saving rolls panel). 52 px, 8 px side padding, tier, trait and modifier spread across the width | checked 21 Dec: spacing fixed |
| Passive skill item (`2071:2605`) | none | none: Passive Perception, Insight and Force were dropped from the game, so the panel and `sheet.passives` are gone | removed 29 Dec |
| Bonus (`2071:2777`) | 2 (static, dice) | `.cs-bonus-rows` in `CharacterSheet.tsx`: static value via `Plain`, dice roll via `Rollable target` | checked 21 Dec: spacing fixed |
| Contextual note (`2076:24`) | none | `.cs-skill-context` (8 / 12 px padding, lighter surface, 8 px radius, bold lead-in) | checked 21 Dec: matches |
| Species icon (`36:1506`) | image set | `SPECIES_IMAGE` in `lib/hero/data/pickInfo.ts` | to check |
| Summary list item (`220:170`) | none | `.task-list`: lines `--outline-navy`, one above the first row and under each | done 30 Dec |
| Iconography (`13:135`), Typography (`136:4265`) | n/a | icons: `public/`; type: `--h-*` and `--font-*` tokens | n/a |

| Stepper | none | `components/ui/Stepper.tsx`, `.stepper-compact` (36px circles, 44px target). Armour slots and the Games Master slot controls | done 30 Dec |
| Slot | none | `.slots` grid in `SlotGrid.tsx`: six equal columns 12px apart, 32px boxes with a 44px press area; the sheet's `.cs-tile` slots are kept | done 30 Dec |

## Patterns

| Figma pattern (node) | Code twin | Status |
|---|---|---|
| Masthead (`136:2845`, Lg and Sm) | `components/shell/SiteHeader.tsx`, `MobileMenu.tsx`; `.masthead`, `.main-nav`, `.who` | checked Lg 21 Dec: 8px bar padding, 48px row, nav links 8 x 20 px, username max 120px (fixed). Sm menu not yet compared |
| Phase banner (`140:3138`) | `components/shell/PhaseBanner.tsx`; `.phase-banner` | to check |
| Avatar (`147:390`), Logged in? (`148:429`) | `SiteHeader.tsx`, `components/account/AvatarForm.tsx` | to check |
| Footer (`150:55`) | `.site-footer` in `app/layout.tsx` | checked 21 Dec: matches (48px padding, 16/24 subdued text, top rule) |
| Authentication (`157:2`) | `components/account/AuthPage.tsx`, `LogInForm.tsx`, `SignUpForm.tsx` | to check |
| Create a character (`222:559`) | `components/builder/HeroOverview.tsx`, `Builder.tsx`, `PickLists.tsx` | to check |
| Saving throw list, Skill roll list, Passive skill list (`22:1999`, `21:80`, `25:934`) | `SkillList.tsx`, `StatsTab.tsx` | to check |

## Blocks

| Figma block (node) | Code twin | Status |
|---|---|---|
| Character content (`250:1724`): Life, Skills, Loadout, Powers, Moves, Inventory | `components/sheet/CharacterSheet.tsx`, `ActionTabs.tsx`, `StatsTab.tsx`, `AbilitiesTab.tsx`, `Loadout.tsx` | to check |

## Findings from the sync

- `tokens.json` was behind the CSS. It listed 10 colours and 9 spacing values; Luminous has 23 colours, 4 type weights, 4 families and 59 responsive values. All are now recorded.
- Three Sm-mode widths were missing in the CSS and are now set to match Figma: container max 756px, Full width column 732px, Half column 732px.
- Figma variables with no CSS yet are listed under `unmappedResponsive` in `tokens.json`. Colours with no CSS: Deep Space, Text Disabled Subdued, Text Sucess, Outline Disabled Sudued, Outline Success. The spellings are Figma's own.
- **Still missing from Figma:** Balance (blue) and the Tiny (24px) token. `app/globals.css` keeps placeholders until they exist.
- The old token note said the variables came from file `79z7LFuoylsD4m8rHeV7HP`. They now come from Luminous directly.
| Form control (`136:4222`), Form label, Text input, Select, Text area | 6 types by 3 states | `.field`, `Field` in `components/account/parts.tsx` (new `optional` and `success` props), `.field select`, `.field textarea`. Fill `--surface-navy-darker`, 4px radius, error bar 4px with the outline kept navy | checked 30 Dec; height kept 44px (design 40px) |
| Checkbox, Toggle (`146:205`, `146:463`) | on and off | `.check` (36px, gold fill with a navy tick when on) and `.switch` (64 x 36px, "O" and "I" marks, 30px knob), `role="switch"` on every toggle | checked 30 Dec |
| Radio box (`2139:220`, `2139:347`) | picked and not | `RadioBoxes` in `components/account/parts.tsx`, `.radio-box` | built 30 Dec; first use is the roll result question |
| Contextual note (`2076:24`) | Advantage, Disadvantage, none | `ConditionBlocks` in `components/sheet/SkillList.tsx`, `.cs-notes`, `.cs-note`. A and D markers are `public/sheet-icons/note-*.svg` | checked 30 Dec |
| Dice illustrations (`2144:307`), Die (`2148:1171`) | Balance, Despair, d20, cream | `components/roller/rollerParts.tsx` (`DieFlat`, `D20Flat`, `CreamDie`), `--die-*` properties | built 30 Dec |
| Roll dialogue (set `2137:4753`, small `2161:1855`) | 15 panels | `components/roller/RollerDrawer.tsx`, `.roller`, `.rl-*`. Large: floats 360px wide with 20px of page around it; small: a drawer from the bottom | built 30 Dec; overlaid on the 13 panels that can be reached with the local test Heroes on 30 Dec (copy, spacing, radio boxes, result boxes, dice operators brought into line). Phone panels (393px) compared by eye on four panels: width, 24px padding, title and copy wrapping match. Damage with Fury and Defiant not overlaid on a matching Hero. Panel fill has no outline, so it can be hard to pick out from cards behind it |
| Icon button (`2136:4466`) | plain | `.rl-icon` (44 x 44px) | built 30 Dec |
