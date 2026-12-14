---
status: accepted
---

# Send email sign-in codes through Brevo

Amended by ADR 0023: codes no longer sign people in. They confirm a new account once and reset passwords; Brevo still sends them.

Production email sign-in failed on purpose until a provider was chosen. Sign-in codes are now sent through Brevo's transactional email API (`src/server/email.ts`), configured with `BREVO_API_KEY` and `EMAIL_FROM`.

Why Brevo: its free plan sends 300 emails a day with no payment card, which is far more than a pilot needs, and it accepts a single verified sender address, so no domain is required to start. Resend's free plan only sends to the account's own address until a domain is verified. SMS codes would reach more people in Tunisia but cost money per message, which the pilot cannot carry.

The message is bilingual (French, then English), because the code is requested before a language is known. Without the settings, development prints codes to the console and production shows "email sign-in is not available yet".

Trade-off: mail sent from a free mailbox address (such as Gmail) through a third party can land in spam. A domain with SPF and DKIM set up in Brevo fixes that; do it before inviting pilot users.
