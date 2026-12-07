# v2 Phase 0: foundations

Branch: `claude/v2`. Production stays on v1.0 (tag `v1.0`, the default branch) until v2 is ready. Vercel builds every other branch as a preview, so v2 gets its own preview URL without touching production.

## Status

| Item | State |
|---|---|
| Branch for v2 | Done. `claude/v2`, from the v1.0 commit |
| CI | Done. `.github/workflows/ci.yml` runs typecheck, tests and a build on every push and pull request |
| Design tokens from Figma | Done. `design/tokens.json` holds the Luminous variables the Beta screens use; `lib/tokens.test.ts` fails if `app/globals.css` drifts. The Balance (blue) colours and the 24px Tiny token still have no Figma variable |
| `robots.txt` and `noindex` | Done. Everything is disallowed until parts are cleared as public (`app/robots.ts`, `app/layout.tsx`) |
| Contact and takedown line | Done. `NEXT_PUBLIC_CONTACT_EMAIL` is set to play@mtfbwyrpg.com (Config type, Preview) and forwards through ImprovMX |
| Vercel project | Exists. Preview env vars for v2 are yours to set (below) |
| Supabase | Existing project, v2 kept additive in its own schema (step 1). Free plan has no Supabase backups. **Download a backup** on `/admin/setup` works on the v2 preview and a first backup is taken; take another before the first v2 migration (restore with `npm run backup:restore`). Preview environment variables were the missing piece: tick Preview on each |
| Domain and DNS at 123-reg | Done. mtfbwyrpg.com points at Vercel (production, v1.0) |
| Resend domain | Done and verified (EU region). ImprovMX forwards play@mtfbwyrpg.com. Resend key created and Supabase custom SMTP set up and tested with an invite (sender play@mtfbwyrpg.com) |
| IP and legal decision | **Needs you** |
| Sentry | Not started. Wait until there is something worth watching (phase 1) |

Settled: "Verso" in the spec means Vercel (the project already deploys there). The spec's Tailwind is not used: the app is hand-written CSS on the token layer, and that stays.

## Steps for you

### 1. Supabase: the existing project, with v2 kept additive
v2 uses the existing Supabase project, so v2 previews and production share one database. That is fine as long as v2 only ever adds:
- v2 tables live in their own Postgres schema (`v2`), never in `public` beside the v1 tables, and no migration alters or drops a v1 table, so v1 keeps working untouched. (Supabase's API exposes only `public` unless a schema is added to its exposed list; v2 reaches its schema through the server, which is how v1 already works.)
- Every migration is idempotent and additive, as the runner already requires.
- Enabling Supabase Auth changes nothing for v1, which signs people in with passcodes and does not use Supabase Auth.
- Claiming a v1 Hero copies it into the v2 tables and leaves the original in place, so there is always a way back.
- Before the first v2 migration, take a backup. The Supabase Free plan has none, so use the **Download a backup** button on `/admin/setup` (GM only): it saves every table as one JSON file. Restore with `npm run backup:restore -- <file>` (a dry run) and add `--apply` to write it; it replaces rows by key and never deletes rows added since.
- Auth email settings (SMTP, templates, link lifetime) are project-wide. v1 sends no auth email, so changing them is safe.

Nothing to create. The preview already has the project's variables if Vercel's Preview environment shares them with Production; if not, copy `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `PLAYER_CODES`, `GM_CODE` and `DATABASE_URL` into Vercel's Preview environment. Press **Update the database** on `/admin/setup` from a v2 preview only when a v2 migration exists, and only after the backup.

### 2. Domain: mtfbwyrpg.com on Vercel
1. Vercel, Project, Settings, Domains: add `mtfbwyrpg.com` and `www.mtfbwyrpg.com`. Vercel shows the exact DNS records it wants.
2. At 123-reg, DNS settings for mtfbwyrpg.com: add those records. Typically an `A` record for the apex and a `CNAME` for `www`; use the values Vercel shows, not remembered ones.
3. Set `www` to redirect to the apex (or the reverse) in Vercel.
4. The domain stays on the default branch (production, v1.0) until v2 is ready. Other branches keep their random Vercel preview links.

### 3. Email: Resend
1. Resend, Domains, add `mtfbwyrpg.com`, in the EU region (Ireland) since the players are in the UK and EU. The domain has no mailboxes, so nothing clashes at the root; Resend puts its SPF and return-path `MX` records on a `send` subdomain. Because nobody can receive mail at the domain, set Reply-To on outgoing email to a real inbox. Resend lists the records.
2. At 123-reg, add the SPF and DKIM records Resend lists (and the return-path record if it asks for one). **A `_dmarc` TXT record already exists on this domain** (policy `quarantine`, reports to 123-reg's own address), so do not add another: two DMARC records invalidate both. Leave it, or edit its `rua=` to an address you read.
3. Wait for Resend to show the domain as verified.
4. In the v2 Supabase project, Authentication, SMTP settings: enable custom SMTP with host `smtp.resend.com`, port `465`, username `resend`, password a Resend API key. Set the sender to an address on the verified domain.
5. Set the password-reset link lifetime to 30 minutes, to match the design (Authentication, settings; check the plan allows it).

### 4. The IP and legal decision (spec section 3)
The decision is yours, and a short consult with an IP solicitor is worth having first. The options:
- **A. Lexicon layer.** Every IP-bearing name lives in one table or file with a public and a private display name. The most flexible, and the most work.
- **B. Gated access.** Everything behind login and invite codes; no public rules pages; no indexing.
- **C. Hybrid.** Public pages use neutral names; signed-in invited users see the original names.

My recommendation: launch **B** (it is what `robots.txt` and `noindex` already do) and build the lexicon (A) as part of the rules site in phase 3, so a public rules site can go live later without a rewrite. Whatever you choose, the footer notice and the contact address apply, and the legal text should be updated to say what is true: the v1.2.0 rules say "distributed privately", which a public site contradicts.

### 5. Contact address
Set `NEXT_PUBLIC_CONTACT_EMAIL` in Vercel. It appears in the footer as the contact and takedown address.

## Before going public (parked on purpose)
- Add `robots.txt` disallow and `noindex` to the production branch (they are on `claude/v2` only). Production, v1.0, is live at mtfbwyrpg.com without them, so search engines may index it. Parked while v2 is still being built.
- The domain has no mailboxes. A contact and takedown address needs a real inbox: use a personal address, or set up forwarding at 123-reg later (that adds `MX` records at the root, which does not clash with Resend's records on its `send` subdomain).

## What phase 0 does not do
No accounts, schema changes or new screens. Phase 1 starts with Supabase Auth, profiles and claiming existing Heroes with the old passcode, in the existing Supabase project (step 1).
