---
status: accepted
---

# Visual design: tab bar, access strip, light and dark

The interface follows the Figma file "Accessibility guide Tunis – PWA design" (screens Fil, Lieu, Ajouter une observation and Carte, plus its foundations and components). It amends ADR [0022](0022-feed-and-near-me.md) and ADR [0023](0023-accounts-with-passwords.md) where noted.

Foundations, in `src/app/globals.css`:

- Colours as CSS variables (paper, ink, mist, line, pine, and the status colours mint, saffron and brick), exposed to Tailwind with `@theme inline`. A dark set keeps the same roles and follows the phone's setting (`prefers-color-scheme`). All text is at least 4.5:1 in both. Errors use a `danger` colour that is brick in light mode and a lighter red in dark mode.
- Readex Pro for headings and Atkinson Hyperlegible Next for text, served from this site by `next/font` at build time, so no request goes to Google. Sizes are in rem and follow the reader's font size.
- Shared classes for buttons (52 px), chips, fields, labels, hints and links. Touch targets are at least 48 px. Icons come from `lucide-react`.

Layout and navigation:

- A fixed tab bar: Fil, Carte, a raised mint Ajouter button, Chercher and Profil. Pages about one place have a back and share bar at the top and their main action at the bottom instead.
- Ajouter first asks which place was visited (`/observe`), then opens its checklist.
- Profil holds the account (sign in, or pseudonym, avatar and sign out), the language switch and the "about" text. The header is gone (amends 0023).

The access strip shows the five checklist items as five tiles, each with a glyph and a short word as well as a colour, and a full sentence for screen readers. It is never reduced to one score. Unknown and "not checked" are dashed tiles with a question mark. On a place's summary, an item whose recent answers disagree gets its own "mixed" tile instead of being averaged.

Changes to what is shown:

- Feed items show all five items, unchecked ones included, instead of only the checked ones. They show how many people confirmed and the latest date ("3 personnes confirment, dernièrement le …"), as the design does (amends 0022). There are still no likes or ranking, and the feed stays newest first.
- Near me is a "Près de moi" chip next to "Récent"; the distance appears once it is on.
- Map pins show how many observations a place has, and places with none are small pale dots. A tap opens a bottom sheet with the place's strip. The basemap is OpenFreeMap's "positron", or "dark" in dark mode. A locate button centres the map on the reader; the position stays in the browser.
- The design's report flag on feed items waits for the moderation queue.
- The design omits some things the product rules need, and they stay: item hints, the first-hand checkbox, photo descriptions and the notice that posts are public.
