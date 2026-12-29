/** Data contracts for the MCP tools and cards. Types are inferred, never handwritten. */
import { z } from 'zod';

export const MAX_RESULTS = 10;
export const MAX_COMPARE = 3;

/** The site's industry slugs (src/data/industries.ts). scripts/export-listings.ts fails the build if they differ. */
export const INDUSTRIES = [
  'automotive', 'beauty-personal-care', 'business-professional-services', 'construction-home-services',
  'food-dining', 'health-medical', 'health-wellness', 'legal-services', 'real-estate', 'retail-shopping',
  'sports-fitness', 'travel-hospitality',
] as const;
export const Industry = z.enum(INDUSTRIES);

const City = z.string().trim().min(1).max(60).describe('Oregon city name, for example "Bend"');
const Region = z.string().trim().min(1).max(60).describe('Oregon region, for example "Willamette Valley", "Southern Oregon" or "Portland Metro"');

export const FindInput = z.object({
  city: City.optional(),
  region: Region.optional(),
  industry: Industry.optional().describe('Broad industry. Prefer query for a specific trade'),
  query: z.string().trim().min(1).max(80).optional().describe('Type of business ("plumber", "bakery") or a business name'),
  limit: z.number().int().min(1).max(MAX_RESULTS).default(5),
}).strict()
  .refine((v) => v.city || v.region || v.industry || v.query, { message: 'Send a city, region, industry or query' })
  .refine((v) => !(v.city && v.region), { message: 'Send a city or a region, not both' });

/** city/industry/slug, the same three parts as the listing's page address. A slug alone is not unique. */
export const ListingId = z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/).max(200)
  .describe('The id from find_businesses results, for example "bend/automotive/some-shop"');
export const GetInput = z.object({ id: ListingId }).strict();
export const CompareInput = z.object({
  ids: z.array(ListingId).min(2).max(MAX_COMPARE).describe('Two or three ids from find_businesses'),
}).strict();
export const SnapshotInput = z.object({ city: City.optional(), region: Region.optional() }).strict()
  .refine((v) => Boolean(v.city) !== Boolean(v.region), { message: 'Send a city or a region' });

export const Verification = z.object({
  label: z.string().describe('What the directory checked. Quote it; do not widen it to "verified business"'),
  checkedOn: z.string().describe('Date, YYYY-MM-DD'),
});

export const Business = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string().nullable(),
  industry: z.string(),
  listedCity: z.string().describe('City the business is listed under. Its address can be in another town'),
  region: z.string(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  website: z.string().nullable().describe('Only when the directory confirmed it'),
  googleRating: z.number().nullable(),
  googleReviews: z.number().int().nullable(),
  ratingAsOf: z.string().nullable().describe('Date the Google rating was read, YYYY-MM-DD'),
  verification: Verification.nullable(),
  profileUrl: z.string(),
});

export const Place = z.object({ kind: z.enum(['city', 'region', 'statewide']), label: z.string() });

export const FindResult = z.object({
  results: z.array(Business),
  totalMatched: z.number().int(),
  place: Place,
  pageUrl: z.string().nullable().describe('The matching list on the website, when there is one'),
  orderNote: z.string(),
});

export const CompareResult = z.object({
  businesses: z.array(Business),
  notFound: z.array(z.string()),
});

export const CitySnapshot = z.object({
  place: Place,
  cities: z.array(z.string()),
  totalListings: z.number().int(),
  byIndustry: z.array(z.object({ industry: z.string(), slug: Industry, listings: z.number().int() })),
  pageUrl: z.string().nullable(),
});

export type Industry = z.infer<typeof Industry>;
export type FindInput = z.input<typeof FindInput>;
export type Business = z.infer<typeof Business>;
export type Place = z.infer<typeof Place>;
export type FindResult = z.infer<typeof FindResult>;
export type CompareResult = z.infer<typeof CompareResult>;
export type CitySnapshot = z.infer<typeof CitySnapshot>;
