/** Turns what a person typed into a test for one listing. */
import type { Listing, Service } from '../contracts/listings-file';

export const normalize = (text: string): string =>
  text.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

const FILLER = new Set(['a', 'an', 'and', 'the', 'in', 'near', 'me', 'for', 'of', 'best', 'top', 'good', 'local', 'service', 'services', 'food', 'company', 'companies', 'business', 'businesses', 'oregon']);

/** Good enough for trades and shops: "bakeries" and "bakery", "churches" and "church", "roofers" and "roofer". */
export const stem = (word: string): string =>
  word.length < 4 || word.endsWith('ss') ? word
    : word.replace(/ies$/, 'y').replace(/(ch|sh|x|ss)es$/, '$1').replace(/s$/, '');

const words = (text: string): string[] => normalize(text).split(' ').filter(Boolean);
const keyWords = (text: string): string[] => {
  const all = words(text);
  const useful = all.filter((w) => !FILLER.has(w));
  return (useful.length ? useful : all).map(stem);
};

/** For these trades the answer is the same selection the site's /services/ pages show. */
const SERVICE_WORDS: Record<Service, string[]> = {
  roofing: ['roof', 'roofing', 'roofer', 'roofing contractor', 'roof repair', 'roofing repair'],
  electrical: ['electrician', 'electrical', 'electrical contractor'],
  plumbing: ['plumber', 'plumbing', 'plumbing contractor'],
  hvac: ['hvac', 'hvac contractor', 'heating', 'cooling', 'heating cooling', 'air conditioning', 'furnace', 'furnace repair', 'ac repair', 'air conditioning repair'],
  'auto-repair': ['auto repair', 'car repair', 'auto repair shop', 'mechanic', 'auto mechanic', 'car mechanic', 'auto shop'],
};
const serviceFor = new Map(Object.entries(SERVICE_WORDS)
  .flatMap(([service, terms]) => terms.map((t) => [keyWords(t).join(' '), service as Service])));

/** Everyday words and the words Google categories use for the same thing. */
const SAME: string[][] = [
  ['lawyer', 'attorney', 'law firm'],
  ['landscaping', 'landscaper', 'landscape designer'],
  ['doctor', 'physician'],
  ['realtor', 'real estate agent'],
  ['cafe', 'coffee shop'],
  ['vet', 'veterinarian'],
  ['dispensary', 'cannabis store'],
  ['barber', 'barber shop'],
  ['masseuse', 'massage therapist'],
  ['accountant', 'accounting', 'cpa'],
  ['pub', 'bar'],
  ['web designer', 'website designer'],
  ['web design', 'website designer'],
  ['garage', 'auto repair shop'],
];

function alternatives(key: string[]): string[][] {
  const phrase = key.join(' ');
  const found = [key];
  for (const group of SAME) {
    const stems = group.map((g) => keyWords(g).join(' '));
    for (const from of stems) {
      if (!` ${phrase} `.includes(` ${from} `)) continue;
      for (const to of stems) if (to !== from) found.push(` ${phrase} `.replace(` ${from} `, ` ${to} `).trim().split(' '));
    }
  }
  return found;
}

/** Longer words also match as a beginning ("chiropract"), short ones must match whole ("spa" is not "space"). */
const hit = (have: string[], want: string) => have.some((w) => w === want || (want.length >= 6 && w.startsWith(want)));

export interface Searchable { words: string[]; services: Service[]; }
export const searchable = (l: Listing): Searchable =>
  ({ words: words(`${l.name} ${l.category ?? ''}`).map(stem), services: l.services ?? [] });

export function matcher(query: string): (s: Searchable) => boolean {
  const key = keyWords(query);
  if (key.length === 0) return () => false;
  const service = serviceFor.get(key.join(' '));
  if (service) return (s) => s.services.includes(service);
  const options = alternatives(key);
  return (s) => options.some((option) => option.every((want) => hit(s.words, want)));
}

/** Levenshtein distance, for "did you mean" on city names. */
export function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}
