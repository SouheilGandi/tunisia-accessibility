/**
 * The home feed: observations, newest posted first, optionally only those
 * near the reader. Framework-free: it must not import Next.js, React or the DB.
 */
import { avatarFor, type AvatarId } from "../accounts/avatars";
import type { IsoDate } from "../observations/dates";
import type { EntranceDetails } from "../observations/entrance";
import { accessibilityFeatures, type AccessibilityFeature, type FeatureAnswer } from "../observations/features";
import type { Answers } from "../observations/observation";
import { isObservationStale } from "../observations/summary";

/** Observations loaded at a time; "Show more" adds this many. */
export const feedPageSize = 20;
/** Beyond this, search and the map are better ways to find older posts. */
export const feedMaxShown = 200;

/** "Near me" distances the reader can choose, in kilometres. */
export const nearMeRadiiKm = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const defaultNearMeRadiusKm = 3;

/** Notes longer than this are cut in the feed; the place page shows them whole. */
export const feedNoteLength = 280;

/**
 * How many observations to show, from the `shown` search parameter.
 * Always a whole number of pages, between one page and the maximum.
 */
export function parseShown(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number(raw);
  if (!raw || !Number.isFinite(n)) return feedPageSize;
  const pages = Math.max(1, Math.floor(n / feedPageSize));
  return Math.min(pages * feedPageSize, feedMaxShown);
}

export interface NearMeQuery {
  lat: number;
  lng: number;
  radiusKm: number;
  shown: number;
}

/** Validates a "near me" request; anything malformed is refused, not guessed. */
export function parseNearMe(input: {
  lat: unknown;
  lng: unknown;
  radiusKm: unknown;
  shown?: unknown;
}): NearMeQuery | null {
  const { lat, lng, radiusKm } = input;
  if (typeof lat !== "number" || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  if (typeof lng !== "number" || !Number.isFinite(lng) || Math.abs(lng) > 180) return null;
  if (!nearMeRadiiKm.includes(radiusKm as (typeof nearMeRadiiKm)[number])) return null;
  const shown = parseShown(typeof input.shown === "number" ? String(input.shown) : undefined);
  return { lat, lng, radiusKm: radiusKm as number, shown };
}

/**
 * About 100 m of precision is plenty for "within a few kilometres", so the
 * browser rounds the position before sending it anywhere.
 */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Cuts a long note at a word boundary. */
export function truncateNote(note: string, max = feedNoteLength): { text: string; truncated: boolean } {
  const trimmed = note.trim();
  if (trimmed.length <= max) return { text: trimmed, truncated: false };
  const cut = trimmed.slice(0, max);
  const lastSpace = cut.search(/\s\S*$/);
  const text = (lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd();
  return { text: `${text}…`, truncated: true };
}

/** One observation as the feed query returns it. */
export interface FeedObservation {
  id: string;
  placeId: string;
  placeName: string;
  placeCategory: string;
  placeAddress: string | null;
  /** Null when the account was deleted. */
  authorId: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  observedOn: IsoDate;
  answers: Answers;
  entrance: EntranceDetails;
  note: string | null;
  photoId: string | null;
  photoSize: number | null;
  photoAlt: string | null;
  /** The latest "I was there too" date, if anyone confirmed it. */
  latestConfirmedOn: IsoDate | null;
  /** How many other people confirmed it. */
  confirmationCount: number;
}

export interface FeedItemAnswer {
  feature: AccessibilityFeature;
  answer: FeatureAnswer;
}

/**
 * What one feed item shows. Every checklist item is listed, so an unchecked
 * one shows as unknown rather than being left out or shown as fine.
 */
export interface FeedEntry {
  id: string;
  placeId: string;
  placeName: string;
  placeCategory: string;
  placeAddress: string | null;
  authorName: string | null;
  /** Null for a deleted account. */
  authorAvatar: AvatarId | null;
  observedOn: IsoDate;
  answers: FeedItemAnswer[];
  entrance: EntranceDetails;
  /** Last seen (visit or latest confirmation) over 12 months ago. */
  stale: boolean;
  note: { text: string; truncated: boolean } | null;
  photo: { id: string; size: number | null; alt: string | null } | null;
  latestConfirmedOn: IsoDate | null;
  confirmationCount: number;
}

export function toFeedEntry(observation: FeedObservation, now: Date): FeedEntry {
  const facts = {
    observedOn: observation.observedOn,
    confirmedOn: observation.latestConfirmedOn ? [observation.latestConfirmedOn] : [],
  };
  return {
    id: observation.id,
    placeId: observation.placeId,
    placeName: observation.placeName,
    placeCategory: observation.placeCategory,
    placeAddress: observation.placeAddress,
    authorName: observation.authorName,
    authorAvatar: observation.authorId ? avatarFor(observation.authorAvatar, observation.authorId) : null,
    observedOn: observation.observedOn,
    answers: accessibilityFeatures.map((feature) => ({ feature, answer: observation.answers[feature] })),
    entrance: observation.entrance,
    stale: isObservationStale(facts, now),
    note: observation.note ? truncateNote(observation.note) : null,
    photo: observation.photoId
      ? { id: observation.photoId, size: observation.photoSize, alt: observation.photoAlt }
      : null,
    latestConfirmedOn: observation.latestConfirmedOn,
    confirmationCount: observation.confirmationCount,
  };
}
