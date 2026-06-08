/** Must match server `SUPPLIES_CLASSIFICATION_NAME` (items/supplies.constants.ts). */
export const SUPPLIES_CLASSIFICATION_NAME = "Supplies"

export function isSuppliesClassificationName(name: string | undefined | null): boolean {
  if (!name) return false
  return name.trim().toLowerCase() === SUPPLIES_CLASSIFICATION_NAME.toLowerCase()
}

/** Default “low stock” threshold when quantity is above zero but at or below this value. */
export const SUPPLIES_LOW_STOCK_THRESHOLD = 5
