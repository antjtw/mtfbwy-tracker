# v2 Phase 1: accounts and Heroes

Branch `claude/v2`. Additive only: everything new lives in the `v2` schema and the old passcode flow keeps working beside it.

## Done
| Item | Where |
|---|---|
| Migration: `v2.profiles`, `v2.legacy_claims` | `supabase/migrations/2026-12-07-v2-accounts.sql` (applied) |
| Field rules (username, email, password, safe redirects) | `lib/accounts/rules.ts` |
| Server routes: sign up, log in (username or email), log out, forgot, resend, new password, claim | `app/api/account/*`, `app/auth/callback` |
| Screens from Figma: Sign up, Log in, Forgotten password, Password reset, Confirm email, New password | `app/sign-up`, `app/log-in`, `app/forgot-password`, `app/new-password`, `app/confirm-email` |

## Design fixes made while building (flagged in the spec)
- Forgotten password button now reads "Send reset email" (the design said "Log in").
- New password button reads "Save new password" (the design said "Resend email").
- The reset-sent screen no longer shows a masked address next to "if an account exists". Reset works by username too, so naming an address would reveal which accounts exist.

## Needs setting (Vercel, Production and Preview)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` (publishable key), `DATABASE_URL` (Session pooler). Supabase: redirect URLs allow-listed, SMTP via Resend.

## Done since
- Claim page and My Heroes list (built, deliberately unlinked: see `heroes-migration.md`, deferred).
- Masthead account links, email templates in the game voice, 30-minute reset lifetime.
- Account page: update-email choice, data export, account deletion.

## Account Heroes (slice 4)
Heroes owned by an account live in `v2.heroes` (migration `2026-12-07b-v2-heroes.sql`), with ids starting `u-`. The builder and tracker are reused: routes pick the owner-scoped store (`lib/accounts/heroAccess.ts`) when an id starts `u-`, so another account's Hero reads as "not found". Pages: `/heroes` (list), `/heroes/new` (builder), `/c/u-...` (tracker, edit, level up). Rolls from these Heroes resolve but add no Despair, since there is no group yet. Not built: delete or archive, duplicate, sheet sharing.

## Shell and dashboard (slice 5)
Beta banner and masthead from the Figma designs (`components/shell`): logo, Rules, Heroes, Adventure groups, then your username with an avatar or "Login or sign up"; a menu button on phones. Signed-in people land on a dashboard (`app/page.tsx`) with Heroes and Adventure groups tiles; signed-out visitors and passcode players still see the old home. Rules and Adventure groups are "coming soon" pages. Every page is now rendered per visitor (the header shows who is signed in).

## Create your Hero (slice 6)
`/heroes/new` is now an overview from the Figma "Create a character" screen, renamed Create your Hero: name field, then a task list (Species, Origin, Path, Career, Traits and bonuses, Abilities when there is a pick to make). Each task opens a builder step at `/heroes/new/build?step=...` and returns to the overview when finished; Continue goes to the review step once every task is done. The draft lives in the tab's session storage. "Progress your path (Optional)" shows as "After creation", because levelling needs a saved Hero. Not yet designed: the task pages themselves (the species screen design exists at Figma `2016:8305`).

## Admin, roles and content packs (slice 7)
See `roles-and-packs.md`. Needs: migration `2026-12-07c-v2-admin.sql`, `ADMIN_EMAILS` in Vercel, and the two email templates changed to the token-hash link form.

## Home page (slice 8)
`/` is now a placeholder home page for everyone (hero, three feature blocks with image placeholders, and Heroes and Adventure groups tiles when signed in). The old players list (passcode) lives at `/players`, linked from the footer. The masthead links always show; log in, account and menu entries appear only when accounts are configured for that deployment.

## Species, origin and career steps (slice 9)
Species use the Figma "Select a species" card (`components/builder/PickLists.tsx`): portrait, name, a line of text, gold trait tags and "+ N features". The chosen card opens to show its features and anything it asks you to decide (kind, skills). Origins and careers are a plain list: name, description, tags, features in full, then a "Select this origin/career" button, with a line between each. Species group by source book. Origins group as Core rules (the first seven, per the data notes) and Source books; careers are ungrouped because neither has a book recorded yet (`lib/hero/data/pickInfo.ts`). Species portraits go in `SPECIES_IMAGE` in the same file. Path and the other steps still use the old cards.

## One decision per page (slice 10)
Species, origin and career are each a short run of pages (`lib/hero/parts.ts`): the choice itself, then its kind (if it has one, e.g. a Human's ancestral origin), then each further decision it asks for (a skill, a trait, a bundle, a language) on a page of its own. Skill, trait and bundle options are radios with the rulebook's own description under each (`lib/hero/data/skillInfo.ts`); picking several skills uses checkboxes. Continue won't move on until that page is answered (language and instrument answers are optional). The overview's "Finish choosing your ..." link opens the first page that still needs an answer. Path is still a single page (archetype and two skills together).

## Languages (slice 11)
A species choice that is a single language ("One language", "First language", "Second language", "understand only") opens a language page (`components/builder/LanguagePicker.tsx`): the languages the Hero already has, then the Vox Astrum (`lib/hero/data/languages.ts`, from the Notion page "The Vox Astrum", 18 entries) as rows with a summary, a "Read more" and a "Select this language" button on the right, grouped by source book, with "Other" at the bottom for a language of your own. Languages already held or already chosen on another page are left out. Starting languages are only recorded where the rulebook or Vox Astrum says so (Bith, Cerean, Human, Rodian, Twi'lek, Wookiee, Pooba, Tynnan, Vintian); other species show none. A droid's "five extra languages" is still one free-text box. The chosen language is stored with the other choices; it does not yet feed the sheet's free-text Languages field.

## Select links, not radios (slice 12)
A single choice is made with a text link ("Select this species / origin / career / language / skill / trait") that chooses and moves on, so those pages have no Continue button. Continue stays for multiple picks (two skills), typed answers (an instrument, a droid's five languages), and the other steps. Radios are not used for configuration. Species cards keep the Figma look with the features opening from "+ N features"; the chosen one is marked and offers "Keep this ...". Languages drop "Read more". "Other" opens a name box and an "Add this language" button.

## Several languages, languages by pack, Path in pages (slice 13)
- **Several languages on one page** (`components/builder/LanguageChecklist.tsx`): a Pantoran's first and second language, and a droid's "five extra languages", are one page each with a tick box on the left of every row, a "Chosen 2 of 5" count, the rest waiting at the limit, "Add your own" rows at the end, and Continue. Pantoran answers fill the two answers in turn; the droid's five are stored as a list. Fewer than the most is fine.
- **Languages follow content packs:** only languages from books the account has are listed (the core rules always); "Add your own" is always there. Languages already held, or chosen on another page, are left out.
- **Path in pages** (`lib/hero/parts.ts`): the path (Select this path), then the archetype (Select this archetype, showing its first feature), then the two skills (tick boxes, Continue).

## Still to build (revised)
- Claim screen (old passcode, then pick your player) and a My Heroes page showing claimed Heroes.
- Log in or sign up link and signed-in state in the header.
- Email templates in the game's voice (verification, reset), with the 30-minute reset lifetime set in Supabase.
- Not designed, so decided here: loading and failure states are inline notices; after log in people go to the page they asked for, or the home page.
- Account deletion and data export.
