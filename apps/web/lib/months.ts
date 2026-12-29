/** The last 12 months as YYYY-MM, oldest first and ending with the one of `now`. */
export function lastTwelveMonths(now: Date) {
  return Array.from({ length: 12 }, (_, index) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index))
      .toISOString()
      .slice(0, 7)
  )
}
