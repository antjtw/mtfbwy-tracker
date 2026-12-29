# Account emails

Supabase Auth sends every account email (SMTP is Resend, sender play@mtfbwyrpg.com). The templates live in the Supabase dashboard, so they are pasted in, not deployed with the site.

Source: `scripts/email-templates.mjs`. Run `node scripts/email-templates.mjs` to rebuild `emails/*.html` (paste these) and `emails/preview/*.html` (open in a browser with sample values). Subjects are in `emails/subjects.json`.

| Supabase template | File | Link form |
|---|---|---|
| Confirm signup | `confirm-signup.html` | `{{ .SiteURL }}/auth/callback?flow=verify&token_hash={{ .TokenHash }}` |
| Reset password | `reset-password.html` | `{{ .SiteURL }}/auth/callback?flow=reset&token_hash={{ .TokenHash }}` |
| Invite user | `invite.html` | `{{ .ConfirmationURL }}` |
| Change email address | `change-email.html` | `{{ .ConfirmationURL }}` |
| Reauthentication | `reauthentication.html` | 6-digit `{{ .Token }}` |

Magic link is not used by the app, so it has no template.

Set in Supabase: Authentication, Email Templates (paste subject and body for each), and the reset link lifetime to 30 minutes (the reset email says so).

Design: Luminous tokens from `app/globals.css` (Deep Space page with the text set directly on it (no card), centred logo, secondary gold-outline button with no fill, ITC Serif Gothic ExtraBold headings, FF DIN body), tables and inline styles so Outlook and Gmail render it. Webfonts only load in Apple Mail and a few others; elsewhere it falls back to Arial Black and Segoe UI or Helvetica.

Logo: Gmail and Outlook do not show SVG, so the email uses `public/email/logo.png` (the logo at 3x), served from `{{ .SiteURL }}/email/logo.png`. The SVG is `public/logo.svg`.

Overview of all five: `docs/v2/email-previews.png`.
