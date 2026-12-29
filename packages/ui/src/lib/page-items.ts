export type PageItem = number | "gap-start" | "gap-end"

/** The first, last and neighbouring pages, with a gap for each run left out. */
export function pageItems(current: number, total: number): PageItem[] {
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1)
  const from = Math.max(2, current - 1)
  const to = Math.min(total - 1, current + 1)
  const items: PageItem[] = [1]
  if (from > 2) items.push("gap-start")
  for (let page = from; page <= to; page += 1) items.push(page)
  if (to < total - 1) items.push("gap-end")
  items.push(total)
  return items
}
