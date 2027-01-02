import type { ListingsFile } from '../contracts/listings-file';
import listings from '../generated/listings.json';
import { createDirectory } from './directory';

/** Checked against its contract when it is generated, so it is not checked again at startup. */
export const directory = createDirectory(listings as unknown as ListingsFile);
