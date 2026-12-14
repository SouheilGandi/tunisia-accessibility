/**
 * Where an observation photo is served (/api/photos/[id], ADR 0019).
 * Kept free of server code so browser components can build the link too.
 */
export const photoUrl = (id: string) => `/api/photos/${id}`;
