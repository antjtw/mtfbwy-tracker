// Builds the Supabase auth email templates (emails/*.html) and a preview of each with sample values (emails/preview/*.html).
// Run: node scripts/email-templates.mjs
// Colours and type come from the Luminous tokens in app/globals.css. Inline styles and tables because email clients ignore the rest.
import { mkdirSync, writeFileSync } from "node:fs";

const C = { page: "#161b20", card: "#20252a", deep: "#12171c", line: "#2a323d", navy: "#58697f", gold: "#e1dfb8", goldMid: "#a29e89", goldDark: "#584d2f", text: "#f0f0f0", sub: "#a8b5c2" };
const HEAD = `'ITC Serif Gothic', 'Arial Black', Impact, sans-serif`;
const BODY = `'FF DIN Pan-European Variable', 'Segoe UI', Helvetica, Arial, sans-serif`;
const SITE = "{{ .SiteURL }}";

const layout = ({ preheader, title, intro, button, link, notes = [], code, foot }) => `<!DOCTYPE html>
<html lang="en-GB" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${title}</title>
<style>
@font-face { font-family: 'ITC Serif Gothic'; font-weight: 700; src: url('${SITE}/fonts/ITCSerifGothic-Bold.ttf') format('truetype'); }
@font-face { font-family: 'FF DIN Pan-European Variable'; font-weight: 100 900; src: url('${SITE}/fonts/FFDINVariable.ttf') format('truetype'); }
body { margin: 0; padding: 0; background: ${C.page}; }
a { color: ${C.gold}; }
@media (max-width: 620px) { .wrap { width: 100% !important; } .pad { padding: 28px 22px !important; } .h1 { font-size: 26px !important; line-height: 32px !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page};">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">
    <tr><td align="left" style="padding:0 4px 20px;">
      <a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/email/logo.png" width="129" height="36" alt="MTFBWY" style="display:block;border:0;font:700 20px ${HEAD};color:${C.text};"></a>
    </td></tr>
    <tr><td style="background:${C.card};border:1px solid ${C.line};border-radius:12px;border-top:3px solid ${C.gold};">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td class="pad" style="padding:36px 40px 12px;">
          <h1 class="h1" style="margin:0 0 16px;font:700 30px/36px ${HEAD};letter-spacing:0.04em;text-transform:uppercase;color:${C.text};">${title}</h1>
          ${intro.map((p) => `<p style="margin:0 0 16px;font:400 17px/26px ${BODY};color:${C.text};">${p}</p>`).join("\n          ")}
        </td></tr>
        <tr><td class="pad" style="padding:8px 40px 8px;">
          ${code
            ? `<div style="display:inline-block;padding:14px 24px;background:${C.deep};border:1px solid ${C.navy};border-radius:8px;font:700 32px/40px ${HEAD};letter-spacing:0.3em;color:${C.gold};">${code}</div>`
            : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${C.goldDark}" style="border:1px solid ${C.gold};border-radius:999px;"><a href="${link}" style="display:inline-block;padding:14px 32px;font:700 17px/24px ${BODY};color:${C.gold};text-decoration:none;border-radius:999px;">${button}</a></td></tr></table>`}
        </td></tr>
        <tr><td class="pad" style="padding:20px 40px 36px;">
          ${notes.map((p) => `<p style="margin:0 0 12px;font:400 15px/22px ${BODY};color:${C.sub};">${p}</p>`).join("\n          ")}
          ${code ? "" : `<p style="margin:16px 0 0;font:400 13px/20px ${BODY};color:${C.goldMid};">Button not working? Paste this link into your browser:<br><a href="${link}" style="color:${C.goldMid};word-break:break-all;">${link}</a></p>`}
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:24px 8px 0;">
      <p style="margin:0 0 8px;font:400 13px/20px ${BODY};color:${C.sub};">${foot}</p>
      <p style="margin:0;font:400 12px/18px ${BODY};color:${C.goldMid};">MTFBWY is an unofficial, free, fan-made tabletop role-playing game. It is not affiliated with, endorsed by or sponsored by Lucasfilm Ltd. or Disney.</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;

