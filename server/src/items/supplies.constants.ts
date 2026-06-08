/** Classification name for consumables (office supplies). Case-insensitive match in queries. */
export const SUPPLIES_CLASSIFICATION_NAME = 'Supplies';

/** Must match client `SUPPLIES_LOW_STOCK_THRESHOLD` (client/src/lib/supplies.ts). */
export const SUPPLIES_LOW_STOCK_THRESHOLD = 5;

export function isSuppliesClassificationName(name: string): boolean {
  return name.trim().toLowerCase() === SUPPLIES_CLASSIFICATION_NAME.toLowerCase();
}
