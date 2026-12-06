# MTFBWY Tracker

Slot tracker (hit points, willpower, armour) for the MTFBWY RPG. Next.js + Supabase, hosted on Vercel.

## Flow
Select player → enter shared code → select character → tap slots. Changes save instantly and other
devices (including the GM's admin view) pick them up within about two seconds.

- **Player codes:** `PLAYER_CODES` (comma-separated, so you can hand out several and retire them individually).
- **GM code:** `GM_CODE` unlocks `/admin`, where the GM sets each character's slot maximums (0 to 12) and sees live usage grouped by campaign.
- **Despair:** one shared pool (0 to 12) per campaign or adventure. The GM sets it on `/admin` under the
  adventure tabs; every character in that adventure sees it, read-only, above their willpower. A character in
  several adventures sees the first current campaign's pool (`despairPool` in `lib/types.ts`).
- Slots are stored as a count (`hp_used`, `hp_max` and so on). Tapping a slot ticks up to it, tapping the last ticked slot un-ticks it.

## Run locally
```bash
cp .env.example .env.local   # edit the codes
npm install
npm run dev                  # http://localhost:3000
```
With no Supabase variables set it uses a local JSON file (`.data/`, git-ignored) seeded from `lib/seed.ts`.

## Supabase setup
1. Create a free project at supabase.com.
2. SQL Editor: paste and run `supabase/schema.sql`.
3. Project Settings → API: copy the **Project URL** and the **service_role** key into `.env.local` as
   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The key is server-only: never prefix it with `NEXT_PUBLIC_`.
4. SQL Editor again: paste and run `supabase/seed.sql` (players, characters, slot maximums). Re-running it
   updates details but never resets slot usage or maximums. Edit `lib/seed.ts` and run
   `npm run seed:sql` to regenerate it. (`npm run seed` does the same from a terminal using `.env.local`.)
5. `supabase/migrations/`: one-off updates for an existing database. Run each once, in date order, in the SQL Editor.

Slot maximums are only set when a character is first added; after that the GM view owns them, so re-running
`seed.sql` never undoes changes made there.

## Deploy on Vercel
Import the repo, then add `PLAYER_CODES`, `GM_CODE`, `SESSION_SECRET` (`openssl rand -hex 32`),
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as environment variables.

## Keeping Supabase awake
Free Supabase projects pause after 7 days without activity. `vercel.json` schedules a daily Vercel Cron
call to `/api/keepalive` (09:00 UTC), which reads from the database to count as activity. Optionally set
`CRON_SECRET` in Vercel (any random string) so only Vercel's scheduler can call it. Cron jobs only run on
the production deployment; check Vercel → Settings → Cron Jobs.

## Fonts
Stand-ins (Oswald, Barlow) load from Google Fonts. To use the licensed fonts, add `@font-face` rules for
ITC Serif Gothic, FF DIN Pan-European and Droidobesh Depot with files in `public/fonts`; the CSS variables
in `app/globals.css` already list them first.

## Database changes

New SQL goes in `supabase/migrations/` as a dated file. Write it so it is safe to run twice (`create table if not exists`, `create or replace function`).

Once `DATABASE_URL` is set in Vercel (Supabase > Project Settings > Database > Connection string > URI, session pooler), the GM can press **Update the database** on `/admin/setup` after a deploy. It runs each new file once and remembers which it has run. Files dated before 2026-11-15 were run by hand and are noted as done without being run. Without `DATABASE_URL`, paste the new file into the Supabase SQL editor instead.

## Dice models

The roller's dice live in `public/dice`. All the dice are built from the supplied STL files by `node scripts/build-dice.mjs <folder of .stl files>`. The Dyad d12 is split into a glass body and a numeral mesh (with a baked distance to each facet edge) for the frosted crystal material; the other dice keep their numerals in the body and mark them for flat colouring. g4, g8 and g10 are the d4, d8 and d10 in a form that rolls fairly, with each number on three faces. The script centres and scales each die, finds the flat faces, marks the engraved numerals so they can be coloured, and writes a collider. Which number is on which face is in `scripts/dice-values.json`, read from the models and checked against the rule that opposite faces add up to the same total. The supplied g10 has no numerals engraved on four of its faces; their values come from the faces opposite.

## Backups

The Supabase Free plan has no backups of its own. **Download a backup** on `/admin/setup` (GM only) saves every table (players, characters, Heroes, Despair, roll history and deleted characters; not the cards) as one JSON file. Take one before changing the database, and keep it private. To restore, run `npm run backup:restore -- path/to/file.json` to see what would be written, then add `--apply`. It writes rows back by key and never deletes rows added since the backup.
