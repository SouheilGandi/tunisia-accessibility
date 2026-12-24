---
status: accepted
---

# A plain privacy page, and accounts people can delete themselves

Before inviting anyone, contributors need to know what is kept about them and be able to leave without asking.

- **Privacy page** (`/privacy`), linked from the Profil tab and the sign-up page. It is written in plain words and describes what the code does. Any change to what is stored, or to the services used, must change this page and its date.
- **Delete my account**, from the Profil tab. The account, its password, sessions and pending email codes are deleted at once. It takes a separate page and a ticked box.
- **Observations stay by default**, signed "a former contributor", as the database was designed to do. They hold no email or pseudonym, and other people rely on them. Notes and photos can still be personal, so one checkbox deletes the person's observations, photos and confirmations too.
- **Places they added stay**, without a link to them. Reports they sent stay without their name.
- **No network address or browser with sessions.** Better Auth stores both by default and nothing used them. Sessions created before this change keep theirs until they are signed out.

Trade-offs: the password is not asked again, because Google accounts have none; someone holding an unlocked, signed-in phone could delete the account. A deleted photo or place page may stay in the browser of someone who already saw it (ADRs [0026](0026-moderation-queue.md) and [0031](0031-installable-and-offline-reading.md)). Questions go to the project's public issues until there is a contact address.
