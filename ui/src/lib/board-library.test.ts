import { describe, expect, it } from "vitest"

import { libraryLabelOf } from "@/lib/board-library"

/* 展示口径：请求选了什么、这次实际用了什么 —— 自动识别要把识别结果接在后面。 */
describe("libraryLabelOf", () => {
  const task = (library: string | undefined, resolved: string) =>
    ({ request: { library } as never, libraryResolved: resolved })

  it("自动：还没定库时只说自动，定了库接识别结果", () => {
    expect(libraryLabelOf(task("auto", ""))).toBe("自动")
    expect(libraryLabelOf(task("auto", "laser"))).toBe("自动 → laser")
  })

  it("固定库：原样显示；空串按默认库口径", () => {
    expect(libraryLabelOf(task("laser", ""))).toBe("laser")
    expect(libraryLabelOf(task(undefined, ""))).toBe("默认")
    expect(libraryLabelOf(task(undefined, "laser"))).toBe("默认 → laser")
  })
})
