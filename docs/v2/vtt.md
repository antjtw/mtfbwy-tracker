# Virtual tabletop and Games Master dashboard (spec, draft 1)

Status: draft for Ant's review. Nothing here is built. It extends `gm-dashboard.md`. Built in phases on the `vtt` branch, merged to `main` a phase at a time.

## The shape of it

An adventure has three screens, each its own browser tab or window:

| Screen | Who | What it is |
|---|---|---|
| Adventure page | everyone | Heroes, players, the Games Master, the Despair pill, a **Launch game** card in the right column (beneath the Games Master). Games Masters also get **Games Master dashboard** beneath it. |
| VTT (player view) | everyone | Opens in a new tab. Masthead, then a scene filling the screen, Heroes as round tokens, and a floating roll feed on the right. |
| Games Master dashboard | the adventure's Games Master | Second window beside the VTT. Runs the game: scenes, adversaries, vitals, Despair, items. |

Players keep their character sheet in another tab. No tabs inside the VTT for sheets.

## VTT player view

- **Layout:** masthead (shared), then the scene takes the remaining space.
- **Scene:** a map image the Games Master has set up. Players pan and zoom freely (wheel/pinch/drag), with a Fit button. No scene yet: a placeholder, "Scene not loaded yet".
- **Scene changes:** when the Games Master launches a scene, every player's view switches live without a page reload.
- **Tokens:** circular. A Hero token is the portrait on a ring. Players move their own Hero's token; the Games Master moves any. Token structure comes from the Figma token file Ant will send.
- **Roll feed:** a floating panel (not flush to the edge: padding all round, rounded corners, raised look), right-aligned, about a quarter column wide (about 240px), full height, collapsible. It is a running thread: rolls, spends, attacks, misses, Balance and Despair results, HP marked off, conditions applied, Despair changes.
  - A roll made from the character sheet appears in the feed. A Games Master marking damage appears in the feed.
  - Live region for screen readers (polite), so rolls are announced.
- **Grid:** shown only if the scene turns it on.

## Games Master dashboard

A left-hand menu switches between views.

1. **Scenes.** List of scenes; open one to edit it (see below). **Launch** pushes it to players. A fake VTT preview while editing.
2. **Adversaries.** Searchable, filterable list (by name, type, tier/level, tag) because there will be many. Opens an adversary builder. Each adversary has a token.
3. **Environments.** Same idea for environment cards.
4. **Vitals.** One row per active Hero: HP, WP, armour slots remaining, conditions. Nearest-to-death sorts first, so the Games Master can see danger at a glance.
5. **Despair.** The adventure's pool with +/- and a free-set field (the Games Master can always correct it).
6. **Items.** Create items and assign them to Heroes.
7. **In this scene.** Inside a scene: the adversaries and environments placed in it, each as a mini sheet (damage, conditions), without hunting through the whole list.
8. **Log.** The full roll feed with filters (who, type, scene), plus a session history.

### Scene editor

- Upload a map (image). Pan, zoom, fit.
- **Grid overlay:** on/off, cell size, offset, colour, opacity. Many maps have their own markers, so the overlay is optional and adjustable.
- Place tokens: adversary and environment tokens dragged from the lists.
- **Hero start point:** where Heroes appear when the scene is launched (a marker, or a zone).
- **Fog of war (later):** the Games Master draws walls and rooms so revealed areas don't leak across rooms. Reveal by region.
- **Encounter budget:** Battle Points for the scene, based on the Heroes' levels and the adversaries placed. It warns when over or under budget and never blocks.
- Name, notes, and an order for the scene list.

### Conditions and adversary control

Right-click a token (Hero or adversary) to apply a condition. The exact rules for how conditions apply are not decided: Ant wants the table's autonomy kept, so the first version records conditions and shows them, and does not automate their effects. Design this later with Ant's examples.

## Tokens

Source: the Figma file MTFBWY Tokens, page "Character tokens v2". Ant runs the game in FigJam today by picking a variant on a token, and the VTT mirrors that.

