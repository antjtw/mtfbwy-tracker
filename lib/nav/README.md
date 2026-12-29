# Hyperspace navigation

Copy this folder to `lib/nav` in `mtfbwy-tracker`. It needs `lib/dyad.ts`, which is already there.

- `galaxy.json`: 1,001 systems and 75 lanes, in the galaxy map's own pixels (3335 x 3190, 145 pixels a square). Generated from the Figma map on 28 December 2026.
- `types.ts`, `settings.ts`: shapes and every number that can be tuned.
- `engine.ts`: `Navigator` finds routes. Build one and keep it: setting up takes about a second, a route about 15 ms.
- `events.ts`, `tables.ts`: the d20 table, the Astrogation effect and the sub-tables. The caller supplies the dice. Also what a mishap does to the trip (`mishapOutcome`), where the ship is when something interrupts it (`interruptedAt`) and a key for routes the crew already knows (`routeKey`).
- `nav.test.ts`: run with `npm test`.

Pure TypeScript with no dependencies. Nothing here touches the database or the screen.

## The map in Figma

- Holographic map (the look to build): https://www.figma.com/design/o9FPZkdfuzcXezP353r2p0/?node-id=2022-4952
- Standard map: https://www.figma.com/design/o9FPZkdfuzcXezP353r2p0/?node-id=164-3329
- Source component, at the same pixel size as `galaxy.json`: https://www.figma.com/design/o9FPZkdfuzcXezP353r2p0/?node-id=164-3328

Both maps are the same component. Colours come from "Collection 1", modes "Holographic" and "Mode 1".
