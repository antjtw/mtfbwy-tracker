# Adventure groups (first pass)

A group is a table of players around one adventure.

- **Create:** a title, a canon year with BBY or ABY, and an optional description and an optional virtual tabletop link (`/adventure-groups/new`). The creator becomes the Games Master.
- **Invite:** the Games Master shares an invite link (`/join/<code>`) from the group page. "Make a new link" replaces the code, so the old link stops working.
- **Join:** the link shows the group. Logged in: pick one of your Heroes (or none yet) and join. Not logged in: Sign up or Log in, with `next` carried through sign-up, the email link and log-in, so you land back on the invite.
- **Edit:** the Games Master can change the title, year, era, description and tabletop link from the group page (`/adventure-groups/<id>/edit`). The invite link does not change.
- **Group page:** title and year across the top with the description beneath. Below it, a two-thirds Group list (player, their Hero, and a chevron that opens your own Hero's sheet) beside a one-third "Launch game" card that opens the tabletop link in a new tab. On a phone everything stacks, with the card under the list. Players can change or clear their Hero or leave; the Games Master can remove players. If there is no link, the Games Master sees a dashed "Add a game link" card and players see nothing. Links must start with `https://`.

## Data

`supabase/migrations/2026-12-08-v2-groups.sql` adds `v2.adventure_groups` and `v2.group_members` (role `gm`, `player` or `spectator`; `hero_id` points at `v2.heroes`). `supabase/migrations/2026-12-10-v2-groups-vtt.sql` adds `vtt_url`. Press "Update the database" once after deploying; until the second migration runs, everything works but the tabletop link will not save. Until the first one runs, the pages say groups are not switched on yet.

Code: `lib/groups/` (`rules.ts` input checks and year format, `invite.ts` code generator, `store.ts` queries with tests), `app/api/groups/`, `components/groups/`.

## Not yet

- Adding a player by username (only the invite link so far).
- Spectators and what each role can see; shared rolls and Despair per group; archiving a group.
- Heroes visible to the group beyond name and build line (the chevron only opens your own Hero for now).