- **Sizes and grid:** the scene grid is 64px, and artwork is made to match it. A token has its own size, set by the Games Master: Tiny 24px, Small 32px, Medium 48px (the default, and what Heroes use), Large 96px, Huge 160px. Size does not follow the grid, so a medium token sits inside a square. New scenes default to a 64px grid.
- **Anatomy (drawn at 48px, and scaled from there to the token's size):** circular portrait inside a 1.5px ring in the character's own colour (`campaign-2/<name>/primary`). Any overlays from its conditions sit on the portrait, then the direction arrow. The portrait, ring, overlays and arrow all turn with the token's facing. The condition chips, number and name stay upright so they stay readable.
- **Conditions (several at a time):** Hologram, Dying, Destroyed, Frightened, Hidden, Ignited, Immobilised, Influenced, Ionised, Prone, Stunned, Unconscious, Weakened. They show as text curved over the top of the token, as in the Figma rings but drawn natively so it works at every size: the condition's name for one, a count ("3 conditions") for two or more. The arc stays upright when the token turns, and hovering or focusing the token shows the full list on its name plate. Dying (red), Destroyed (grey; wins over Dying), Hologram (blue) and Ignited (flames) also tint the portrait, and can stack. Recorded and shown only; no automated effects. The Games Master ticks them in a right-click menu (Enter on a focused token, for keyboard users) and every change appears in the roll feed. The curved-label rings from the Figma file, and the round icons tried after them, are not used (the files are still in `public/tokens/` and can be removed).
- **Direction arrow and turning:** the arrow is a notch on the rim in the ring colour, used for flanking. It is hidden while Prone, Dying or Destroyed. To turn a token, hover or focus it and drag the knob that appears beyond the arrow end (Shift snaps to 15 degrees, double-click faces it up). Keyboard: `[` and `]` turn 45 degrees; the menu has Turn left and Turn right. The token's owner or the Games Master can turn it.
- **Numbers:** off by default, toggled per token. Adding several markers at once (up to 100) can number each from the next free number for that name, so 70 Shield Troopers stay distinguishable. Turning a number on later takes the next free number.
- **Colours:** `lib/vtt/tokenColours.ts` holds Hero ring colours read from the page. Heroes without a design use gold. Marker tokens use the colour the Games Master picks.
- **Assets:** `public/tokens/` (12 condition rings, 4 overlays, the arrow). The arrow is drawn as a mask so it takes each ring colour.
- **For phase 6:** the page also has tokens for adversaries and companions (Stormtrooper and variants, droids, TAC squad, Swan Combine, Scythe Scavvers and others). Their portraits are not imported yet.

## Adversaries and environments (phase 6)

- **Where:** Games Master dashboard, views Adversaries, Environments and In this scene. Each belongs to one adventure for now (sharing between adventures is later).
- **Builder:** pick a type (12 types, each with its Battle Point cost) and a tier. Difficulty (12 + tier proficiency), the three thresholds (Major = 3 + tier proficiency + the type's adjustment, then doubled), HP slots and the Trigger move pool fill in from the rules and can all be overwritten. Changing type or tier only moves a number that still matches the old suggestion, so edits are never lost. Weapons are taken from the existing item cards (`content/items/items.json`, the same 74 Heroes use): choose one and its damage, type, distance and properties come with it, and its attack bonus is the tier proficiency, or +0 if the adversary is not proficient (tick or untick "Proficient with it"). Attack bonuses follow the tier when it changes. "Change" opens the numbers for a feature-adjusted weapon, and "Build a new weapon instead" is the secondary route for one that has no card. Proficient tools are taken from the 13 tool cards the same way, with a line for what each changes as a final number (for example "Difficulty 20 to undo its slicing"); "Add a tool that has no card" is the secondary route. Then motivations, and features labelled Passive, Manoeuvre, Move, Ritual, Trigger move or Despair Feature. No trait scores, no armour slots, no Willpower, no Minor threshold. Every printed number is final.
- **Environments:** a description and one or two features. No numbers.
- **Lists:** searchable by name, description or feature, filtered by type and tier. A plain list: the name opens the stat block, with a line of facts under it. Edit, make a copy and Remove are text links on the stat block page; Remove goes to its own confirmation step (it also removes the tokens). One button on the list, "Add an adversary", at the end. The screens follow `docs/v2/ui-principles.md`.
- **In this scene:** shows the live scene (or the first). Place any list entry as one or more tokens, numbered if wanted; they appear on the map as red (adversary) or blue (environment) tokens, and move and take conditions like any marker. Each placed adversary has HP slots to tick, and its sheet one click away. Any hit marks 1 slot; Major 2, Severe 3, Massive 4; at 0 HP left it shows Defeated.
- **Battle Points:** 3 per Hero plus 2, adjusted (quicker -1, two or more Nemeses -2, extra damage -2, lower tier +1, no Enforcer/Squad/Commander/Nemesis +1, longer +2). A Minion group costs 1 up to the size of the party. The panel says over, on or under budget. It advises and never blocks.
- **Defaults still marked "proposed" in the rules log:** HP by type, Adept cost, Trigger pool by type, Major formula. They are starting values, not canon.
- **Not yet:** adversary portraits and the Figma adversary/companion tokens, sharing between adventures, auto-applying damage from a roll to an adversary, Despair Features spending Despair, rituals as ticking Countdowns.

## What else is likely missing (to decide)

Things D&D Beyond and Roll20 users usually reach for. None are decided.

- **Initiative / turn order.** An ordered tracker in the feed or dashboard, with whose turn it is.
- **Measuring tool and range rulers.** Distance in squares and in the game's range bands.
- **Pings and pointers.** "Look here" for players and the Games Master.
- **Private rolls and whispers.** Games Master rolls hidden from players; a private note to one player.
- **Handouts.** Images or text the Games Master reveals to chosen players.
- **Permissions in one table.** Who can move which token, edit which sheet, roll for whom.
- **Undo and an audit trail.** The Games Master can undo a mis-click, and every change is in the log.
- **Reconnect.** A player who drops back in sees the current scene and the recent feed.
- **Scene save/restore.** Token positions at the end of a session are kept.
- **Audio and music.** Probably out of scope; people use other tools.
- **Phones and tablets.** Players on phones need a usable cut-down view; pan and zoom by touch.
- **Keyboard and screen-reader use.** Move a token with the keyboard; the feed is announced.
- **Limits and moderation.** Image size and type limits, who can upload, how storage is paid for.
- **Imports.** Possibly bring maps in at scale, and share adversaries between adventures.
- **Rules sync.** Roll results use the same engine as the sheet, so the feed never disagrees with it.

## Technical notes

- **Real time:** Supabase Realtime channels, one per adventure, for token moves, scene changes and the feed. Postgres is the record; the channel is for speed.
- **Roll feed storage:** extend `roll_events` (already logs Despair additions) with adventure, scene, actor, kind and a result payload.
- **Maps and tokens:** Supabase Storage. Resize on upload. The environment's network allowlist will need the storage host for local testing.
- **Canvas:** a 2D canvas library (PixiJS or Konva) for pan, zoom, tokens, grid and later fog. React owns the panels, the canvas owns the scene.
- **Authority:** the server decides who may do what. A client message to move a token or edit a sheet is checked against the adventure's Games Master and the token's owner.
- **Data sketch:** `scenes` (adventure, name, map, grid settings, order, hero start), `scene_tokens` (scene, kind, ref, x, y, size), `adversaries`, `environments`, `items`, `hero_items`, `conditions_applied`, `roll_events` (extended).

## Phases

1. **Foundations.** Launch game card and dashboard link on the adventure page. VTT shell (masthead, placeholder scene, collapsible roll feed). Dashboard shell with the left menu.
2. **Despair and vitals.** Despair view with free-set controls, auto starting value, history; vitals view.
3. **Feed.** Sheet rolls and HP changes write to the feed, live to everyone.
4. **Scenes.** Upload, pan/zoom, grid overlay, launch and live switch.
5. **Tokens.** Hero tokens, movement, start points, adversary tokens.
6. **Adversaries and environments.** Builder, searchable lists, in-scene mini sheets, Battle Points budget with warnings.
7. **Items.** Create and assign.
8. **Later.** Fog of war, conditions on tokens, initiative, measuring, handouts, whispers.

## Open questions for Ant

- Token Figma file: when it arrives, token structure and sizes get added here.
- Phase order: is Despair and vitals first, as suggested, or the scene first?
- Does the Games Master dashboard need to work on a tablet?
- Are conditions recorded only (first version), or do any have mechanical effects the sheet should apply?
