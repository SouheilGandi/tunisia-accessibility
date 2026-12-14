---
status: accepted
---

# Store observation photos in Postgres for the pilot

This replaces the Supabase Storage part of ADR [0011](0011-free-hosting-without-a-card.md); the rest of 0011 stands.

Photos are stored as `bytea` rows in a `photos` table and served by `/api/photos/[id]` with `Cache-Control: public, max-age=31536000, immutable`, so browsers and the Vercel CDN keep repeat views off the database. They are still shrunk to about 300 KB in the browser and stripped of metadata on the server (ADR 0016, 0018).

Why: Supabase free projects pause after about a week without activity, and a quiet pilot would leave photos broken until someone restarts the project. Using the database we already run means one less service, one less account and one less secret, and photos work in local development and CI with no setup.

Trade-offs: the Neon free plan has 0.5 GB of storage, so roughly 1,500 photos fit next to the data, and database backups grow with them. If the pilot outgrows this, move the bytes to object storage and keep the `photos` table as the index; observations only refer to a photo id.
