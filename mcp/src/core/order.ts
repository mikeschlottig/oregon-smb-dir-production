/** The only place result order is decided. The site's editorial policy says payment does not purchase a ranking,
    so this takes a rating and a review count and nothing else. Do not add plan, tier or sponsor fields here. */
export interface Rated { rating: number; reviews: number; }

/** Five 3-star reviews are added to every business, so one 5-star review does not beat a long record. */
const PRIOR_REVIEWS = 5;
const PRIOR_RATING = 3;

export const score = ({ rating, reviews }: Rated): number =>
  (reviews * rating + PRIOR_REVIEWS * PRIOR_RATING) / (reviews + PRIOR_REVIEWS);

/** Best first, unrated last. Ties go to more reviews; the caller breaks what is left by id. */
export function byScore(a: Rated | null, b: Rated | null): number {
  if (!a || !b) return Number(!a) - Number(!b);
  return score(b) - score(a) || b.reviews - a.reviews;
}

export const ORDER_NOTE = 'Ordered by Google rating, adjusted for the number of reviews. Unrated businesses come last. Businesses cannot pay for placement.';
