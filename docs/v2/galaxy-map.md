# Galaxy map (VTT)

Built from `Hyperspace route planner VTT spec.md`. The engine is `lib/nav` (tests in `lib/nav/nav.test.ts`); the map is drawn from `lib/nav/galaxy.json`.

- **Tab:** third tab of the play screen (`components/vtt/galaxy/GalaxyView.tsx`). Panel on the left, bottom sheet on a phone.
- **Tables:** `supabase/migrations/2026-12-29-v2-nav.sql` (`nav_state`, `ships`, `journeys`). Not applied to the live database yet.
- **API:** `/api/adventures/[aid]/nav` (state), `/plan`, `/ships`, `/journeys`, `/journeys/[jid]` (cancel, astro, depart, roll, arrive). The server recalculates the route when a course is set, and rolls the dice.
- **No ship:** public service (`lib/nav/services.ts`). How often a service leaves comes from the map (trade-route hubs often, backwaters monthly, Wild Space never); the Games Master can set any system. Expected wait is added to the trip, and a system with no service says so.
- **Template ships:** `lib/nav/templates.ts`. Generous Terms is class 2 (twice as long). The Quick Thing and the Nexu numbers are guesses to check.
- **Colours:** the Figma map's Holographic mode, in `.gx` in `app/globals.css`. New, not yet in the shared tokens.
- **Not built yet:** reordering stops, "go via" a lane, closing a lane mid-trip warnings, crew-charted lanes, journey log, fuel.
