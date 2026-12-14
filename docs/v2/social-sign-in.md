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

## Not done yet

- Apple.
- Admin screens don't show which methods an account has, and the admin password-reset tool does nothing for an account with no password.
- The Google and Discord marks are the standard glyphs; check them against each service's current button guidelines before launch.
