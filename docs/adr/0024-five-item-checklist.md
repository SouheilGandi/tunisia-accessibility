---
status: accepted
---

# Five checklist items from the design, and one 12-month staleness rule

The design in Figma ("Accessibility guide Tunis – PWA design") asks five questions, and the checklist now matches it. This refines ADR [0012](0012-observation-checklist-and-staleness.md).

| Key | French | English |
|---|---|---|
| `stepFreeEntrance` | Entrée sans marche | Step-free entrance |
| `doorWidth` | Porte d'au moins 80 cm | Door at least 80 cm wide |
| `interiorCirculation` | Circulation à l'intérieur | Getting around inside |
| `accessibleToilet` | Toilettes adaptées | Accessible toilet |
| `parking` | Place de parking réservée | Reserved parking space |

- Ramps and lifts are no longer separate items. They are part of what makes an entrance step-free or the inside reachable, and each item's hint says so. The path surface item is dropped.
- Answers stay yes, partly, no or not checked, shown in that order everywhere.
- Every observation is labelled "may be outdated" after 12 months. The separate 3-month rule for lifts goes with the lift item.
- Answers are stored as JSON, so observations posted with the old items are not migrated. Their old answers stay in the database and are no longer read; their answers to the items kept (entrance, door, toilet, parking) still count.

Trade-off: a broken lift is now one answer about getting around inside, which may stay "yes" for up to 12 months after the lift stops working. Notes and newer observations are the way to report it.
