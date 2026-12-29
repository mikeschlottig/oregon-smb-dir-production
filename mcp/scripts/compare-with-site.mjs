/**
 * Compares every generated listing with the site's own /index.json, field by field.
 * Usage: node scripts/compare-with-site.mjs [file or URL]   (default: the live site)
 */
import { readFile } from 'node:fs/promises';

const source = process.argv[2] ?? 'https://oregonsmbdirectory.com/index.json';
const site = source.startsWith('http') ? await (await fetch(source)).json() : JSON.parse(await readFile(source, 'utf8'));
const ours = JSON.parse(await readFile(new URL('../src/generated/listings.json', import.meta.url), 'utf8'));

const digits = (phone) => phone?.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '') || null;
const tidy = (text) => text?.replace(/\s+/g, ' ').trim() || null;
const cityName = new Map(ours.cities.map((c) => [c.slug, c.name]));
const industryName = new Map(ours.industries.map((i) => [i.slug, i.name]));
const pacific = (iso) => iso && new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

const theirs = new Map(site.listings.map((l) => [l.url, [
  tidy(l.name), l.city, l.industry, tidy(l.category), tidy(l.address), digits(l.phone), l.website, l.googleRating, l.googleReviews, pacific(l.ratingAsOf)]]));
const differences = [];
for (const l of ours.listings) {
  const url = `https://oregonsmbdirectory.com/city/${l.id}/`;
  const mine = JSON.stringify([l.name, cityName.get(l.city), industryName.get(l.industry), l.category ?? null, l.address ?? null,
    digits(l.phone), l.website ?? null, l.rating?.[0] ?? null, l.rating?.[1] ?? null, l.rating?.[2] ?? null]);
  const site = JSON.stringify(theirs.get(url));
  if (mine !== site) differences.push(`${url}\n  here ${mine}\n  site ${site}`);
  theirs.delete(url);
}
for (const url of theirs.keys()) differences.push(`${url}\n  only on the site`);
console.log(`${ours.listings.length} listings compared with ${source}: ${differences.length} differences`);
if (differences.length) { console.log(differences.slice(0, 20).join('\n')); process.exit(1); }
