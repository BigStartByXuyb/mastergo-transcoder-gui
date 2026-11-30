import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { BoardNewTaskDialog } from "@/app/board-new-task-dialog"
import type { BoardTaskForm } from "@/lib/board-form"
import type { useIdentityFill } from "@/app/use-identity-fill"

/*
 * 创建任务弹窗：一行一个链接＝一行一个页面，所以走 A 路线时每行各有一个选图框（一行配一张图）。
 * 选图只交「哪一行选了哪一份文件」，暂存与尺寸核对在任务建出来之后（ui/src/app/stage-design-images.ts）。
 */

const LINK = "https://mastergo.com/goto/x?file=1&layer_id=2:3"
const OTHER = "https://mastergo.com/goto/y?file=1&layer_id=4:5"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/* 弹窗里的补全面板由 useIdentityFill 驱动：这一组用例与它无关，给一份不动的壳。 */
const IDENTITY = {
  busy: "",
  rows: [],
  run: async () => undefined,
  reset: () => undefined,
  take: async () => undefined
} as unknown as ReturnType<typeof useIdentityFill>

function form(patch: Partial<BoardTaskForm> = {}): BoardTaskForm {
  return { projectRoot: "", ui: "", mode: "A", autoMerge: true, overwrite: false, stopAfter: "", links: LINK, library: "auto", ...patch }
}

function show(patch: Partial<Parameters<typeof BoardNewTaskDialog>[0]> = {}) {
  const onPickImage = vi.fn()
  // 弹窗挂在自己的门户上，所以文件框从 document 上取（不在 render 的容器里）。
  render(
    <BoardNewTaskDialog
      open={true}
      form={form()}
      modes={["A", "B", "AB"]}
      libraries={[]}
      images={{}}
      takesPageImage={true}
      runsPipelineAOnly={true}
      busy={false}
      automation="assist"
      identity={IDENTITY}
      identityFailure=""
      onChange={() => undefined}
      onPickImage={onPickImage}
      onOpenChange={() => undefined}
      onSubmit={() => undefined}
      onFill={() => undefined}
      {...patch}
    />
  )
  return {
    onPickImage,
    inputs: Array.from(document.querySelectorAll('input[type="file"]')) as HTMLInputElement[]
  }
}

describe("BoardNewTaskDialog 的选图", () => {
  it("走 A 路线：保留路线选择，一行一个选图框，不显示身份与停点设置", () => {
    const { inputs } = show({ form: form({ links: LINK + "\n" + OTHER }) })
    expect(inputs.length).toBe(2)
    expect(screen.getByText("第 1 行")).toBeTruthy()
    expect(screen.getByText("第 2 行")).toBeTruthy()
    expect(screen.getByText("路线")).toBeTruthy()
    expect(screen.getByText("组件库")).toBeTruthy()
    expect(screen.getByText("自动识别")).toBeTruthy()
    expect(screen.getByText("页面 PNG").closest("section")?.textContent).toContain("必填参数")
    expect(screen.queryByLabelText("Ui 前缀")).toBeNull()
    expect(screen.queryByLabelText("停在某一步")).toBeNull()
    expect(screen.queryByText("可选参数")).toBeNull()
    expect(screen.getByText(/A 路线固定为自动合并、同名产物覆盖、不在中途停止/)).toBeTruthy()
    expect(screen.getByRole("button", { name: "创建并开始" })).toBeTruthy()
  })

  it("选的是哪一行的那一份：按链接交出去", () => {
    const file = new File(["x"], "Second.design.png", { type: "image/png" })
    const { onPickImage, inputs } = show({ form: form({ links: LINK + "\n" + OTHER }) })
    fireEvent.change(inputs[1], { target: { files: [file] } })
    expect(onPickImage).toHaveBeenCalledWith(OTHER, file)
  })

  it("只有一行时也照给（Target 空着不影响）", () => {
    const { inputs } = show({ form: form({ links: LINK }) })
    expect(inputs.length).toBe(1)
    expect(screen.getByText("第 1 行")).toBeTruthy()
  })

  it("只有一行时，先选图后填链接仍显示这份待认领图", () => {
    vi.stubGlobal("URL", { createObjectURL: () => "blob:preview", revokeObjectURL: () => undefined })
    const file = new File(["x"], "Picked.design.png", { type: "image/png" })
    show({ form: form({ links: LINK }), images: { "": file } })
    expect(screen.getByText("Picked.design.png")).toBeTruthy()
  })

  it("行号与上面那个框里的行对得上（空行也占一行）", () => {
    show({ form: form({ links: "\n" + LINK }) })
    expect(screen.getByText("第 2 行")).toBeTruthy()
  })

  it("不跑 A 路线就不给选图", () => {
    const { inputs } = show({ form: form({ mode: "B" }), takesPageImage: false, runsPipelineAOnly: false })
    expect(inputs.length).toBe(0)
    expect(screen.queryByText("第 1 行")).toBeNull()
    expect(screen.getByLabelText("Ui 前缀")).toBeTruthy()
    expect(screen.getByLabelText("停在某一步")).toBeTruthy()
    expect(screen.getByText("可选参数")).toBeTruthy()
    expect(screen.getByRole("button", { name: "加入看板并开始" })).toBeTruthy()
  })

  it("AB 也要求选图并在暂存后开始，同时保留 B 的身份、停点和覆盖设置", () => {
    const { inputs } = show({ form: form({ mode: "AB" }), takesPageImage: true, runsPipelineAOnly: false })
    expect(inputs.length).toBe(1)
    expect(screen.getByLabelText("Ui 前缀")).toBeTruthy()
    expect(screen.getByLabelText("停在某一步")).toBeTruthy()
    expect(screen.getByText("可选参数")).toBeTruthy()
    expect(screen.getByRole("button", { name: "创建并开始" })).toBeTruthy()
  })

  it("行还没写时说明一行配一张", () => {
    show({ form: form({ links: "" }) })
    expect(screen.getByText(/一行一个页面，一行配一张图/)).toBeTruthy()
  })
})
