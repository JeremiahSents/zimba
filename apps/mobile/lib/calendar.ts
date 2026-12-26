import { addDays, monthStartOf, weekStartOf } from "@workspace/api/schemas"

/** Weeks of a month, Monday first, with null for days outside the month. */
export function monthWeeks(date: string): (string | null)[][] {
  const first = monthStartOf(date)
  const next = monthStartOf(date, 1)
  const weeks: (string | null)[][] = []
  for (let start = weekStartOf(first); start < next; start = addDays(start, 7))
    weeks.push(
      Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((day) =>
        day >= first && day < next ? day : null
      )
    )
  return weeks
}
