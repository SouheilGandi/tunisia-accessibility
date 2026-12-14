---
status: accepted
---

# Let contributors add missing places, and keep the map optional

OpenStreetMap coverage of Greater Tunis is patchy, especially for municipal and social security offices, post offices and small shops. If a place is missing, nobody can describe its access, so signed-in contributors can add one (`/[lang]/places/new`): a name, a category, an optional address or landmark, and a position inside Greater Tunis chosen with their current position or on a small map. The position is only used to place the new place; a person's own location is never stored (ADR 0016).

- A suggested place is visible at once and labelled "added by a contributor, not yet reviewed" until a moderator sets `reviewed_at` (moderation queue, step 5).
- Before creating a place, existing places within 75 m are listed so the contributor can add to one of them instead; they can still go ahead.
- At most 20 new places per contributor per day until moderation exists.
- After adding a place, the contributor goes straight to its observation form.

On the map page, tapping a place opens a panel with "Add an observation" and the place page, and tapping an empty spot offers "Add a place here". Every place in the list below the map has the same "Add an observation" link, so none of this needs the map.

Mobile data is expensive for many people in Tunisia and many phones are old. The map costs about 2 MB on first load, so it starts hidden when the browser reports data saver or a 2G connection, and is replaced by a message on phones without WebGL. The list then covers the area around the city centre or the chosen point. The choice to show or hide the map is remembered on the device. With data saver on, observation photos wait for a tap that shows their size.
