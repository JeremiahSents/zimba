/** A share such as 0.12 as the "+12%" pill a stat card shows. */
export function formatChange(change: number | null) {
  const percent = Math.round((change ?? 0) * 100)
  if (percent === 0) return undefined
  return {
    direction: percent > 0 ? ("up" as const) : ("down" as const),
    label: `${percent > 0 ? "+" : ""}${percent}%`,
  }
}
