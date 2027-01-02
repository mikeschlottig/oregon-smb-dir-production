/** Wording shared by the cards and the MCP text, matching the site (src/lib/rating-display.ts). No browser code here. */
import type { Business, FindResult } from '../contracts/directory';

/** "2026-07-26" as "Jul 26, 2026" */
export const dateLabel = (day: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export const ratingLabel = (b: Business): string =>
  b.googleRating === null ? 'No rating listed'
    : `${b.googleRating.toFixed(1)} ★ Google rating · ${count(b.googleReviews ?? 0, 'review', 'reviews')}`;

/** One dated line for a list. Ratings are read on different days, so a mixed list shows the range. */
export function ratingsAsOf(list: Business[]): string | null {
  const days = [...new Set(list.map((b) => b.ratingAsOf).filter((d) => d !== null))].sort();
  if (days.length === 0) return null;
  const first = dateLabel(days[0]);
  return `Google ratings and review counts as of ${days.length === 1 ? first : `${first} to ${dateLabel(days.at(-1)!)}`}.`;
}

export const verificationLabel = (b: Business): string | null =>
  b.verification && `${b.verification.label} (${dateLabel(b.verification.checkedOn)})`;

export function resultHeading(r: FindResult): string {
  if (r.totalMatched === 0) return `No listings matched ${where(r)}.`;
  const showing = r.results.length < r.totalMatched ? `, showing ${r.results.length}` : '';
  return `${count(r.totalMatched, 'business', 'businesses')} listed ${where(r)}${showing}`;
}
const where = (r: FindResult) => (r.place.kind === 'statewide' ? 'in the Oregon directory' : `under ${r.place.label}`);
