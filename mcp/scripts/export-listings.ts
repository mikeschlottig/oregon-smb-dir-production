/**
 * Reads listings the way every page of the site does, through getBusinesses() and so through
 * src/data/publication-gates.ts, and returns the compact file the MCP server searches.
 * Bundled and run by build-listings.mjs. "@/" is the site's src folder. Any problem fails the build.
 */
import { getBusinesses, getBusinessPathSlug, type Business, type VerificationStatus } from '@/data/businesses';
import { cities } from '@/data/cities';
import { industries } from '@/data/industries';
import { getServiceCategoryBySlug } from '@/data/serviceCategories';
import { qualifyBusinessForService } from '@/data/serviceSelectionPolicies';
import { SITE_URL } from '@/lib/markdown';
import { formatPhone } from '@/lib/phone';
import { INDUSTRIES } from '../src/contracts/directory';
import { ListingsFile, SERVICES, type Listing } from '../src/contracts/listings-file';
import { SITE } from '../src/core/directory';
import { byScore } from '../src/core/order';

const problems: string[] = [];
const same = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();
if (!same(INDUSTRIES, industries.map((i) => i.slug))) problems.push('INDUSTRIES in src/contracts/directory.ts does not match src/data/industries.ts');
if (SITE !== SITE_URL) problems.push('SITE in src/core/directory.ts does not match SITE_URL in src/lib/markdown.ts');

const services = SERVICES.map((slug) => {
  const category = getServiceCategoryBySlug(slug);
  if (!category) problems.push(`Service "${slug}" is not in src/data/serviceCategories.ts`);
  return { slug, category: category! };
});
if (problems.length) throw new Error(problems.join('\n'));

/** What was checked, in plain words. Listing pages use the same groups. A pending claim is not evidence, so it has no label. */
const LABELS: Record<VerificationStatus['status'], string | null> = {
  source_observed: null,
  owner_claim_pending: null,
  directory_reviewed: 'Contact details checked by the directory',
  contact_details_checked: 'Contact details checked by the directory',
  owner_claimed: 'Claimed by the owner, contact details checked by the directory',
  owner_identity_verified: 'Claimed by the owner, contact details checked by the directory',
  license_verified: 'License and contact details checked by the directory',
  disputed: 'Listing details are disputed',
  temporarily_closed: 'Reported temporarily closed',
  permanently_closed: 'Reported permanently closed',
};

/** The site dates everything in Pacific time (src/lib/rating-display.ts). en-CA prints YYYY-MM-DD. */
const pacificDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
const day = (iso: string) => pacificDay.format(new Date(iso));
const tidy = (text?: string | null) => text?.replace(/\s+/g, ' ').trim() || undefined;

function listing(city: string, industry: Listing['industry'], b: Business): Listing {
  const label = b.verification && LABELS[b.verification.status];
  const qualified = services.filter((s) => s.category.industrySlug === industry && qualifyBusinessForService(b, s.category)).map((s) => s.slug);
  return {
    id: `${city}/${industry}/${getBusinessPathSlug(city, industry, b)}`,
    city, industry, name: tidy(b.title)!, category: tidy(b.category), address: tidy(b.address),
    phone: b.phone ? tidy(formatPhone(b.phone)) : undefined,
    website: b.websiteStatus === 'confirmed' && b.website ? b.website : undefined,
    rating: b.ratingObservation ? [b.ratingObservation.ratingValue, b.ratingObservation.reviewCount, day(b.ratingObservation.observedAt)] : undefined,
    verification: label ? { label, checkedOn: day(b.verification!.verifiedAt) } : undefined,
    services: qualified.length ? qualified : undefined,
  };
}

const rated = (l: Listing) => (l.rating ? { rating: l.rating[0], reviews: l.rating[1] } : null);
const file = {
  cities: cities.map(({ slug, name, region }) => ({ slug, name, region })),
  industries: industries.map(({ slug, name }) => ({ slug: slug as Listing['industry'], name })),
  listings: cities.flatMap((c) => industries.flatMap((i) =>
    getBusinesses(c.slug, i.slug).map((b) => listing(c.slug, i.slug as Listing['industry'], b))))
    .sort((a, b) => byScore(rated(a), rated(b)) || (a.id < b.id ? -1 : 1)),
};

const ids = new Set<string>();
for (const { id } of file.listings) {
  if (ids.has(id)) problems.push(`Repeated id: ${id}`);
  ids.add(id);
}
const checked = ListingsFile.safeParse(file);
if (!checked.success) problems.push(...checked.error.issues.slice(0, 20).map((i) => `${i.path.join('.')}: ${i.message}`));
if (file.listings.length === 0) problems.push('No listings');
if (problems.length) throw new Error(problems.join('\n'));

export default file;
