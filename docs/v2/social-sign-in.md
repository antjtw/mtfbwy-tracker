# Sign in with Google and Discord

Sign-in with another service is built but stays hidden until a provider is switched on. Apple is deliberately left for later.

## Switching a provider on

1. **Google**: in Google Cloud, create an OAuth client (Web application). Add the Supabase callback URL as an authorised redirect URI (shown in Supabase under Authentication, Providers, Google).
2. **Discord**: in the Discord Developer Portal, create an application, and add the same Supabase callback URL under OAuth2, Redirects.
3. **Supabase**: Authentication, Providers: turn each on and paste its client ID and secret.
4. **Supabase**: Authentication, URL configuration: the site URL, and `https://www.mtfbwyrpg.com/auth/callback` plus the preview URLs, in the redirect allow-list.
5. **Supabase**: Authentication, Sign In / Providers: turn on **Allow manual linking**. This is what lets the Account page connect or disconnect a service.
6. **Vercel**: set `OAUTH_PROVIDERS` to `google,discord` (any subset). A provider not listed shows no button.

## How it behaves

- **First sign-in with a service** goes to `/welcome`: pick a username. The same rules as signing up by email. Until that is done the person has no profile. (Account invite codes were removed when the beta opened; adventure-group invite links are separate and stay.)
- **Same verified email as an existing account**: Supabase joins them, so they land in their existing account. An unverified email (Discord can send one) is never joined.
- **Account page, Sign-in methods**: connect another service, or disconnect one. The last method can't be disconnected.
- **Delete account**: someone with no password confirms by typing their username.
- Scopes: Discord asks for `identify email` only. Guilds or a bot need a separate, later "Connect a Discord server" step.
- The Discord user ID is held by Supabase on the identity (`identity_data.provider_id`); a later Discord feature can read it from there.

## Username step and the guard

- `/welcome` ("Hello there") asks only for a username and the optional "Stay up to date" consent.
- Anyone signed in with no profile is sent back to `/welcome` from any page (the layout checks, using the page address that `middleware.ts` passes on). Sign-in pages, `/auth`, `/legal` and `/welcome` itself are exempt. A profile that can't be read because of database trouble is not treated as "no username".
- Copy follows the auth handoff: "You must choose a username", "This username is already in use", "You must enter a valid email address", and so on.

## Usernames

- 3 to 20 characters: letters, numbers, dots, hyphens and underscores; no dot or hyphen at either end. Unique ignoring case, shown as typed.
- Anyone can change theirs from the Account page (a few changes an hour). The new name is the one to log in with.
- `lib/accounts/usernameFilter.ts` blocks names that pass for staff or the game and offensive names in English, Spanish, Portuguese, French, German, Italian, Dutch, Russian, Polish, Turkish, Arabic and Hindi (Latin spellings). The name is flattened first (accents, look-alike letters, digits and symbols read as letters, separators and repeats dropped). Long, unmistakable words block anywhere in a name; short ones only as a whole part, so names like Scunthorpe, Therapist and Monique pass. The message is the same either way ("This username isn't available"). It is a plain list, not a complete one: an admin can rename or suspend what slips through. A fuller multilingual library (such as allprofanity) would widen coverage, but needs a dependency adding.

## Email problems

- **A service gives no email** (Discord can): sign-in stops with "We need an email address", pointing to email sign-up. After that, Connect Discord on the Account page works.
- **Activation links**: an expired or already-used link goes to Confirm email with an email box to get a new one, plus "log in" if the account is already active. Resend counts down 60 seconds (Supabase refuses a second email to the same address sooner). The footer contact address, when set, shows as "Contact us".
- **Link lifetime is a Supabase setting** (Authentication, Email, one expiry for sign-up and reset links). Proposed: 24 hours.
- If the activation email fails to send at sign-up, the account can exist without a profile. They then reach "Hello there" after verifying and choose a username there.

## Not done yet

- Apple.
- Admin screens don't show which methods an account has, and the admin password-reset tool does nothing for an account with no password.
- The Google and Discord marks are the standard glyphs; check them against each service's current button guidelines before launch.
