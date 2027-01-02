import type { Business } from '../contracts/directory';
import { el, telHref, webUrl } from './dom';
import { ratingLabel, verificationLabel } from './labels';

export const listingLink = (b: Business) => el('a', { href: webUrl(b.profileUrl) }, b.name);

/** One main button (Call) and at most one other, passed in as `action`. */
export function businessCard(b: Business, action?: HTMLElement): HTMLElement {
  const checked = verificationLabel(b);
  return el('article', { class: 'card' },
    el('h3', {}, listingLink(b)),
    el('p', {}, [b.category, `Listed under ${b.listedCity}`].filter(Boolean).join(' · ')),
    el('p', { class: 'rating' }, ratingLabel(b)),
    checked && el('p', { class: 'checked' }, checked),
    (b.phone || action) && el('div', { class: 'actions' },
      b.phone && el('a', { class: 'btn btn--primary', href: telHref(b.phone), 'aria-label': `Call ${b.phone}, ${b.name}` }, `Call ${b.phone}`),
      action));
}
