import { formatInTimeZone, toZonedTime } from "date-fns-tz"
import { formatDistanceToNow as _formatDistanceToNow } from "date-fns"

export const PH_TIMEZONE = "Asia/Manila"

/**
 * Format a date in Philippine Time (GMT+8).
 * Drop-in replacement for date-fns `format`.
 */
export function formatPH(date: Date | string | number, fmt: string): string {
  return formatInTimeZone(new Date(date), PH_TIMEZONE, fmt)
}

/**
 * "X ago" / "in X" relative string, calculated from the PH-zoned time.
 * Drop-in replacement for date-fns `formatDistanceToNow`.
 */
export function formatDistanceToNowPH(
  date: Date | string | number,
  options?: { addSuffix?: boolean }
): string {
  const zoned = toZonedTime(new Date(date), PH_TIMEZONE)
  const nowZoned = toZonedTime(new Date(), PH_TIMEZONE)
  return _formatDistanceToNow(zoned, { ...options, baseDate: nowZoned } as Parameters<typeof _formatDistanceToNow>[1])
}
