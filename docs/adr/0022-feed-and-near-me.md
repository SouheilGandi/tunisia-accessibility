---
status: accepted; what feed items show amended by [0025-visual-design.md](0025-visual-design.md)
---

# Home feed of observations, with a "near me" filter that keeps no position

The home page is a feed of observations, newest posted first, as planned. Each item is one observation: the place, the contributor's pseudonym, the visit date, the checklist items that were actually checked (with a per-item stale label), the note cut at 280 characters with a link to the full one, the photo (behind a tap with data saver on), and, if anyone confirmed it, the latest confirmation date. Confirmations are not counted in the feed, so nothing reads like a like count. New places and confirmations are not separate feed items. An observation posted today about a visit in March goes to the top, labelled with its March date.

- 20 items at a time. "Show more" is a plain link (`?shown=40#feed-<id>`) that works without JavaScript and lands on the first new item; it stops at 200, after which search and the map are the better way in. No infinite scroll, which is hard for screen reader and keyboard users.
- The first pages are cached under the existing `observations` tag, which is refreshed whenever an observation or confirmation is saved, so posts still show up immediately.

"Near me" filters the feed to places within a distance the reader picks, 1 to 10 km (3 by default); it does not sort by distance. To keep the promise that a person's location is never stored (ADR 0016):

- The browser rounds the position to about 100 m before sending it.
- It is sent in the body of a server action, never in the URL, so it stays out of request logs and browser history.
- Near-me results are never cached: a cache entry keyed by position would be a record of where someone was.
- The position lives only in the page's memory and is forgotten on "Show all observations".

If the position is refused or cannot be found, the full feed stays, with a message and a link to the map. Near me needs JavaScript and geolocation, so its form only appears when both are there.

Trade-off: the distance query casts to `geography` and does not use the spatial index. That is fine for the pilot's few thousand places; switch to an index-friendly query if it gets slow.
