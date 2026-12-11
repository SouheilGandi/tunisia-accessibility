---
status: accepted
---

# Build one Next.js progressive web app with framework-free domain modules

Replace the planned native Android client and ASP.NET Core API with a single TypeScript Next.js app that serves both the pages and the HTTP API (route handlers). Wheelchair users mostly need the guide on a phone, and the community grows through shared links: server rendering gives WhatsApp/Facebook link previews and indexable place pages, and a PWA needs no install or store account. One codebase and one deployment suit a solo maintainer and avoid CORS, cross-site sessions and an always-on API server. Business rules live in `src/modules/*` as plain TypeScript that never imports Next.js, React or the database driver, so they can move into a separate service if a native client (for example Expo) or scale ever needs one. Data access uses Drizzle ORM over node-postgres with Zod validation; sign-in uses Better Auth with users stored in our own database (ADR [0007](0007-pseudonymous-contributor-accounts.md)). Technology is chosen for fit with this product and a one-person team, not for portfolio value. No monorepo until a second app exists.
