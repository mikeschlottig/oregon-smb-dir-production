/** Shape of src/generated/listings.json. scripts/export-listings.ts writes it and only src/core reads it.
    Every object is strict, so a field that is not named here fails the build instead of reaching assistants. */
import { z } from 'zod';
import { Industry, ListingId, Verification } from './directory';

/** The services the site selects with its own rules (src/data/serviceSelectionPolicies.ts). */
export const SERVICES = ['roofing', 'electrical', 'plumbing', 'hvac', 'auto-repair'] as const;
export const Service = z.enum(SERVICES);

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Text = z.string().min(1).refine((s) => s === s.trim(), 'has outer spaces');

export const Listing = z.object({
  id: ListingId,
  city: z.string(),
  industry: Industry,
  name: Text,
  category: Text.optional(),
  address: Text.optional(),
  phone: Text.optional(),
  website: z.string().regex(/^https?:\/\//).optional(),
  /** [Google rating, review count, date read] */
  rating: z.tuple([z.number().min(0).max(5), z.number().int().min(0), Day]).optional(),
  verification: Verification.strict().optional(),
  services: z.array(Service).optional(),
}).strict();

export const ListingsFile = z.object({
  cities: z.array(z.object({ slug: z.string(), name: Text, region: Text }).strict()),
  industries: z.array(z.object({ slug: Industry, name: Text }).strict()),
  /** Already in public order. See src/core/order.ts. */
  listings: z.array(Listing),
}).strict();

export type Service = z.infer<typeof Service>;
export type Listing = z.infer<typeof Listing>;
export type ListingsFile = z.infer<typeof ListingsFile>;
