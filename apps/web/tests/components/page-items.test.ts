import { pageItems } from "@workspace/ui/lib/page-items"
import { describe, expect, it } from "vitest"

describe("pageItems", () => {
  it("lists every page while they fit", () => {
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it("keeps both ends and the neighbours of the current page", () => {
    expect(pageItems(1, 9)).toEqual([1, 2, "gap-end", 9])
    expect(pageItems(5, 9)).toEqual([1, "gap-start", 4, 5, 6, "gap-end", 9])
    expect(pageItems(9, 9)).toEqual([1, "gap-start", 8, 9])
  })
})
