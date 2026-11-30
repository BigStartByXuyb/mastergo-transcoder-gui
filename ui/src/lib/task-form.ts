import { readStored, writeStored } from "@/lib/storage"
import type { BoardAddBody, BoardModePolicy } from "@/lib/api"

/*
 * 新建任务表单：值跨刷新记住；两个展示用文案表在这里统一一份，界面各处引用同一处。
 */

export type TaskMode = "A" | "B" | "AB"

export type TaskForm = {
  link: string
  projectRoot: string
  target: string
  ui: string
  mode: TaskMode
  stopAfter: string
  overwrite: boolean
}

const EMPTY_TASK_FORM: TaskForm = {
  link: "",
  projectRoot: "",
  target: "",
  ui: "",
  mode: "A",
  stopAfter: "",
  overwrite: false
}

// 下拉框里只显示短值，长说明放下面一行：否则触发按钮的宽度会随选中项变化，
// 弹层每次重新定位，看起来像「选一下就跳位置」。
export const MODE_HINT: Record<string, string> = {
  A: "A —— MW WPF XAML 页面",
  B: "B —— MTSLG IOContorl 页面 XML",
  AB: "AB —— 两条都跑，两次独立运行（先 A 后 B）"
}

export const TASK_MODE_OPTIONS = Object.keys(MODE_HINT) as TaskMode[]

/** 两个新建表单对本地记住的路线共用这一份归一。 */
export function normalizeStoredMode(value: unknown, fallback: TaskMode = "A"): TaskMode {
  const raw = String(value ?? "").trim().toUpperCase()
  return TASK_MODE_OPTIONS.includes(raw as TaskMode) ? raw as TaskMode : fallback
}

/* 路线能力由后端 modePolicies 给；界面只按 mode 查表，不自己从字符串推断。 */
export function modePolicyOf(policies: BoardModePolicy[] | undefined, mode: string): BoardModePolicy | null {
  const wanted = String(mode || "").trim().toUpperCase()
  return (policies || []).find((item) => item.mode === wanted) || null
}

export type BoardRequestDefaults = Pick<BoardAddBody, "ui" | "autoMerge" | "overwrite" | "stopAfter" | "library">
export type RequestDefaultsInput = {
  ui: string
  autoMerge: boolean
  overwrite: boolean
  stopAfter: string
  /** 组件库：auto = 按设计稿识别；空串 = 插件默认库（流水线页的表单没有这一项，按空串走）。 */
  library?: string
}

/** 两个入口共用这一份请求默认值归一；A 是否采用固定值仍由 A 的准备模块决定。 */
export function requestDefaultsOf(input: RequestDefaultsInput): BoardRequestDefaults {
  return {
    ui: input.ui.trim(),
    autoMerge: input.autoMerge,
    overwrite: input.overwrite,
    stopAfter: input.stopAfter.trim(),
    library: String(input.library ?? "").trim()
  }
}

/* 两个新建入口的提交按钮用同一句话：需要页面 PNG 的路线会先暂存，再显式启动。 */
export function startActionLabel(takesPageImage: boolean): string {
  return takesPageImage ? "创建并开始" : "加入看板并开始"
}

/*
 * A 路线多一道输入：页面 PNG。图必须与设计稿画板同尺寸，而画板尺寸要等流水线取数之后才知道 ——
 * 所以新建时选好的图先跟**任务**一起暂存（键是任务 id），任务跑到「取数 + 固化快照」之后自动核对尺寸再落地。
 * A / AB 的启动门禁要求这里必须先选图。这句话只有这一处。
 */
export const READ_IMAGE_HINT =
  "按 MasterGo 画板原始尺寸导出。现在选好就跟着任务一起暂存，流水线产出画板尺寸之后自动核对落地。"

/* 这一项的标题：新建任务表单与看板弹窗都读它（两张表单对同一项说法一致）。 */
export const DESIGN_IMAGE_LABEL = "页面 PNG"

/* A 的固定运行设置与身份边界只在两个新建入口共用这一句。 */
export const PIPELINE_A_FIXED_HINT =
  "A 路线固定为自动合并、同名产物覆盖、不在中途停止；页面身份按项目唯一既有区域自动补齐；模型补语义名只在「自动」层级执行。"

export const AUTOMATION_LABEL: Record<string, string> = {
  off: "关（不叫模型）",
  assist: "辅助",
  auto: "自动"
}

/*
 * 「自动」这一层级的含义：模型身份候选不人工确认，直接采用。B / AB 的按钮与启动前共用这条规则；
 * A 没有身份表单，只可用它决定何时允许模型补身份语义名。A 的机械身份仍按项目唯一既有区域自动落实。
 */
export function adoptsIdentityWithoutConfirm(automation: string): boolean {
  return automation === "auto"
}

const STORAGE_KEY = "mastergo-transcoder-gui.pipeline"

export function readTaskForm(): TaskForm {
  return readStored(STORAGE_KEY, EMPTY_TASK_FORM, (raw) => ({
    link: String(raw.link ?? ""),
    projectRoot: String(raw.projectRoot ?? ""),
    target: String(raw.target ?? ""),
    ui: String(raw.ui ?? ""),
    mode: normalizeStoredMode(raw.mode, "A"),
    stopAfter: String(raw.stopAfter ?? ""),
    overwrite: raw.overwrite === true
  }))
}

export function writeTaskForm(form: TaskForm): void {
  writeStored(STORAGE_KEY, form)
}
