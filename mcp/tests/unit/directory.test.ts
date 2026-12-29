import { describe, expect, test } from 'vitest';
import { ListingsFile, type Listing } from '../../src/contracts/listings-file';
import { directory as real } from '../../src/core';
import { createDirectory } from '../../src/core/directory';
import { byScore, score } from '../../src/core/order';
import { stem } from '../../src/core/search';
import generated from '../../src/generated/listings.json';

const make = (slug: string, extra: Partial<Listing> = {}): Listing =>
  ({ id: `bend/automotive/${slug}`, city: 'bend', industry: 'automotive', name: slug, ...extra });
const small = (listings: Listing[]) => createDirectory({
  cities: [{ slug: 'bend', name: 'Bend', region: 'Central Oregon' }, { slug: 'salem', name: 'Salem', region: 'Willamette Valley' }],
  industries: [{ slug: 'automotive', name: 'Automotive' }], listings,
});

describe('generated listings', () => {
  const file = ListingsFile.parse(generated);
  test('ids are unique and match city and industry', () => {
    expect(new Set(file.listings.map((l) => l.id)).size).toBe(file.listings.length);
    for (const l of file.listings) expect(l.id.startsWith(`${l.city}/${l.industry}/`)).toBe(true);
  });
  test('are in public order, unrated last', () => {
    const rated = file.listings.map((l) => (l.rating ? { rating: l.rating[0], reviews: l.rating[1] } : null));
    for (let i = 1; i < rated.length; i++) expect(byScore(rated[i - 1], rated[i])).toBeLessThanOrEqual(0);
  });
  test('a field outside the contract, such as a paid plan, is refused', () => {
    const bad = { ...file, listings: [{ ...file.listings[0], tier: 'premium' }] };
    expect(ListingsFile.safeParse(bad).success).toBe(false);
  });
  test('raw claim, email and map fields are not carried', () => {
    expect(JSON.stringify(generated)).not.toMatch(/"(claimed|verified|email|googleUrl|evidenceIds|profile)"/);
  });
});

test('score favors a long record over one perfect review', () => {
  expect(score({ rating: 4.8, reviews: 200 })).toBeGreaterThan(score({ rating: 5, reviews: 1 }));
});

test('stems plurals without breaking short words', () => {
  expect(['bakeries', 'churches', 'roofers', 'gyms', 'spa', 'glass'].map(stem)).toEqual(['bakery', 'church', 'roofer', 'gym', 'spa', 'glass']);
});

describe('find', () => {
  test('a trade uses the site’s own selection, so supply stores are left out', () => {
    const { results } = real.find({ query: 'plumbers', region: 'Willamette Valley', limit: 10 });
    expect(results).toHaveLength(10);
    for (const b of results) expect(b.category).toMatch(/^Plumb(er|ing service)$/);
  });
  test('short words match whole words only', () => {
    const d = small([make('a', { name: 'Space Heaters' }), make('b', { name: 'Day Spa' })]);
    expect(d.find({ query: 'spa' }).results.map((b) => b.id)).toEqual(['bend/automotive/b']);
  });
  test('one business listed under two cities counts once', () => {
    const same = { name: 'Lohner', phone: '(541) 555-0100', address: '1 A St' };
    const d = small([make('x', same), { ...make('x', same), id: 'salem/automotive/x', city: 'salem' }]);
    expect(d.find({ query: 'lohner' }).totalMatched).toBe(1);
    expect(d.find({ city: 'Salem' }).totalMatched).toBe(1);
  });
  test('businesses that share a name but have no address are kept apart', () => {
    const d = small([make('x', { name: 'Same' }), make('y', { name: 'Same' })]);
    expect(d.find({ query: 'same' }).totalMatched).toBe(2);
  });
  test('nothing is guessed when nothing matches', () => {
    expect(real.find({ city: 'Bend', query: 'zeppelin repair' })).toMatchObject({ totalMatched: 0, results: [] });
  });
  test('one region phrase can cover several regions', () => {
    expect(real.snapshot({ region: 'southern oregon' })).toMatchObject({
      place: { label: 'Southern Oregon' }, cities: ['Ashland', 'Grants Pass', 'Klamath Falls', 'Medford', 'Roseburg'],
    });
  });
  test('place mistakes name the places covered', () => {
    expect(() => real.find({ city: 'Medferd' })).toThrow(/Did you mean Medford\?/);
    expect(() => real.find({ city: 'Gresham' })).toThrow(/Cities covered: Albany/);
    expect(() => real.find({ region: 'Coast' })).toThrow(/Regions covered/);
  });
});
