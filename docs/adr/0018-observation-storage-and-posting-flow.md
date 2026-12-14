---
status: accepted
---

# Store observations as dated checklists and let confirmations renew them

This refines ADR [0012](0012-observation-checklist-and-staleness.md) with the choices made while building observations.

- **Storage.** An observation is one row with a calendar visit date (in Tunis) and the full checklist as JSON, "not checked" included. Seven fixed answers do not need their own table, and per-feature views are computed in `src/modules/observations/summary.ts`. Confirmations are separate rows with their own date, one per contributor per observation. If an account is deleted, its observations and confirmations stay and show "a former contributor".
- **Rules.** The visit must be within the last 12 months (older visits would already be "may be outdated"), at least one item must be answered, and the contributor ticks that they were there. A confirmation cannot come from the author, cannot predate the visit, and cannot be in the future.
- **Confirmations renew the date.** A confirmation is a separate first-hand visit, so staleness counts from the latest confirmation, not only the original visit. Both dates stay visible.
- **Conflicts.** When current (not stale) observations of a feature disagree, the place page says so and lists every report with its date. Stale reports are listed and labelled, but do not count as conflicts.
- **Photos.** The browser shrinks photos to about 300 KB JPEG, which drops EXIF. The server still strips metadata segments itself, then uploads to Supabase Storage through its REST API. Without storage settings the photo field is hidden. Contributors can describe the photo for screen reader users; otherwise the alt text names the contributor and date.
- **Pseudonyms** are unique ignoring case. The add-observation page asks for sign-in or a pseudonym in place instead of redirecting, because the client router replays a remembered redirect after the action that fixes it.
- **Flood limit.** At most 30 observations per contributor per day until the moderation queue exists.
- **Tests.** End-to-end tests create sessions with Better Auth's `testUtils` plugin in the test process, so the app has no sign-in backdoor.
