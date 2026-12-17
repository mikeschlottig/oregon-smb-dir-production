import ratingEvidence from "./rating-evidence.json";
import type { Business, RatingObservation, WebsiteStatus } from "./businesses";
import { oregonLocation } from "../lib/oregon-location";
import { featureIdOf } from "../lib/google-place-id";

type RatingEvidence = {
  schemaVersion: number;
  source: RatingObservation["source"];
  observedAt: string;
  observations: Record<string, string>;
  /** Later observations, each carrying its own date so a new rating is never backdated. */
  supplements?: {
    source: RatingObservation["source"];
    observedAt: string;
    reportedBy: string;
    observations: Record<string, string>;
  }[];
};

// The JSON import is typed per literal key, so two supplement blocks with different
// feature IDs form a union that no longer overlaps RatingEvidence; widen via unknown.
const evidence = ratingEvidence as unknown as RatingEvidence;

/** The newest observation for a provider record: a supplement wins over the base import. */
const findObservation = (sourceRecordId: string) => {
  for (const supplement of [...(evidence.supplements ?? [])].reverse()) {
    const value = supplement.observations[sourceRecordId];
    if (value) return { value, source: supplement.source, observedAt: supplement.observedAt };
  }
  const value = evidence.observations[sourceRecordId];
  return value ? { value, source: evidence.source, observedAt: evidence.observedAt } : null;
};

const suspiciousTlds = new Set([
  "buzz",
  "click",
  "info",
  "link",
  "live",
  "site",
  "top",
  "xyz",
]);

const directoryHosts = [
  "google.com",
  "maps.google.com",
  "mapquest.com",
  "yellowpages.com",
  "yelp.com",
];

const normalize = (value?: string | null): string =>
  (value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// The record ID is the Google feature ID, read from a /maps/place/ URL or decoded from a
// place-ID link (query_place_id=ChIJ…) — the same place either way (src/lib/google-place-id.ts).
export const getProviderRecordId = (googleUrl?: string | null): string | null => featureIdOf(googleUrl);

const buildRatingObservation = (business: Business): RatingObservation | null => {
  if (
    typeof business.rating !== "number" ||
    typeof business.reviews !== "number" ||
    business.rating < 0 ||
    business.rating > 5 ||
    !Number.isInteger(business.reviews) ||
    business.reviews < 0
  ) {
    return null;
  }

  const sourceRecordId = getProviderRecordId(business.googleUrl);
  if (!sourceRecordId) return null;

  const observed = findObservation(sourceRecordId);
  if (observed?.value !== `${business.rating}|${business.reviews}`) return null;

  return {
    source: observed.source,
    observedAt: observed.observedAt,
    sourceRecordId,
    ratingValue: business.rating,
    reviewCount: business.reviews,
    confidence: "source_observed",
  };
};

const getWebsiteStatus = (business: Business): WebsiteStatus => {
  if (!business.website) return "not_provided";

  try {
    const url = new URL(business.website);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    const tld = hostname.split(".").at(-1) ?? "";
    const isDirectory = directoryHosts.some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    );

    if (suspiciousTlds.has(tld) || isDirectory) return "quarantined";
  } catch {
    return "quarantined";
  }

  const validation = business.websiteValidation;
  if (
    validation?.resolutionStatus === "confirmed" &&
    validation.url === business.website &&
    validation.lastCheckedAt &&
    validation.confirmationSources.length > 0 &&
    validation.riskFlags.length === 0
  ) {
    return "confirmed";
  }

  return "unconfirmed";
};

/** A profile shows only with a summary, at least one source URL and one evidence ID; social links only to known networks. */
const publishableProfile = (business: Business): Business["profile"] => {
  const p = business.profile;
  if (!p?.summary?.trim() || !p.sources?.length || !p.evidenceIds?.length) return undefined;
  const social = (p.social ?? []).filter((s) => /^https:\/\/([a-z0-9-]+\.)*(facebook|instagram|linkedin|youtube|tiktok|x|twitter|pinterest)\.com\//i.test(s.url));
  return { ...p, social };
};

const sanitizeBusiness = (business: Business): Business => {
  const ratingObservation = buildRatingObservation(business);
  const websiteStatus = getWebsiteStatus(business);

  return {
    ...business,
    rating: ratingObservation?.ratingValue ?? null,
    reviews: ratingObservation?.reviewCount ?? null,
    ratingObservation: ratingObservation ?? undefined,
    claimed: undefined,
    verified: undefined,
    verification: business.verification?.evidenceIds?.length
      ? business.verification
      : undefined,
    website: websiteStatus === "confirmed" ? business.website : null,
    websiteStatus,
    profile: publishableProfile(business),
  };
};

const duplicateKeys = (businesses: Business[]): Set<string> => {
  const groups = new Map<string, number>();
  for (const business of businesses) {
    const slugKey = `slug:${normalize(business.slug || business.title)}`;
    groups.set(slugKey, (groups.get(slugKey) ?? 0) + 1);

    const identityParts = [
      normalize(business.title),
      normalize(business.phone),
      normalize(business.address),
    ];
    if (identityParts.every(Boolean)) {
      const identityKey = `identity:${identityParts.join("|")}`;
      groups.set(identityKey, (groups.get(identityKey) ?? 0) + 1);
    }
  }
  return new Set(
    [...groups.entries()].filter(([, count]) => count > 1).map(([key]) => key),
  );
};

export const prepareBusinessesForPublication = (
  businesses: Business[],
): Business[] => {
  // A same-name business in another state is not this listing. Blocked URLs 301 to their
  // city/industry page (scripts/audit-oregon-location.mjs --redirects). Filtered before the
  // duplicate check so an out-of-state twin cannot knock out the Oregon record.
  const inOregon = businesses.filter((business) => oregonLocation(business).publish);
  const blockedKeys = duplicateKeys(inOregon);

  return inOregon
    .filter((business) => {
      const slugKey = `slug:${normalize(business.slug || business.title)}`;
      const identityKey = `identity:${[
        normalize(business.title),
        normalize(business.phone),
        normalize(business.address),
      ].join("|")}`;
      return !blockedKeys.has(slugKey) && !blockedKeys.has(identityKey);
    })
    .map(sanitizeBusiness);
};

export const hasPublishableRating = (
  business: Business,
): business is Business & {
  rating: number;
  reviews: number;
  ratingObservation: RatingObservation;
} =>
  typeof business.rating === "number" &&
  typeof business.reviews === "number" &&
  business.ratingObservation != null;
