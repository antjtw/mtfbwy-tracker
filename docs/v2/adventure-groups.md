# Adventure groups (first pass)

A group is a table of players around one adventure.

- **Create:** a title, a canon year with BBY or ABY, and an optional description (`/adventure-groups/new`). The creator becomes the Games Master.
- **Invite:** the Games Master shares an invite link (`/join/<code>`) from the group page. "Make a new link" replaces the code, so the old link stops working.
- **Join:** the link shows the group. Logged in: pick one of your Heroes (or none yet) and join. Not logged in: Sign up or Log in, with `next` carried through sign-up, the email link and log-in, so you land back on the invite.
- **Edit:** the Games Master can change the title, year, era and description from the group page (`/adventure-groups/<id>/edit`). The invite link does not change.
- **Group page:** players and the Hero each has brought; players can change or clear their Hero or leave; the Games Master can remove players.

## Data

`supabase/migrations/2026-12-08-v2-groups.sql` adds `v2.adventure_groups` and `v2.group_members` (role `gm`, `player` or `spectator`; `hero_id` points at `v2.heroes`). Press "Update the database" once after deploying. Until then the pages say groups are not switched on yet.

Code: `lib/groups/` (`rules.ts` input checks and year format, `invite.ts` code generator, `store.ts` queries with tests), `app/api/groups/`, `components/groups/`.

## Not yet

- Adding a player by username (only the invite link so far).
- Spectators and what each role can see; shared rolls and Despair per group; archiving a group.
- Heroes visible to the group beyond name and build line.
