---
status: accepted
---

# Contributors correct or delete their own observations, until someone confirms them

People make mistakes on a phone, and may regret a photo or a note. Until now only a moderator could take an observation down. "My observations", on the Profil tab, lists everything a contributor posted.

- **Correct** changes the date, answers, note or photo in place. It is for fixing a mistake. A place that changed since the visit needs a new observation, because observations are dated and never overwritten by later visits (ADR [0004](0004-preserve-observations-and-uncertainty.md)); the page says so.
- **Locked once confirmed.** "I was there too" endorses what the observation said, so its content cannot change after another contributor confirms it. The author can post a new observation or delete the old one. Saving a correction locks the row, so a confirmation arriving at the same moment is not missed.
- **Delete** always works and is permanent: the observation, its photo, its confirmations and the reports about it. A confirmation makes no sense without what it confirms. It takes two steps.
- **Hidden** observations (ADR [0026](0026-moderation-queue.md)) appear to their author with a label. They can be deleted but not corrected.
- **Limits on the date.** A correction accepts the same 12 months as a new observation, or the observation's own date if that is older.

Trade-offs: the public page does not say that an observation was corrected. Someone who opened the page before a correction and confirms after it endorses the new text; this is unlikely at pilot size. A deleted photo may stay in the browser cache of someone who already saw it, as in ADR 0026.
