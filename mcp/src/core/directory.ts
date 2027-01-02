/** Directory lookups. No Cloudflare or MCP imports, and no knowledge of where the data came from:
    a later D1 loader only has to return the same ListingsFile. */
import { FindInput, type Business, type CitySnapshot, type CompareResult, type FindResult, type Place } from '../contracts/directory';
import type { Listing, ListingsFile } from '../contracts/listings-file';
import { ORDER_NOTE } from './order';
import { editDistance, matcher, normalize, searchable } from './search';

export const SITE = 'https://oregonsmbdirectory.com';

/** Thrown for a mistake the assistant can fix. The message is shown to it. */
export class LookupProblem extends Error {}

const placeKey = (text: string) => normalize(text).replace(/^(city of|the) /, '').replace(/ (or|oregon)$/, '');

export function createDirectory(data: ListingsFile) {
  const { cities, industries, listings } = data;
  const byId = new Map(listings.map((l) => [l.id, l]));
  const cityBySlug = new Map(cities.map((c) => [c.slug, c]));
  const industryName = new Map(industries.map((i) => [i.slug, i.name]));
  const index = listings.map(searchable);
  const regions = [...new Set(cities.map((c) => c.region))];

  function business(l: Listing): Business {
    const city = cityBySlug.get(l.city)!;
    return {
      id: l.id, name: l.name, category: l.category ?? null, industry: industryName.get(l.industry)!,
      listedCity: city.name, region: city.region, address: l.address ?? null, phone: l.phone ?? null,
      website: l.website ?? null,
      googleRating: l.rating?.[0] ?? null, googleReviews: l.rating?.[1] ?? null, ratingAsOf: l.rating?.[2] ?? null,
      verification: l.verification ?? null, profileUrl: `${SITE}/city/${l.id}/`,
    };
  }

  function findCity(text: string) {
    const key = placeKey(text);
    const exact = cities.find((c) => placeKey(c.name) === key);
    if (exact) return exact;
    const [near] = cities.map((c) => ({ c, d: editDistance(key, placeKey(c.name)) }))
      .filter(({ d }) => d <= (key.length > 5 ? 2 : 1)).sort((a, b) => a.d - b.d);
    throw new LookupProblem(`"${text}" is not one of this directory's cities.${near ? ` Did you mean ${near.c.name}?` : ''} Cities covered: ${cities.map((c) => c.name).join(', ')}.`);
  }

  /** "Southern Oregon" is part of three region names, so one phrase can cover several. */
  function findRegion(text: string) {
    const key = normalize(text);
    const found = cities.filter((c) => ` ${normalize(c.region)} `.includes(` ${key} `));
    if (found.length === 0) throw new LookupProblem(`"${text}" is not one of this directory's regions. Regions covered: ${regions.join('; ')}.`);
    const names = [...new Set(found.map((c) => c.region))];
    return { cities: found, label: names.length === 1 ? names[0] : names[0].split(' · ').find((part) => normalize(part) === key) ?? text };
  }

  function resolve({ city, region }: { city?: string; region?: string }): { place: Place; slugs: Set<string>; citySlug: string | null } {
    if (city) {
      const c = findCity(city);
      return { place: { kind: 'city', label: c.name }, slugs: new Set([c.slug]), citySlug: c.slug };
    }
    if (region) {
      const r = findRegion(region);
      return { place: { kind: 'region', label: r.label }, slugs: new Set(r.cities.map((c) => c.slug)), citySlug: null };
    }
    return { place: { kind: 'statewide', label: 'Oregon' }, slugs: new Set(cities.map((c) => c.slug)), citySlug: null };
  }

  function find(input: FindInput): FindResult {
    const { limit, industry, query, ...where } = FindInput.parse(input);
    const { place, slugs, citySlug } = resolve(where);
    const matches = query ? matcher(query) : () => true;
    const seen = new Set<string>(); // a few businesses are listed under two cities or industries
    const found = listings.filter((l, i) => {
      if (!slugs.has(l.city) || (industry && l.industry !== industry) || !matches(index[i])) return false;
      const same = `${l.name}|${l.phone}|${l.address}`.toLowerCase();
      if (l.phone && l.address && seen.has(same)) return false;
      seen.add(same);
      return true;
    });
    return {
      results: found.slice(0, limit).map(business),
      totalMatched: found.length,
      place,
      pageUrl: citySlug && `${SITE}/city/${citySlug}/${industry ? `${industry}/` : ''}`,
      orderNote: ORDER_NOTE,
    };
  }

  function get(id: string): Business | undefined {
    const l = byId.get(id);
    return l && business(l);
  }

  function compare(ids: string[]): CompareResult {
    const unique = [...new Set(ids)];
    return {
      businesses: unique.map(get).filter((b) => b !== undefined),
      notFound: unique.filter((id) => !byId.has(id)),
    };
  }

  function snapshot(where: { city?: string; region?: string }): CitySnapshot {
    const { place, slugs, citySlug } = resolve(where);
    const here = listings.filter((l) => slugs.has(l.city));
    return {
      place,
      cities: cities.filter((c) => slugs.has(c.slug)).map((c) => c.name),
      totalListings: here.length,
      byIndustry: industries.map((i) => ({ industry: i.name, slug: i.slug, listings: here.filter((l) => l.industry === i.slug).length }))
        .sort((a, b) => b.listings - a.listings),
      pageUrl: citySlug && `${SITE}/city/${citySlug}/`,
    };
  }

  return { total: listings.length, cities: cities.map((c) => c.name), regions, find, get, compare, snapshot };
}

export type Directory = ReturnType<typeof createDirectory>;
