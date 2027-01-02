import type { Client } from '@modelcontextprotocol/client';
import { expect, test } from '@playwright/test';
import { Business, CitySnapshot, CompareResult, FindResult, type FindInput } from '../../src/contracts/directory';
import type { Listing } from '../../src/contracts/listings-file';
import file from '../../src/generated/listings.json' with { type: 'json' };
import { connect } from './mcp-client';

const listings = file.listings as unknown as Listing[];
let client: Client;
test.beforeAll(async ({}, info) => { client = await connect(info.project.use.baseURL!); });
test.afterAll(() => client.close());

const call = (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
const textOf = (r: Awaited<ReturnType<typeof call>>) => r.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n');

/** 20 fixed questions. `of` says which listings are right answers, written without using the server's own search. */
const is = (...categories: string[]) => (l: Listing) => categories.includes(l.category ?? '');
const named = (pattern: RegExp) => (l: Listing) => pattern.test(l.name);
const QUESTIONS: [FindInput, string[], (l: Listing) => boolean][] = [
  [{ city: 'Bend', industry: 'automotive' }, ['bend'], (l) => l.industry === 'automotive'],
  [{ city: 'Portland, OR', industry: 'legal-services', limit: 10 }, ['portland'], (l) => l.industry === 'legal-services'],
  [{ city: 'Medford' }, ['medford'], () => true],
  [{ city: 'Salem', query: 'plumber' }, ['salem'], is('Plumber', 'Plumbing service')],
  [{ city: 'Eugene', query: 'roofers' }, ['eugene'], is('Roofing contractor', 'Roofing service')],
  [{ city: 'Roseburg', query: 'electrician' }, ['roseburg'], is('Electrician', 'Electrical installation service')],
  [{ city: 'Albany', query: 'chiropractors' }, ['albany'], (l) => /chiropract/i.test(`${l.name} ${l.category}`)],
  [{ city: 'Corvallis', query: 'dentist', limit: 10 }, ['corvallis'], (l) => /\bdentist/i.test(`${l.name} ${l.category}`)],
  [{ city: 'Ashland', query: 'hotels' }, ['ashland'], (l) => /\bhotels?\b/i.test(`${l.name} ${l.category}`)],
  [{ city: 'grants pass', query: 'cannabis store' }, ['grants-pass'], (l) => /cannabis/i.test(`${l.name} ${l.category}`) && /\bstore/i.test(`${l.name} ${l.category}`)],
  [{ city: 'Klamath Falls', query: 'gym' }, ['klamath-falls'], (l) => /\bgyms?\b/i.test(`${l.name} ${l.category}`)],
  [{ city: 'Springfield', query: 'bakeries' }, ['springfield'], (l) => /\bbaker(y|ies)\b/i.test(`${l.name} ${l.category}`)],
  [{ region: 'Willamette Valley', query: 'plumbing', limit: 10 }, ['albany', 'corvallis', 'eugene', 'salem', 'springfield'], is('Plumber', 'Plumbing service')],
  [{ region: 'Southern Oregon', query: 'acupuncturist' }, ['ashland', 'grants-pass', 'klamath-falls', 'medford', 'roseburg'], (l) => /acupuncturist/i.test(`${l.name} ${l.category}`)],
  [{ region: 'Central Oregon', industry: 'real-estate' }, ['bend'], (l) => l.industry === 'real-estate'],
  [{ region: 'Portland Metro', query: 'mechanic' }, ['portland'], is('Auto repair shop', 'Auto body shop', 'Auto electrical service', 'Brake shop', 'Transmission shop')],
  [{ query: 'Deschutes Plumbing Company' }, [], named(/^Deschutes Plumbing/)],
  [{ query: 'Valley Roof Care' }, [], named(/^Valley Roof Care$/)],
  [{ query: 'Summit Dermatology', city: 'Medford' }, ['medford'], named(/Summit Dermatology/)],
  [{ city: 'Bend', query: 'zeppelin repair' }, ['bend'], () => false],
];

for (const [i, [question, cities, right]] of QUESTIONS.entries()) {
  test(`question ${i + 1}: ${JSON.stringify(question)}`, async () => {
    const answer = await call('find_businesses', question);
    const r = FindResult.strict().parse(answer.structuredContent);
    const expected = listings.filter((l) => (cities.length === 0 || cities.includes(l.city)) && right(l));
    const distinct = new Set(expected.map((l) => (l.phone && l.address ? `${l.name}|${l.phone}|${l.address}`.toLowerCase() : l.id)));
    expect(r.totalMatched).toBe(distinct.size);
    expect(r.results.map((b) => b.id)).toEqual(expected.slice(0, r.results.length).map((l) => l.id));
    expect(r.results.length).toBe(Math.min(question.limit ?? 5, distinct.size));
    if (i < QUESTIONS.length - 1) expect(r.results.length).toBeGreaterThan(0);
    for (const b of r.results) {
      expect(b.profileUrl).toBe(`https://oregonsmbdirectory.com/city/${b.id}/`);
      expect(textOf(answer)).toContain(b.name); // assistants without cards still get everything
    }
  });
}

test('lists four read-only tools with schemas, and honest instructions', async () => {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(['compare_businesses', 'find_businesses', 'get_business', 'get_city_snapshot']);
  for (const tool of tools) {
    expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(tool.outputSchema?.type).toBe('object');
  }
  expect(client.getInstructions()).toMatch(/cannot pay for placement/);
  expect(client.getInstructions()).toMatch(/do not say it is located in that city/);
});

test('get, compare and snapshot return valid results', async () => {
  const id = 'corvallis/construction-home-services/valley-roof-care';
  const one = Business.strict().parse((await call('get_business', { id })).structuredContent);
  expect(one).toMatchObject({ website: 'https://valleyroofcare.com/', ratingAsOf: '2026-07-26', verification: { label: expect.stringMatching(/^Claimed by the owner/) } });
  const other = listings[0].id;
  const compared = CompareResult.strict().parse((await call('compare_businesses', { ids: [id, other, 'bend/automotive/gone'] })).structuredContent);
  expect(compared.businesses.map((b) => b.id)).toEqual([id, other]);
  expect(compared.notFound).toEqual(['bend/automotive/gone']);
  const bend = CitySnapshot.strict().parse((await call('get_city_snapshot', { city: 'bend' })).structuredContent);
  expect(bend.totalListings).toBe(listings.filter((l) => l.city === 'bend').length);
  expect(bend.byIndustry.reduce((sum, i) => sum + i.listings, 0)).toBe(bend.totalListings);
});

test('mistakes come back as helpful errors', async () => {
  const typo = await call('get_city_snapshot', { city: 'Medferd' });
  expect(typo.isError).toBe(true);
  expect(textOf(typo)).toContain('Did you mean Medford?');
  expect((await call('get_business', { id: 'bend/automotive/nobody' })).isError).toBe(true);
  for (const bad of [{}, { city: 'Bend', limit: 500 }, { city: 'Bend', region: 'Central Oregon' }, { city: 'Bend', tier: 'pro' }, { industry: 'plumbing' }]) {
    const outcome = await call('find_businesses', bad).then((r) => Boolean(r.isError), () => true);
    expect(outcome, JSON.stringify(bad)).toBe(true);
  }
});

test('the trailing-slash address works, other websites are refused, and people get a note', async ({ request, baseURL }) => {
  const other = await connect(baseURL!, '/mcp/');
  expect((await other.listTools()).tools).toHaveLength(4);
  await other.close();
  const refused = await request.post('/mcp', {
    headers: { Origin: 'https://evil.example', Accept: 'application/json, text/event-stream' },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
  });
  expect(refused.status()).toBe(403);
  expect(await (await request.get('/mcp', { headers: { Accept: 'text/html' } })).text()).toContain('read-only MCP server');
  expect((await request.get('/admin')).status()).toBe(404);
});

test('cards are one self-contained file', async () => {
  const { contents } = await client.readResource({ uri: 'ui://oregonsmbdirectory/cards.html' });
  expect(contents[0].mimeType).toBe('text/html;profile=mcp-app');
  const html = 'text' in contents[0] ? contents[0].text : '';
  expect(html).not.toMatch(/<(script|link|img)[^>]+(src|href)=/);
});
