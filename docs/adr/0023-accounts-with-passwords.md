---
status: accepted; the account moved from the header to the Profil tab in [0025-visual-design.md](0025-visual-design.md)
---

# Accounts with a password, pseudonym sign-in and Google; email codes only once

Signing in with a new email code every time, and sessions that lasted Better Auth's default 7 days, meant people who came back after a week had to fetch a code again. Contributors now create an account once and then sign in the way most platforms work. This amends ADR 0020 (Brevo still sends the emails) and keeps ADR 0007 (only the pseudonym is public).

- **Sign-up (once):** pseudonym, email, password and a ready-made avatar, then a 6-digit code by email to confirm the address. Confirming signs the person in.
- **Sign-in:** email or pseudonym, plus password; or "Continue with Google", which needs no code because Google has verified the email. Google accounts keep nothing from the Google profile but the email, and choose a pseudonym and avatar before posting.
- **Forgot password:** a code by email, then a new password. This also lets an account created with Google or with the old email codes add a password.
- **Sessions last 90 days**, renewed at most once a day while in use. Someone already signed in who opens the sign-in, sign-up or reset page goes straight on.
- **Passwords:** 8 to 128 characters, no composition rules, paste and password managers allowed, with a "show password" box. Better Auth stores them hashed.
- **Avatars** are a set of 12 illustrations (`public/avatars/`), shown next to the pseudonym in the header, the feed and place pages. There are no uploads: a photo is often a face, which would undo the pseudonym, and uploads would need moderation.

Privacy and abuse:

- Error messages never say whether an email or pseudonym has an account. Signing up with an address that already has one shows the same code screen; the address's owner gets a notice instead of a code. The password reset step answers the same either way.
- Wrong passwords are limited to 5 per account and 20 per network address in 15 minutes; emails to 3 per address and 10 per network address in an hour, which also protects Brevo's 300 emails a day. Attempts are kept for a day in `auth_attempts` as keyed hashes, never as emails or addresses. Requests from the machine itself (development, tests) are not limited per network address.
- Better Auth's own rate limiting only covers its HTTP endpoints, and the forms use server actions, so the email and password endpoints are closed to HTTP (`disabledPaths`) and every attempt goes through the limits above. Google's callback stays open.

Trade-off: pseudonyms are public, so anyone can see a login name and try passwords against it. The per-account limit and the identical error messages make that acceptable for the pilot.

The end-to-end tests point the app at a local email catcher (`e2e/email-catcher.mjs`, through `BREVO_API_URL`), so they read real codes and never send real email.
