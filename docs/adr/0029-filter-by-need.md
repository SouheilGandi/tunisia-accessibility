---
status: accepted
---

# Filter places by need, and always say how many are unknown

The guide records conditions but did not help someone choose where to go. Search and the map can now show only places where chosen checklist items were reported.

- **What matches.** Every chosen item must have a reported "yes". A more recent "no" or "partly" rules a place out. When recent reports disagree and one says yes, the place is listed and marked as mixed. A yes older than 12 months still matches, with the usual label, unless a recent report says otherwise.
- **Unknown is counted, never matched.** Both views say how many places in the search or the area nobody has checked, and that unknown does not mean accessible.
- **No score or ranking.** Each result states the item and the date it was seen. Results follow the name match, or else the most recent visit.
- **Without a name.** Needs alone search all of Greater Tunis, up to 50 results. With a filter on, Nominatim is not asked, because it knows nothing about our observations.
- **Not stored.** Needs can hint at a disability. They are only in the page address on the search page and in the request on the map: no profile, cookie or saved preference.
- **How.** The rules run in `src/modules/observations/needs.ts` on the observations in scope, not in SQL, so the summary rules exist once.

Trade-off: a filtered search without a name reads every observation. That is fine for a pilot with a few thousand; beyond that, keep a per-place summary in the database.
