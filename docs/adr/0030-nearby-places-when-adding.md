---
status: accepted
---

# Suggest the places around someone who is adding an observation

The best moment to describe a place is at its door, where typing a name on a phone is slow. The Add page now offers "Find places around me", above the search by name.

- Up to 10 places within 300 m, nearest first, each leading straight to its checklist. 300 m allows for large sites, whose point may be far from the entrance. Distances are shown in tens of metres.
- This list is ordered by distance because it only helps to find a place. The feed keeps its own order (ADR [0022](0022-feed-and-near-me.md)).
- **The position is never stored**, as in ADRs [0016](0016-post-moderation-and-privacy.md) and 0022: asked for only when the button is pressed, sent in the body of a server action, used for one query, not cached and not put in a link.
- The browser rounds it to about 10 m. The feed's 100 m could not tell neighbouring doors apart.
- If the position is refused or not found, the page says so and the search by name is right below.

Being near a place does not prove a visit: the contributor still ticks that they were there.
