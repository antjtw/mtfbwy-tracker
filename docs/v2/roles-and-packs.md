# Roles, the admin area and content packs

Decided with Ant, 7 December 2026. This adds to spec sections 4 (roles) and 7.1.

## Roles
| Role | What it is |
|---|---|
| Player | The default for everyone with an account. Creates Heroes, joins adventure groups, rolls |
| Spectator | A per-group role, not an account type: a member of an adventure group who watches without a Hero (the spec's Observer, joined through an observer link). Built with groups in Phase 2 |
| GM | A per-group role: the person who runs an adventure group |
| Admin | An account flag. Manages people and content packs. Set from the server settings (`ADMIN_EMAILS`, which is also how the first admin exists) or by another admin |

Admin is a property of the account. Player, Spectator and GM depend on the group.

## Admin area (`/admin/users`)
Admins get an **Admin** link in the masthead.
- **People:** every account, newest first, searchable by part of a username or email. Shows Admin, Suspended and Not activated tags, when they joined and when they last signed in.
- **A person:** edit username and email; set status (Active or Suspended, which signs them out at once and stops log in); make or remove admin; send a password reset email on their behalf; choose content packs.
- **Guards:** you can't suspend yourself or remove your own admin access; people on the `ADMIN_EMAILS` list can't be demoted from the screen. Suspended accounts are treated as signed out on every request.

## Content packs
A pack is the base rules or an add-on source book. The catalogue is in code (`lib/hero/packs.ts`, one pack per source book, in the same order as the species list). Per-account choices are stored in `v2.account_packs`.
- The base rules (Core rules) are always on.
- Every other book is off by default and switched on per account by an admin.
- Today a pack controls which **species** an account can choose in the Hero builder, and the server refuses a Hero built from a species the account doesn't have. A Hero keeps its species if the pack is later switched off.
- Not packs yet (no per-book data): origins, careers, paths, items, adventures. They join in when their source book is tagged.
- Packs are flavour, not commerce: nothing is paid for or sold.

## Password reset emails from an admin
An admin-sent reset has to work in the person's browser, not the admin's. The emailed link therefore carries a token hash that the callback verifies directly (`/auth/callback?flow=reset&token_hash=...`). This needs the two Supabase email templates to use the new link form (see the Phase 1 notes). The older `?code=` links still work.

## Ideas parked
- Switch a pack on for everyone, or for a group of people at once.
- Default packs for new accounts.
- An audit log of admin actions.
- Per-pack content beyond species.
