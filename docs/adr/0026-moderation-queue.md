---
status: accepted
---

# Moderation queue: anyone reports, a moderator keeps, hides or removes a photo

Posts go live at once and are moderated afterwards (ADR [0016](0016-post-moderation-and-privacy.md)). This is how.

**Reporting.** Every observation has the design's flag, and every place page has a "report a problem with this place" link. Both open `/report`, which asks for one reason and optional details (required for "something else", 500 characters at most).

- Observation reasons: wrong or not first-hand; a face, a number plate or personal details; insulting or hateful; advertising or spam; something else.
- Place reasons: wrong name, type or position; listed twice; no longer exists; advertising or spam; something else.
- Anyone can report, signed in or not: someone who finds their face in a photo may have no account. Reports are limited to 10 an hour per account and 20 per network address, counted with the keyed hashes of ADR 0023, so no address is stored.
- Reports are never public, and nothing is hidden until a moderator decides.

**Moderators.** A moderator is an account with `is_moderator` set, given or taken away with `pnpm moderator add|remove <email or pseudonym>` run from the maintainer's own terminal. It is not a Better Auth field, so it cannot be set through the auth API. The role is read from the database on every request and every action. Moderators find the queue on their Profil tab, with how many items wait; for anyone else `/moderation` is a 404.

**The queue** (`/moderation`), oldest first:

- Reported observations, one entry each, with the reasons and their counts, the reporters' details, the answers, the note and the photo. Actions: **keep** (close the reports), **remove the photo** (deleted for good), **hide the observation**.
- Places to check: reported places and contributor suggestions not yet reviewed (ADR 0021). Actions: **keep** (close the reports and mark a suggestion reviewed, which removes its "not yet reviewed" label), **hide the place**.

**Hiding** sets `hidden_at`; nothing is deleted, and clearing it brings the item back (by SQL for now). A hidden observation leaves the place page, the feed, the map counts and the place summary, and its photo is no longer served. A hidden place's page and search results go, with its observations. Resolved reports keep who decided what and when.

Not yet: email alerts to moderators (the profile shows the count), an undo button, and acting on pseudonyms. Avatars are ready-made, so they need no moderation. The daily limits on new observations and places (ADRs 0018 and 0021) stay.

Trade-off: a photo a reader has already seen may stay in their browser cache after it is removed or hidden. Photo URLs are random, so they cannot be guessed.
