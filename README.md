# Tunisia Accessibility

A community-powered accessibility guide for wheelchair users, starting with a pilot in Greater Tunis. The home experience is a feed, with map and place search easy to reach.

## Product direction

- Collect dated, first-hand observations about access features and barriers at places, as a fixed wheelchair checklist where "not checked" stays visible.
- Keep unknown, conflicting, stale, and unverified information visible. A dated "I was there too" confirmation is the only endorsement in the pilot; the app will not reduce a place to one accessibility score.
- The feed lists observations newest first, with an optional near-me filter and no ranking.
- Contributors use a public pseudonym. Contributions go live immediately and are moderated after reports.
- Start wheelchair-first, with French first and English second. Arabic and other access needs come later.
- Keep the pilot free to operate without payment or card details, and store no location history.

The pilot is the first small, real launch: Greater Tunis (Tunis, Ariana, Ben Arous, Manouba) with a few dozen wheelchair users and helpers. Route previews, venue responses, comment threads and offline posting are deferred.

## Technical direction

| Concern | Choice |
|---|---|
| App | One Next.js app (installable PWA) serving pages and the HTTP API |
| Domain logic | Framework-free TypeScript modules in `src/modules` |
| Interface | Tailwind CSS with the Figma design's colours (light and dark), self-hosted fonts, lucide icons (ADR 0025) |
| Data | PostgreSQL + PostGIS via Drizzle ORM, validated with Zod |
| Sign-in | Better Auth: Google and email code, users in our own database |
| Maps and search | MapLibre GL JS + OpenFreeMap; own places first, Nominatim fallback |
| Hosting | Vercel Hobby and Neon, with photos in Postgres; Brevo for sign-in emails (all free, no card) |
| Quality | Vitest, Playwright with axe accessibility checks, GitHub Actions; target WCAG 2.2 AA |

See [docs/adr/](docs/adr/) for the decisions and their trade-offs, and [GLOSSARY.md](GLOSSARY.md) for domain terms.

## Getting started

Requirements: Node.js 22+, pnpm, Docker (for the local database).

```sh
pnpm install
cp .env.example .env.local        # then set BETTER_AUTH_SECRET
docker compose -f infra/docker-compose.dev.yml up -d
pnpm db:migrate
pnpm places:import                # Greater Tunis places from OpenStreetMap
pnpm dev                          # http://localhost:3000
```

Contributors sign up once (pseudonym, email, password, avatar) and confirm their email with a code; after that they sign in with their email or pseudonym and password, or with Google (ADR 0023). In development, account emails are printed to the server console unless the Brevo settings in `.env.example` are filled in. End-to-end tests catch emails locally (`e2e/email-catcher.mjs`) and never send real ones. `pnpm install` also copies MapLibre's map worker into `public/maplibre/`; without it the map stays blank.

| Command | What it does |
|---|---|
| `pnpm lint` / `pnpm typecheck` | ESLint and TypeScript checks |
| `pnpm test` | Unit tests for domain modules (Vitest) |
| `pnpm build && pnpm test:e2e` | Browser tests with accessibility checks (Playwright + axe). Locally they run against their own database (`E2E_DATABASE_URL`), created, migrated and loaded with the fixture places automatically; CI imports the fixtures itself |
| `pnpm db:generate` | Create a migration after changing `src/server/db/schema` |
| `pnpm places:import` | Import or refresh places from OpenStreetMap, about 4,500 in Greater Tunis (`--file dump.json` to use a saved Overpass response). The public Overpass server is often busy; the script retries for about 4 minutes |
| `pnpm moderator add <email or pseudonym>` | Give an account the moderator role (`remove` takes it away, `list` shows moderators by pseudonym). Uses `DATABASE_URL`, so point it at the database to change |

## Project layout

```
src/app/[lang]     pages, one tree per locale
src/app/api        HTTP API (route handlers), including /api/auth
src/modules        domain rules; no Next.js, React or database imports
src/server         database client, schema, auth and env (server only)
src/i18n           locale config and FR/EN dictionaries
drizzle/           SQL migrations
scripts/           one-off tasks such as the OpenStreetMap import
e2e/               Playwright tests and fixtures
```

## Repository status

Steps 1 to 4 of the build order, and the moderation queue from step 5: the app skeleton, sign-in, locale routing and CI; places imported from OpenStreetMap, place search (own places first, Nominatim fallback), shareable place pages with link previews, and a map with an accessible list of the same places; then observations: the wheelchair checklist form with an optional photo, pseudonyms, "Confirm (I was there too)", and per-feature summaries on place pages that show unknown, conflicting and stale information. Contributors can also add places missing from OpenStreetMap, and choose a place on the map to describe it. The map stays hidden on data saver or old phones. The home page is a feed of observations, newest first, with a "near me" filter from 1 to 10 km that never stores the reader's position (ADR 0022). The interface follows the Figma design: a tab bar (feed, map, add, search, profile), five-item access strips that are never a single score, map pins with observation counts, and light and dark modes (ADRs 0024 and 0025). The OpenStreetMap import has been run against live data: about 4,500 places in Greater Tunis. Search engines are kept out by `robots.txt` until the pilot opens (`ALLOW_INDEXING`); link preview bots are let in. Anyone can report an observation or a place; moderators keep, hide or remove a photo from a queue on their Profil tab, and review places added by contributors (ADR 0026). Give the role with `pnpm moderator add <email or pseudonym>`. Contributors see their own observations on their Profil tab and can delete them, or correct them until someone confirms (ADR 0027). When an entrance is not step-free, contributors can add the number of steps and the kind of ramp (ADR 0028). Search and the map can show only places where chosen checklist items were reported, always with the number of places nobody has checked (ADR 0029). Someone on site can pick from the places around them instead of typing a name (ADR 0030). The site can be installed on a phone, and the last 20 places opened stay readable offline as dated, text-only copies (ADR 0031). Every page is checked in both languages, in light and dark, at 320 px and with doubled text (`e2e/accessibility.spec.ts`). A privacy page says what is kept, and people can delete their account, with or without their observations (ADR 0032). Next: a manual pass with a screen reader, then pilot invites. The earlier ASP.NET scaffold is in the git history before this change.

## License

The code is licensed under [AGPL-3.0](LICENSE). Place data seeded from OpenStreetMap is under ODbL (ADR 0014); the license for contributed observations remains open (ADR 0009).
