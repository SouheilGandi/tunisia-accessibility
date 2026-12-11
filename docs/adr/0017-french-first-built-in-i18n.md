---
status: accepted
---

# Serve French first, English second, with built-in Next.js dictionaries

Routes are prefixed by locale (`/fr`, `/en`); visitors without a matching browser language get French. Translations are JSON dictionaries loaded in Server Components using the pattern from the Next.js internationalization guide, which covers two languages without adding next-intl and its compatibility surface with Cache Components. All interface text lives in dictionaries from day one, and layouts use logical CSS properties (start/end, inline/block) so that right-to-left Arabic can be added later without a redesign.