const ignore = "If you didn't ask for this, you can ignore this email and nothing will change.";
const T = {
  "confirm-signup": {
    subject: "Confirm your email to join MTFBWY",
    html: layout({
      preheader: "One tap and your account is ready.",
      title: "Welcome aboard",
      intro: ["Thanks for signing up. Confirm your email and your account is ready, so you can build a Hero and take a seat at the table."],
      button: "Confirm my email",
      link: `${SITE}/auth/callback?flow=verify&token_hash={{ .TokenHash }}`,
      notes: ["The link only works for a short while. If it has run out, ask for a fresh one from the log in page.", ignore],
      foot: "You are getting this because someone signed up to MTFBWY with {{ .Email }}.",
    }),
  },
  "reset-password": {
    subject: "Reset your MTFBWY password",
    html: layout({
      preheader: "Choose a new password. The link works for 30 minutes.",
      title: "Reset your password",
      intro: ["Someone asked to reset the password on this account. If that was you, choose a new one below."],
      button: "Choose a new password",
      link: `${SITE}/auth/callback?flow=reset&token_hash={{ .TokenHash }}`,
      notes: ["This link works for 30 minutes and only once.", "If you didn't ask for this, you can ignore this email. Your password stays as it is."],
      foot: "Sent to {{ .Email }} because a password reset was requested for it.",
    }),
  },
  invite: {
    subject: "You have been invited to MTFBWY",
    html: layout({
      preheader: "A seat at the table is waiting for you.",
      title: "You're invited",
      intro: ["Someone has saved you a seat. Accept the invite to set up your account and start building a Hero."],
      button: "Accept the invite",
      link: "{{ .ConfirmationURL }}",
      notes: [ignore],
      foot: "This invite was sent to {{ .Email }}.",
    }),
  },
  "change-email": {
    subject: "Confirm your new email for MTFBWY",
    html: layout({
      preheader: "Confirm the change to your MTFBWY email address.",
      title: "Confirm your new email",
      intro: ["You asked to change the email on your account from <strong>{{ .Email }}</strong> to <strong>{{ .NewEmail }}</strong>. Confirm it below to finish the change."],
      button: "Confirm the change",
      link: "{{ .ConfirmationURL }}",
      notes: ["If this wasn't you, don't press the button and consider changing your password."],
      foot: "Sent because an email change was requested on your MTFBWY account.",
    }),
  },
  reauthentication: {
    subject: "Your MTFBWY confirmation code",
    html: layout({
      preheader: "Your one-time code: {{ .Token }}",
      title: "Your code",
      intro: ["Enter this code to confirm it's you. It works once, for a short time."],
      code: "{{ .Token }}",
      notes: ["If you didn't ask for a code, ignore this email and think about changing your password."],
      foot: "Sent to {{ .Email }} to confirm a sensitive change.",
    }),
  },
};

const sample = { "{{ .SiteURL }}": "https://mtfbwyrpg.com", "{{ .TokenHash }}": "3f9a1c0d7b", "{{ .ConfirmationURL }}": "https://mtfbwyrpg.com/auth/confirm?token=3f9a1c0d7b", "{{ .Email }}": "jack@example.com", "{{ .NewEmail }}": "jack.new@example.com", "{{ .Token }}": "482913" };
mkdirSync("emails/preview", { recursive: true });
const manifest = [];
for (const [name, t] of Object.entries(T)) {
  writeFileSync(`emails/${name}.html`, t.html);
  let p = t.html;
  for (const [k, v] of Object.entries(sample)) p = p.split(k).join(v);
  // Previews load assets from the local checkout rather than the live site
  p = p.split("https://mtfbwyrpg.com/email/logo.png").join("../../public/email/logo.png").split("https://mtfbwyrpg.com/fonts/").join("../../public/fonts/");
  writeFileSync(`emails/preview/${name}.html`, p);
  manifest.push({ name, subject: t.subject });
}
writeFileSync("emails/subjects.json", JSON.stringify(manifest, null, 2) + "\n");
console.log(manifest.map((m) => `${m.name}: ${m.subject}`).join("\n"));
