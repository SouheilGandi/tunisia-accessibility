---
status: accepted; photo storage superseded by [0019-store-photos-in-postgres.md](0019-store-photos-in-postgres.md)
---

# Host the pilot on free services that need no payment card

Host the app on Vercel Hobby, the database on Neon's free plan (Postgres with PostGIS, scales to zero and wakes in under a second rather than pausing the project), and photos in Supabase Storage's free tier, compressed in the browser to about 300 KB each with EXIF metadata removed. These meet the no-card constraint and avoid a sleeping API server. Accepted trade-offs: Vercel Hobby is for non-commercial use, so hosting must move before any ads; Supabase pauses inactive free projects; free plans have no availability guarantee and limited backups. Use Neon's pooled connection string from serverless functions. Revisit when the pilot proves useful.
