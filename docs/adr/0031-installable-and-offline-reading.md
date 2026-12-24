---
status: accepted
---

# Installable site, with the last places opened readable offline

The site had no manifest or icons, so phones could not install it properly, and it showed nothing without a connection. Mobile data is often missing exactly where the guide is needed.

- **Installable:** a web app manifest and icons. The icon is Lucide's wheelchair glyph on the design's mint; `src/app/icon.svg` is the source of the PNG files.
- **Offline reading:** opening a place saves a copy on the device, for the last 20 places and up to 30 days. Other pages show an offline page that lists the saved places.
- **Every copy says when it was made**, and that the page may have changed since.
- **Nothing about an account is saved:** the copy is fetched without cookies. Profile, moderation and sign-in pages are never saved. The list of places stays on the device, like the browser's history, and clearing the site's data removes it.
- **A copy is one plain HTML file**, with styles inlined, no scripts and no download of photos. It does not depend on files from an old deployment, but buttons and forms are hidden in it. The cost is one more page download, without photos, each time a place is opened.
- The page is always loaded from the network first; copies are only used when that fails.

The service worker is a short hand-written file, `public/sw.js`, rather than a library. It relies on how Next.js writes its script and style tags, which `e2e/offline.spec.ts` checks. Next.js's experimental `useOffline` only covers links followed inside an open page, not opening the site offline.

Offline posting stays out of the pilot. A place removed by a moderator can stay in a saved copy for up to 30 days, or until it is next opened online.
