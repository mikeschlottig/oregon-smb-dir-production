import type { Business } from '../contracts/directory';
import { listingLink } from './business-card';
import { el, telHref, webUrl } from './dom';
import { ratingLabel, verificationLabel } from './labels';

const phone = (b: Business) => b.phone
  ? el('a', { href: telHref(b.phone), 'aria-label': `${b.phone}, call ${b.name}` }, b.phone) : 'Not listed';
const website = (b: Business) => {
  const href = webUrl(b.website);
  return href ? el('a', { href, 'aria-label': `Visit website of ${b.name}` }, 'Visit website') : 'Not confirmed';
};

const ROWS: [string, (b: Business) => Node | string][] = [
  ['Rating', ratingLabel],
  ['Phone', phone],
  ['Type', (b) => b.category ?? b.industry],
  ['Listed under', (b) => b.listedCity],
  ['Address', (b) => b.address ?? 'Not listed'],
  ['Website', website],
  ['Checked by the directory', (b) => verificationLabel(b) ?? 'Not checked'],
];

/** Each row label spans the table, so three businesses fit a phone without sideways scrolling. */
export function compareTable(businesses: Business[]): HTMLElement {
  return el('table', { class: 'compare' },
    el('caption', { class: 'sr-only' }, 'Businesses side by side'),
    el('thead', {}, el('tr', {}, ...businesses.map((b) => el('th', { scope: 'col' }, listingLink(b))))),
    ...ROWS.map(([label, cell]) => el('tbody', {},
      el('tr', {}, el('th', { scope: 'rowgroup', colspan: String(businesses.length), class: 'row-label' }, label)),
      el('tr', {}, ...businesses.map((b) => el('td', {}, cell(b)))))));
}
