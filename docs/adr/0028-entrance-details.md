---
status: accepted
---

# Ask for the steps and the ramp when an entrance is not step-free

"No" to a step-free entrance covers one low step that someone can help with and a flight of stairs. Those lead to different decisions, and differ again for a manual and an electric wheelchair. The checklist stays at five items (ADR [0024](0024-five-item-checklist.md)); two short questions follow the first one.

- **When.** Only if the entrance is "partly" or "no". The server drops the details for "yes" and "not checked".
- **Steps:** 1, 2, 3 or more, or not checked. **Ramp:** none, fixed, portable, too steep, or not checked. Both are optional, and nothing is shown when neither is known.
- **Shown** as one line on observations (feed, place page, moderation queue, "My observations"), and on the place page's entrance item from the most recent report. When reports disagree, the details stay on each observation, not on the item.
- **Stored** in the same JSON as the answers, as `entranceSteps` and `entranceRamp`, so there is no migration. The names avoid `ramp`, a checklist item before ADR 0024 whose old answers are still stored.

These options are a first guess, made before hearing from wheelchair users in Greater Tunis. Revisit them once interviews or replies come in. Trade-off: one ramp answer cannot say "portable and too steep"; the note can.
