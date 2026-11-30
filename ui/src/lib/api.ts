/* 后端接口的类型与调用封装。接口形状以 server.js / lib/routes.js 为准。 */

import { parseAgentStreamLine, type AgentStreamEvent } from "@/lib/agent-stream"

export type PluginSummary = {
  root: string
  version: string
  engine: string
  engineExists: boolean
  runAllExists: boolean
  /** 一处都没找到时后端给的原话：逐条列出查过的位置和各自有没有。 */
  failure: string
}

/**
 * 插件来源的一条：查的路径、那里有没有、解析到哪一份、此刻是不是在用它。
 * 顺序与档位由后端 lib/plugin-root.js 一处给（有几档、每一档见 docs/plugin-sources.md）：
 * 界面照后端给的顺序与档位渲染，不自己重排。
 */
export type PluginSource = {
  /**
   * 档位 id 是**后端给的值**（`lib/plugin-root.js` 的 pluginSources() 一处产出）：
   * 界面不维护一份词表，只按拿到的值渲染。界面唯一要认的那个 id 是 `install`
   * （见 lib/plugin-sources.ts 的 INSTALL_SLOT_ID，自带的更新动作挂在那一行上）——
   * 后端加档/改名时改那一处，界面这边只有它需要跟着动。
   */
  id: string
  label: string
  /** 这一档「归谁管」的一句话（后端给的，界面只渲染）。 */
  note: string
  path: string
  exists: boolean
  pluginRoot: string
  version: string
  /** 这一处认出来的全部插件根（装了多版时按高版本在前）。 */
  found: string[]
  active: boolean
  /** 这一档能不能手动切换（后端给的判据；启动参数与环境变量不可切）。 */
  canOverride: boolean
}

export type PluginSources = {
  ok: true
  plugin: PluginSummary
  sources: PluginSource[]
  /** 手动选择的来源 id，空 = 按查找顺序自动选。 */
  override: string
}

/**
 * 客户端自带的那一份插件：本地是哪一版、远端有没有新的。
 * 「装在哪、装了哪几版、此刻用哪一份」由 /api/plugin/sources 说（插件定位的判据在那边）。
 *
 * 四种处境做成联合类型：后端 readState() 就是这么算的 —— 有新版与已是最新都一定带着远端清单，
 * 没查过是 null。于是「有新版就拿得到清单」这条判据只有类型这一处，读的地方不再各自判空。
 */
export type PluginUpdateStatus = {
  /** 客户端自带的那一份（装在哪、哪一版）；一份都没有时都是空串。 */
  local: { version: string; dir: string }
  error: UpdateFailure | null
  task: UpdateTask
  /** 有任务在跑时不能装（装完可能改变生效的那一份）；空串＝空闲，界面据此提示并禁用。 */
  busy: string
  /**
   * 这一份插件从哪儿取：插件自己那一项设置（没配＝插件仓库），拼法与程序更新同用后端 lib/source.js。
   * 插件页的「更新来源」那一行照实显示它。
   */
  source: UpdateSource
  /** 私有源存没存 token（值本身不出后端）。 */
  hasToken: boolean
} & (
  | {
      /** 还没成功问过远端（首次启动、离线）：不借「已是最新」来表示，也没有清单。 */
      state: "unchecked"
      available: null
    }
  | {
      /** 远端有新的那一版：清单一定在（state 就是按它算的）。 */
      state: "update_available"
      available: PluginAvailable
    }
  | {
      /** 远端不比本地新：清单一定在。 */
      state: "up_to_date"
      available: PluginAvailable
    }
  | {
      /** 上次检查失败；有缓存时清单还在（界面照旧说得出「有新版」）。 */
      state: "error"
      available: PluginAvailable | null
    }
)

/** 远端清单里插件这一半用得上的一项：版本号、发布时间、差几个文件、上次检查时间。 */
export type PluginAvailable = {
  version: string
  tag: string
  releasedAt: string
  changed: number
  removed: number
  total: number
  checkedAt: string
}

/**
 * 现在从哪儿取清单：类型、基址、拼出来的清单地址（界面照实显示，不让用户自己拼），
 * 以及后端认哪几种源类型 —— 下拉照 kinds 渲染，不在前端另抄一份校验名单。
 * field 是这条线自己那一项设置的字段名（改发布源就存到这一项）。
 * 程序更新与插件那一半显示的是同一种东西，所以只有这一个类型。
 */
export type UpdateSource = { kind: string; base: string; manifestUrl: string; kinds: string[]; field: string }

export type FrameEntry = {
  fileId: string
  layerId: string
  name: string
  from: string
  verified: boolean
}

export type Health = {
  ok: true
  version: string
  /** 这一份是从客户端窗口起的（有监督进程）：换版本能自己重跑，不用人重启。 */
  supervised: boolean
  plugin: PluginSummary
  frames: FrameEntry[]
  /** 新版的精简快照：顶上的「有新版」标注用它，不带版本历史。 */
  update: UpdateHint
}

/** /api/health 带回来的新版状态：state 与设置页的更新五态同一套口径。 */
export type UpdateHint = {
  state: string
  /** 正在跑的版本：确认弹窗要说清是升级还是回退。 */
  current: string
  /** 这条入口该对哪一版动作：远端说的那一版与已下好可切的那一版里更新的那个（算法在后端一处）。 */
  target: string
  ready: string
  /** 有任务在跑时不能换版本；这里放原因，空串表示空闲。 */
  busy: string
  availableVersion: string
  /** 已经下载好的那一版要不要新开一次运行；没留清单就说 null。 */
  stagedFreshRunRequired: boolean | null
}

export type PipelineStep = {
  Id: number
  Name: string
  Title: string
  Inputs: string[]
  Outputs: string[]
  Failures: string[]
  Recovery: string[]
}

export type PluginInfo = {
  ok: true
  plugin: PluginSummary
  steps: PipelineStep[]
}

/**
 * 作业A 的页面 PNG：这一页「读图」那条开关的输入（口径见后端 lib/design-image.js）。
 * 图必须按设计稿原始尺寸导出 —— 尺寸要等于 DSL 画板尺寸；页面 PNG 落地时会清掉旧分组表。
 */
export type DesignImage = {
  /** 图该放的那个目录（后端算好给出来；界面不自己拼这一段）。 */
  dir: string
  /** DSL 画板尺寸（也就是「图该有的尺寸」）；固化快照那一步还没跑时是 null。 */
  canvas: { width: number; height: number } | null
  /** 现在放着的那一张；没放过就是 null。 */
  image: { path: string; name: string; bytes: number; width: number; height: number; stamp: string } | null
  /** 图与画板尺寸是否一致（两边都读得出来时才有意义）。 */
  matches: boolean
  /**
   * 现在不能传的原因（空串＝可以传）。判据在后端（save 在同一种情况下按同一句话拒收），
   * 界面照原话显示并据此禁用按钮，不自己再判一遍。
   */
  blocked: string
}

export type ResolvedNode = {
  ref: string
  id: string
  layerId: string
  name: string
  text: string
  type: string
  pageAbsX?: number
  pageAbsY?: number
  width?: number
  height?: number
  template?: string
  controlType?: string
  xml?: string
}

export type ResolveResult = {
  ok: true
  mode: "single" | "container"
  requested: { fileId: string; layerId: string; pageId: string }
  frame: { layerId: string; from: string; verified: boolean }
  target: ResolvedNode | null
  candidates: ResolvedNode[]
  capture: { pageKey: string; source: string; totalCount: number; mappedCount: number }
  nodes: ResolvedNode[]
  notes: string[]
  elapsedMs: number
}

export type RunStepState = "pending" | "running" | "ok" | "failed" | "skipped"

export type RunStep = {
  id: number
  name: string
  title: string
  state: RunStepState
  seconds: number | null
  note: string
}

export type RunFailure = {
  stepId: number
  stepName: string
  message: string
  resume: string
  /** 失败摘要后面那几行：真正的原因常常写在这里（例如「目标文件已存在，未覆盖: …」）。 */
  detail: string
}

export type RunEntry = {
  mode: string
  label: string
  state: "pending" | "running" | "done" | "failed" | "stopped"
  startedAt: string
  endedAt: string
  exitCode: number | null
  currentStep: number
  steps: Record<string, RunStep>
  failure: RunFailure | null
  command: string
}

export type JobState = "running" | "stopping" | "stopped" | "done" | "failed"

export type Job = {
  id: string
  createdAt: string
  state: JobState
  request: {
    projectRoot: string
    target: string
    layerId: string
    fileId: string
    ui: string
    mode: string
    stopAfter: string
    progress: string
    overwrite: boolean
  }
  plan: string[]
  runs: RunEntry[]
  log: { base: number; next: number }
  error: string
}

export type LogSlice = { from: number; next: number; truncated: boolean; text: string }

export type ProviderPreset = { id: string; label: string; baseUrl: string; model: string }

export type Settings = {
  providers: ProviderPreset[]
  ai: { provider: string; baseUrl: string; model: string; hasKey: boolean }
  automation: "off" | "assist" | "auto"
  /** 插件来源的手动选择：来源 id，空串 = 按查找顺序自动选（见 docs/plugin-sources.md）。 */
  pluginOverride: string
  /** 对话/自动模式的写盘开关：关着时 Codex 只读，开着才允许它直接改工程文件。 */
  agent: { allowWrite: boolean }
  /**
   * 运行时：system 是「这一份用客户机上那份吗」（逐份，默认都不用，关键路径用我们自带的）；
   * mirror 是安装包的镜像基址（内网放那两个 zip 的目录），空＝用官方地址。
   */
  runtime: { system: { node: boolean; pwsh: boolean }; mirror: string }
  /** 参考源：一份「代码库清单 + 系统提示词」，可以存多份。 */
  templates: PromptTemplate[]
  /** 没指定参考源时用哪一份。 */
  activeTemplateId: string
  /**
   * MasterGo token：hasToken 是「本机存过没有」，source/sourceLabel 是「现在实际生效的是哪一份」。
   * 两者可以不一致 —— 命令行或环境变量会盖住本机保存的那份，界面必须能把这个差别说出来。
   */
  mastergo: { hasToken: boolean; source: string; sourceLabel: string }
}

export type CodebaseEntry = {
  path: string
  /** 是什么库（例如「MTSLG IOContorl 页面工程」）。 */
  name: string
  /** 给 AI 看的补充说明（可选）。 */
  note: string
  enabled: boolean
}

export type PromptTemplate = {
  id: string
  name: string
  /** 每次提问都拼在最前面的那段（用户自己写）。 */
  systemPrompt: string
  /** 可参考的代码库：路径 + 是什么库 + 说明，随每次提问一起给 AI。 */
  codebases: CodebaseEntry[]
}

/** 一次上传存下来的附件：path 是后端落盘的绝对路径。 */
export type UploadedFile = {
  name: string
  path: string
  bytes: number
  kind: "image" | "file" | string
}

export type IconCandidate = {
  index: number
  sourceRef: string
  svgName: string
  nodeName: string
  status: string
  reason: string
  ownerText: string
  ownerControlType: string | null
  parentType: string
  siblingPathCount: number
  registration: { register: boolean; basis: string; source: string; matchedName?: string }
  ledgerFields: { iconSize?: { width: number; height: number } }
  /** sourceId 是否指向页面根：是则几何为整页级别，命名表必须标 fromDsl。由后端机械判定。 */
  sourceIsPageRoot?: boolean
  /** 命名表里是否已经有名字（后端跟已写入的命名表比对得出）。 */
  filled?: boolean
}

export type PendingIcons = {
  available: boolean
  reason?: string
  candidatesPath: string
  namingPath: string
  registrationSummary: {
    register: number
    skip: number
    review: number
    byBasis: Record<string, number>
    notes: string
  } | null
  candidates: IconCandidate[]
  mustName: IconCandidate[]
  /** 需登记但命名表里还没名字的条数。 */
  missing: number
  /** 命名表里插件当前不认的下标条数（换了设计稿/图层沿用同一 Target 时的旧条目）。 */
  stale: number
  staleIndexes: number[]
  /** 资源名撞在一起的组：同一页里 name 必须唯一，重名会被第 7 步的台账直接拒绝。 */
  duplicates: { name: string; indexes: number[] }[]
  naming: { index: number; name: string; comment: string }[]
  needsNaming: boolean
  /** 命名表要重写才符合台账口径：留着插件当前不认的旧下标，或资源名有重复。 */
  needsRepair: boolean
  /** 这一节要处理多少条：缺名字 + 旧下标 + 重名组。 */
  waiting: number
}

export type PendingText = { key: string; locale: string; text: string; sourceRef: string }

export type PendingTranslations = {
  available: boolean
  reason?: string
  translationsPath: string
  glossaryPath: string
  pendingTranslations: PendingText[]
  /** 派生不出语义键、必须靠术语表给标识符的条目（插件按 provisionalKeys 分组得出）。 */
  glossaryRequired: { key: string; text: string; menuIndex?: number }[]
  translations: Record<string, string>
  glossary: Record<string, string>
  needsTranslation: boolean
  needsGlossary: boolean
  /** 这一节要处理多少条：待译 + 待补术语。 */
  waiting: number
}

export type PendingLayout = {
  /** 有页面 PNG、还没有分组表、条目清单也在手上 —— 服务端需要自动补分组。 */
  needsGroups: boolean
  /** 当前来源状态允许恢复布局分组（手填无状态、等待或失败）。 */
  recoverable: boolean
  /** 分组表文件存在（插件会看到它），即使内容损坏也仍为 true。 */
  hasFile: boolean
  /** 分组表已经存在；已有表也可能被插件在布局步骤拒收。 */
  hasGroups: boolean
  /** 来源运行确实停在布局步骤，且已有分组表被插件拒收。 */
  rejected: boolean
  /** 来源运行停在布局步骤（不等同于分组表被拒）。 */
  failed: boolean
  /** 布局步骤的失败原话；非失败停点为空串。 */
  failedMessage: string
  /** 需要处理的布局停点条数：0 或 1。口径在 lib/pending.js 算一次。 */
  waiting: number
  /** 自动分组是否能执行：判据与后端恢复入口同一次检查给出的结论。 */
  regroup: {
    allowed: boolean
    code: string
    reason: string
    hint: string
  }
}

export type PendingLayoutGroup = {
  id: string
  kind: "row" | "column"
  members: string[]
}

export type Pending = {
  projectRoot: string
  target: string
  summary: unknown
  icons: PendingIcons
  translations: PendingTranslations
  layout: PendingLayout
}

export type ArtifactEntry = {
  file: string
  kind: string
  exists: boolean
  sha256: string | null
  dependsOn: string | null
}

export type Artifacts = {
  available: boolean
  reason?: string
  runId: string
  mode: string
  updatedAt: string
  project: ArtifactEntry[]
  audit: ArtifactEntry[]
  backupCount: number
  cleanedCount: number
  /** 插件运行登记表里的步骤（跨多次运行合并的一份）。 */
  steps: RunRegistryStep[]
  summary: {
    generatedAt: string
    page: unknown
    pageProduct: unknown
    todos: { kind?: string; count?: number; byReason?: Record<string, number>; note?: string }[]
    notices: unknown[]
  } | null
}

export type RunRegistryStep = {
  id: number
  name: string
  status: string
  seconds: number
  note: string
}

export type BoardTaskState =
  | "queued"
  | "preparing"
  | "running"
  | "waiting"
  | "ready"
  | "merging"
  | "merged"
  | "conflict"
  | "failed"
  | "stopped"

/** 后端从 routesOfMode 展开的路线能力：表单只读这一份，不自己解释 mode 字符串。 */
export type BoardModePolicy = {
  mode: "A" | "B" | "AB"
  routes: ("A" | "B")[]
  takesPageImage: boolean
  runsPipelineAOnly: boolean
}

export type BoardTaskRun = {
  label: string
  state: string
  done: number
  total: number
  currentTitle: string
}

export type BoardProgress = {
  done: number
  total: number
  currentTitle: string
  runs: BoardTaskRun[]
}

export type BoardMergeConflict = {
  path: string
  reason: string
  /** false = 这一处不能由人拍板（本任务那份产物不合格、缺 Layout 注册入口等），只能先修好。 */
  resolvable: boolean
}

export type BoardMergeReport = {
  at: string
  applied: string[]
  skipped: string[]
  notes: string[]
  conflicts: BoardMergeConflict[]
}

export type BoardTask = {
  id: string
  createdAt: string
  updatedAt: string
  state: BoardTaskState
  /** 中文状态名，后端给好，界面直接用。 */
  stateLabel: string
  request: {
    mode: "A" | "B" | "AB"
    link: string
    target: string
    ui: string
    projectRoot: string
    fileId: string
    layerId: string
    /** 插件 -StopAfter：跑到这一步停下（先出待命名清单，再回来跑后半段）。 */
    stopAfter: string
    overwrite: boolean
    /** 组件库：auto = 按设计稿自动识别；库 id = 固定用这个库；空串/缺省 = 插件默认库（老任务）。 */
    library?: string
  }
  /** 这次实际用了哪个组件库（插件定库后打印、运行管理器解析）：自动识别时就是识别结果。 */
  libraryResolved?: string
  /** 这次运行在当前进程里的 id；客户端重启后为空或指向已经结束的那次。 */
  jobId: string
  /** 这个任务自己的工作目录（流水线的 -ProjectRoot）。 */
  workDir: string
  /**
   * 这个任务会跑哪几条路线（界面标签，按执行顺序）：A → [A]、B → [B]、AB → [A, B]。
   * 判据是后端 lib/run.js 的 routesOfMode —— 与「实际跑哪几条」同源；界面按路线显示输入时读它，
   * 别处不再自己解释 mode（AB 任务的 A 路线也要能拿到它的输入）。
   */
  routes: ("A" | "B")[]
  autoMerge: boolean
  /** 创建方暂存页面 PNG 时先延后显式启动；「启动全部」不会越过这一层。 */
  deferStart: boolean
  progress: BoardProgress | null
  /** 这一页的流程：步骤来自插件自己的运行登记表，续跑会接着写同一份。 */
  steps: BoardTaskStep[]
  /**
   * 能不能从当前停点续跑：后端按状态、工作目录与页面 PNG 停点算好，界面不重写判据。
   */
  resumable: boolean
  /**
   * 续的是哪一步：这一步的标题，空串＝只能从起点重跑（后端按插件登记表算出来）。
   * 界面只用它决定按钮写「继续」还是「重跑一遍」；
   * 实际从哪一步续由后端在点下去那一刻按当时的情况算（那次运行还在就按它那一步，否则按登记表），
   * 结果写在完成提示里。
   */
  resumeStep: string
  /** 吃布局输入（页面 PNG / 分组表）的那一步叫什么。 */
  layoutStep: string
  aiFills: BoardAiFill[]
  failure: {
    /** semantic = 停在语义判断点（不是错误）；error = 真的失败。 */
    kind: "" | "semantic" | "error"
    stepName: string
    title: string
    message: string
    logPath: string
  } | null
  merge: BoardMergeReport | null
  /** 冲突处已做的选择（相对路径 → mine / main），合并成功后清空。 */
  resolutions: Record<string, "mine" | "main">
  error: string
  /** 新建时先选的页面 PNG 没能落地时的那句话（不是任务的失败原因）；空串表示没有要说的。 */
  designImage: string
  /** 当前停在补页面 PNG：与布局步骤被分组表拒绝是两种停点。 */
  imageStop: boolean
}

export type BoardAiFill = {
  at: string
  /** 补的输入由这一步消费（续跑锚点）。 */
  stepName: string
  stepTitle: string
  /** 流水线当时停在哪一步。 */
  stoppedAt: string
  filled: string[]
}

export type BoardTaskStep = {
  id: number
  name: string
  status: string
  seconds: number
  note: string
  /** 这一步吃人/AI 写的输入文件（判据取自插件步骤契约的 Inputs）。 */
  humanInput: boolean
  aiFill: BoardAiFill | null
}

export type Board = {
  workRoot: string
  limits: { logical: number; limit: number }
  /** 正在占并发额度的任务数。 */
  running: number
  modes?: BoardModePolicy[]
  tasks: BoardTask[]
}

export type BoardAddBody = {
  projectRoot: string
  ui: string
  autoMerge: boolean
  /** 插件 -StopAfter：一次任务统一的停点，空串表示跑到底。 */
  stopAfter: string
  /** 目标工程里已经有同名页面时是否替换（对应流水线的「替换已有产物」）。 */
  overwrite: boolean
  /** 组件库：auto = 按设计稿自动识别；库 id = 固定用这个库；空串/缺省 = 插件默认库。 */
  library?: string
  /** 创建方会在暂存页面 PNG（如有）后显式启动：看板 tick 不抢跑。 */
  deferStart?: boolean
  items: {
    link: string
    target: string
    mode: "A" | "B" | "AB"
    ui?: string
    stopAfter?: string
    fileId?: string
    layerId?: string
  }[]
}

/** 一条「还缺语义输入」的页面。board = 看板任务（产物在它自己的工作目录里），pipeline = 流水线页直跑的运行。 */
export type PendingQueueEntry = {
  source: "board" | "pipeline"
  mode: "A" | "B" | "AB" | ""
  projectRoot: string
  target: string
  runId: string
  taskId: string
  /** 来源那一刻的状态（看板任务的状态或运行的状态），原样给出来备用。 */
  runState: string
  /** 上面那个状态的中文名，后端一处映射好，界面直接用。 */
  stateLabel: string
  /** 看板任务已经被移除，但工作目录与产物还在。 */
  orphan: boolean
  /** 人工待办条数：图标、文案、以及自动分组失败后需要显式写空表的布局停点。 */
  counts: { icons: number; translations: number; layout: number }
  total: number
}

export type PendingQueue = { items: PendingQueueEntry[] }

/** 模板族的匹配键（真值源：映射表各族自己的 match 字段）。 */
export type MappingMatch = {
  property?: string
  componentSet?: boolean
  componentName?: boolean
  structural?: { variant?: string; signature?: { minHeaderTexts?: number } }
}

export type MappingFamily = {
  key: string
  match: MappingMatch | null
  variants: { name: string; fields: Record<string, unknown> }[]
}

/** 可选组件库的一条：能不能选由库自己说（已登记组件族 = 可用；空库只是占位）。 */
export type LibraryOption = {
  id: string
  name: string
  /** 已登记的组件族数量（0 = 空库，不可选）。 */
  variants: number
  usable: boolean
}

export type MappingView = {
  pluginVersion: string
  /** 本路线写入规则（extends 指向库组件表，structureRules 指向结构规则表）。 */
  routePath: string
  sharedPath: string
  families: MappingFamily[]
  layoutRules: {
    bottomBar?: {
      match?: MappingMatch
      residentGroupPattern?: string
      fKeyPattern?: string
      decorativeNamePattern?: string
      menuItemAlwaysWrittenAttrs?: string[]
      iconSizeAttrs?: string[]
      variants?: Record<string, { topLeftContent?: string }>
      menuItemFlags?: Record<string, { attr?: string }>
    }
  } | null
  requiredAttrs: Record<string, string[]> | null
  ruleKeys: { key: string; entries: number }[]
  /** 映射表里形状不合预期的条目（后端跳过并记下来，界面照实显示，不静默吞）。 */
  warnings: string[]
}

/** 项目登记表里的页面条目：区域前缀的权威来源之一（插件取值链的第 2/3 级）。 */
export type ProjectPage = {
  target: string
  ui: string
  derivation: string
  fileId: string
  layerId: string
  designPageName: string
}

export type ProjectPages = {
  exists: boolean
  registryPath: string
  pages: ProjectPage[]
  problem: string
}

/** 页面身份候选：区域来自项目既有约定，语义名来自设计页名的机械转换或模型。 */
export type IdentityCandidate = {
  target: string
  ui: string
  semanticName: string
  basis: string
  needsSemanticName: boolean
  confidence?: number | null
  reason?: string
  /** 这一页在登记表里已经登记过：自动沿用走的就是这条。 */
  registered?: boolean
  /** 登记表里的页名与设计稿现在的页名不一致：改名要人确认一次。 */
  rename?: boolean
  /** 登记表里记的设计页名：沿用这条写回时要带上，否则下次改名就没人提示。 */
  designPageName?: string
}

export type IdentityCandidates = {
  uiCandidates: { ui: string; count: number; basis: string }[]
  candidates: IdentityCandidate[]
  ai: { used: boolean; items: IdentityCandidate[] }
  /** 不能自动采用时的整句原因（含人要做什么）；空串＝可以自动采用第一条。 */
  blocked: string
}

export type IdentityTargetParts = {
  previewUi: string
  semanticName: string
  complete: boolean
}

export type IdentityApplyBody = {
  projectRoot: string
  target: string
  ui: string
  fileId?: string
  layerId?: string
  link?: string
  designPageName?: string
}

export type IdentityApplyEntry = Omit<IdentityApplyBody, "projectRoot">

/** 身份写回后登记表里归一化后的条目。 */
type IdentityRegistryEntry = {
  target: string
  ui: string
  derivation: string
  designSource: {
    fileId: string
    layerId: string
    designPageName?: string
  }
}

export class ApiFailure extends Error {
  code: string
  hint: string

  constructor(code: string, message: string, hint: string) {
    super(message)
    this.name = "ApiFailure"
    this.code = code
    this.hint = hint
  }
}

export type UpdateFailure = { code: string; message: string; hint: string }

export type UpdateTask = {
  phase: "idle" | "downloading" | "materializing" | "done" | "error"
  done: number
  total: number
  downloaded: number
  error: UpdateFailure | null
}

export type UpdateAvailable = {
  version: string
  /** 这一版改了什么；来自发布清单（同一份 changelog.json），断网也能看到上次检查的结果。 */
  notes: string[]
  releasedAt: string
  minClientVersion: string
  /** 这版要求新开一次运行（跨版本续跑过不了身份校验）。 */
  freshRunRequired: boolean
  changed: number
  removed: number
  total: number
  /** 外壳太旧时的原因：有值就表示这版现在切不过去。 */
  blocked: UpdateFailure | null
  checkedAt: string
}

export type UpdateStatus = {
  state: "unchecked" | "up_to_date" | "update_available" | "download_ready" | "error"
  current: string
  /** 现在这一版能做什么。 */
  currentNotes: string[]
  /** 这一份运行树自带的版本历史：按版本号找「改了什么」、回退会缺哪些能力（后端算好）。 */
  history: {
    version: string
    date: string
    notes: string[]
    /** 回退到这一版会缺掉的能力（后端按 changelog 一处算好，界面只渲染）。 */
    missingFromCurrent: string[]
  }[]
  root: string
  pointer: { version?: string; previous?: string; switchedAt?: string } | null
  /** 有任务在跑时是不能切版本的，这里放原因（空串表示空闲）。 */
  busy: string
  /** 本机已有的那几份：能不能切、要不要新开一次运行（没留清单的旧版说 null）。 */
  staged: { version: string; current: boolean; ready: boolean; freshRunRequired: boolean | null }[]
  ready: string
  rollback: string
  available: UpdateAvailable | null
  error: UpdateFailure | null
  task: UpdateTask
  /**
   * 程序更新这条线现在从哪儿取清单：与插件那一半是同一个类型、同一处拼法，
   * 但各读自己那一项设置（本字段里的 field 就是这一项的名字）。
   */
  source: UpdateSource
  /** 私有源存没存 token（值本身不出后端）。 */
  hasToken: boolean
}

export type CodexState = "verified" | "untested" | "broken"

/** 侧边栏一条对话：只有标题与来源，正文在 get 里取。 */
export type ChatSummary = {
  id: string
  title: string
  agent: string
  projectRoot: string
  createdAt: string
  updatedAt: string
  turnCount: number
}

export type ChatLine = { stream: string; line: string }

/** 一轮 = 一次提问。lines 是引擎原始输出，解析只有前端那一份（buildTurns）。 */
export type ChatTurn = {
  at: string
  prompt: string
  exitCode: number | null
  finished: boolean
  lines: ChatLine[]
}

export type ChatConversation = {
  id: string
  title: string
  agent: string
  /** 这条对话用哪份参考源；空串表示还没选过，按设置里的默认那份走。 */
  templateId: string
  projectRoot: string
  createdAt: string
  updatedAt: string
  turns: ChatTurn[]
}

export type CodexEngine = {
  version: string
  source: "managed" | "system"
  path: string
  state: CodexState
}

export type CodexVersion = {
  version: string
  path: string
  state: CodexState
  note: string
  active: boolean
  ready: boolean
}

export type CodexStatus = {
  /** 我们钉死的那一版；本机没有别的版本时就用它。 */
  pinned: string
  engine: CodexEngine | null
  versions: CodexVersion[]
  /** 本机自己装的 Codex：只检测，不动它。 */
  system: { version: string; path: string; active: boolean }[]
  isolated: { codexHome: string; exists: boolean; keyEnv: string }
  /** 切版本留下的指针：previous 有值就说明还能回退一次。 */
  pointer: { version?: string; previous?: string; switchedAt?: string } | null
  release: { version: string; tag: string; checkedAt: string; missing: string[]; newer: boolean } | null
  busy: string
  error: UpdateFailure | null
  task: UpdateTask
}

/** 能下载的两个运行时；claude 只检测，不进下载入口。 */
export type RuntimeId = "node" | "pwsh"

export type RuntimeTool = {
  id: RuntimeId | "claude"
  label: string
  /** 钉死的那一版；claude 不钉，恒为空串。 */
  pinned: string
  path: string
  /** 自带那份解压好且存在。claude 恒为 false。 */
  installed: boolean
  /** bundled = 用客户端自带那份 / system = 用系统上那份 / "" = 没有可用的。 */
  source: "bundled" | "system" | ""
  /** 自带那份装在版本目录里的哪几版。 */
  versions: string[]
  /** 当前生效的版本（自带那份的目录名）。 */
  active: string
  /** 系统上那一份是什么：有没有、哪一版。用不用由「允许用系统那份」说了算。 */
  system: { ok: boolean; version: string; path: string }
  /** 现在会从哪儿取这一份安装包（配了镜像就是镜像地址，否则是官方地址）。 */
  downloadUrl: string
  /** 官方地址（不随镜像变）。 */
  officialUrl: string
  /** 镜像目录里要放的文件名（官方原始文件名，不许改名）。 */
  fileName: string
  version: string
  ready: boolean
  /** 恒为 false：这两份在关键路径上，不提供版本切换。 */
  switchable: boolean
  note: string
}

export type RuntimeTask = {
  /** 下载 → 解压 → 自检；下载那一段按 received/size 给界面出进度。 */
  phase: "idle" | "downloading" | "extracting" | "verifying" | "done" | "error"
  tool: string
  /** 已收字节；解压、自检阶段不再增长。 */
  received: number
  /** 总字节；服务器没给 Content-Length 时恒为 0，界面据此退回不确定态。 */
  size: number
  error: UpdateFailure | null
  version: string
  startedAt: string
}

export type RuntimeStatus = {
  root: string
  /** 安装包现在从哪儿取（空＝官方地址）。 */
  mirror: string
  tools: RuntimeTool[]
  /** 有任务在跑时是不能换运行时的，这里放原因（空串表示空闲）。 */
  busy: string
  error: UpdateFailure | null
  task: RuntimeTask
}

/** 安装包来源探测的一行：这一份在不在那个地址下。 */
export type RuntimeProbeResult = {
  id: RuntimeId
  label: string
  fileName: string
  url: string
  ok: boolean
  status: number
  note: string
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, init)
  } catch (error) {
    throw new ApiFailure("OFFLINE", "连不上本地服务", String(error instanceof Error ? error.message : error))
  }

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      throw new ApiFailure("BAD_RESPONSE", "服务返回的不是 JSON", text.slice(0, 300))
    }
  }

  if (!response.ok) {
    const failure = (payload as { error?: { code?: string; message?: string; hint?: string } } | null)?.error
    throw new ApiFailure(failure?.code ?? "HTTP_" + response.status, failure?.message ?? "请求失败", failure?.hint ?? "")
  }
  return payload as T
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  })
}

export const api = {
  health: () => request<Health>("/api/health"),
  plugin: () => request<PluginInfo>("/api/plugin"),
  pluginSources: () => request<PluginSources>("/api/plugin/sources"),
  /** 手动切换插件来源：override 是来源 id，空串 = 回到自动查找顺序。 */
  pluginOverride: (override: string) => post<PluginSources>("/api/plugin/override", { override }),
  /** 作业A 的读图输入：这一页放着哪张图、尺寸对不对、现在能不能传。 */
  designImage: (projectRoot: string, target: string, taskId: string) =>
    request<{ ok: true; image: DesignImage }>(
      "/api/design-image?projectRoot=" +
        encodeURIComponent(projectRoot) +
        "&target=" +
        encodeURIComponent(target) +
        "&taskId=" +
        encodeURIComponent(taskId)
    ),
  /**
   * 这一页那张页面 PNG 的地址（预览与模型读图都用它）。
   * 地址怎么拼只有这一处；没有图时后端回明确错误（那两处也只在有图时显示）。
   */
  designImageUrl: (projectRoot: string, target: string, stamp: string) =>
    "/api/design-image/file?projectRoot=" + encodeURIComponent(projectRoot) + "&target=" + encodeURIComponent(target) +
    /* 图的身份并进地址：换了图（大小 / 修改时间变了）地址就变，<img> 才会重新取一次。 */
    "&stamp=" + encodeURIComponent(stamp),
  /**
   * 存一张页面 PNG（整份替换）。格式按**内容**认，落盘后缀也按它取，所以不用传文件名；
   * 尺寸与画板不一致、内容不是 PNG/JPEG 时，后端按原话拒绝。
   */
  saveDesignImage: (body: { taskId: string; projectRoot: string; target: string; data: string }) =>
    post<{ ok: true; image: DesignImage }>("/api/design-image", body),
  /**
   * 新建任务时先把位图暂存起来（那时还不知道画板尺寸）：任务跑到「取数 + 固化快照」之后
   * 由看板那侧核对尺寸再落地 —— 对就装上，不对会告诉两边的尺寸。
   */
  stageDesignImage: (body: { taskId: string; data: string }) =>
    post<{ ok: true; staged: { path: string; width: number; height: number } }>("/api/design-image/stage", body),
  /** 在文件管理器里打开一个目录（插件页各行的「打开目录」）。打不开时 ok=false，reason 是原话。 */
  openFolder: (path: string) => post<{ ok: boolean; reason: string }>("/api/system/open-folder", { path }),
  pluginUpdateStatus: () => request<{ ok: true; status: PluginUpdateStatus }>("/api/plugin/update/status"),
  /** 拉插件清单：失败也回 200，原因在 status.error 里。 */
  pluginUpdateCheck: () => post<{ ok: true; status: PluginUpdateStatus }>("/api/plugin/update/check", {}),
  /** 装最新那一版：跑在后台，进度与结果都在 status.task 里；装完立刻可用。 */
  pluginUpdateInstall: () =>
    post<{ ok: true; started: boolean; version: string; note: string; status: PluginUpdateStatus }>(
      "/api/plugin/update/install",
      {}
    ),
  resolve: (body: { link: string; frameLink: string; projectDir: string }) => post<ResolveResult>("/api/resolve", body),
  /** 续跑认看板任务 id：jobId 每次续跑都会被换掉，当钥匙就会「找不到这次运行」。 */
  runResume: (taskId: string) =>
    post<{
      ok: true
      mode: string
      resumedFrom: string
      /** 因为工程里已有这一页，续跑回到了生成 Bundle 清单的那一步重算。 */
      recomputedManifest?: boolean
      /** 续跑前把命名表修回台账口径：裁掉旧下标、改掉重名，各自的条数在这里。 */
      reconciled?: { removed: number; renamed: number; kept: number; note?: string } | null
      job: Job
    }>("/api/run/resume", { taskId }),
  runStop: (runId: string) => post<{ ok: true; job: Job }>("/api/run/stop", { runId }),
  runStatus: (runId = "") =>
    request<{ ok: true; job: Job | null; steps: RunRegistryStep[] }>(
      "/api/run/status?runId=" + encodeURIComponent(runId)
    ),
  runLog: (runId: string, from: number) =>
    request<{ ok: true } & LogSlice>(
      "/api/run/log?runId=" + encodeURIComponent(runId) + "&from=" + Math.max(0, from)
    ),
  settingsGet: () => request<{ ok: true; settings: Settings }>("/api/settings"),
  settingsSave: (body: unknown) => post<{ ok: true; settings: Settings }>("/api/settings", body),
  pending: (input: { projectRoot: string; target: string; mode: string; taskId?: string; runId?: string }) =>
    request<{ ok: true; pending: Pending }>(
      "/api/pending?projectRoot=" + encodeURIComponent(input.projectRoot) +
        "&target=" + encodeURIComponent(input.target) +
        "&mode=" + encodeURIComponent(input.mode) +
        "&taskId=" + encodeURIComponent(input.taskId ?? "") +
        "&runId=" + encodeURIComponent(input.runId ?? "")
    ),
  pendingList: () => request<{ ok: true; queue: PendingQueue }>("/api/pending/list"),
  mapping: () => request<{ ok: true; mapping: MappingView }>("/api/mapping"),
  /** 可选组件库清单：来自插件 references/libraries（可用与否由库自己说）。 */
  libraries: () => request<{ ok: true; libraries: LibraryOption[] }>("/api/libraries"),
  artifacts: (projectRoot: string, target: string) =>
    request<{ ok: true; artifacts: Artifacts }>(
      "/api/artifacts?projectRoot=" + encodeURIComponent(projectRoot) + "&target=" + encodeURIComponent(target)
    ),
  aiIconNames: (mustName: IconCandidate[]) =>
    post<{ ok: true; items: { index: number; name: string; comment: string; confidence: number | null }[] }>(
      "/api/ai/suggest",
      { kind: "icon-name", mustName }
    ),
  aiTranslations: (texts: string[]) =>
    post<{ ok: true; items: { text: string; translation: string }[] }>("/api/ai/suggest", {
      kind: "translation",
      texts
    }),
  aiGlossary: (texts: string[]) =>
    post<{ ok: true; items: { text: string; identifier: string }[] }>("/api/ai/suggest", {
      kind: "glossary",
      texts
    }),
  confirm: (body: {
    projectRoot: string
    target: string
    /** 手填来源的路线：布局恢复门禁与待确认取数使用同一来源身份。 */
    mode?: string
    /** 看板任务 id：运行管理器里那次运行没了，也按任务把续跑重建出来。 */
    taskId?: string
    /** 来源运行 id：没有 taskId 的条目（流水线直跑、任务已移除）靠它续跑。 */
    runId?: string
    naming?: { index: number; name: string; comment: string; fromDsl?: boolean }[]
    translations?: Record<string, string>
    glossary?: Record<string, string>
    groups?: PendingLayoutGroup[]
    allowEmptyLedger?: boolean
    /** 顺手把命名表里当前不认的旧下标裁掉。 */
    pruneNaming?: boolean
    resume?: boolean
  }) =>
    post<{
      ok: true
      written: { path: string; count: number }[]
      job: Job | null
      note?: string
      /** 续跑从哪一步开始（补进去的输入由这一步消费）。 */
      resumedFrom?: string
    }>("/api/confirm", body),
  /** 分组表缺失或被拒后，按同一份布局输入叫模型分组，并可与这一停点的其它人工输入一起写回。 */
  layoutGroupsSuggest: (body: {
    projectRoot: string
    target: string
    mode?: string
    taskId?: string
    runId?: string
    naming?: { index: number; name: string; comment: string; fromDsl?: boolean }[]
    translations?: Record<string, string>
    glossary?: Record<string, string>
    allowEmptyLedger?: boolean
    pruneNaming?: boolean
    resume: boolean
  }) =>
    post<{
      ok: true
      groups: PendingLayoutGroup[]
      written: { path: string; count: number }[]
      job: Job | null
      note?: string
      resumedFrom?: string
    }>("/api/layout-groups/suggest", body),
  board: () => request<{ ok: true; board: Board }>("/api/board"),
  projectPages: (projectRoot: string) =>
    request<{ ok: true; pages: ProjectPages }>(
      "/api/project/pages?projectRoot=" + encodeURIComponent(projectRoot)
    ),
  /** Target → 区域前缀与语义名：完整性判据在后端，界面只读结论。 */
  identityPrefix: (target: string) =>
    request<{ ok: true } & IdentityTargetParts>("/api/identity/prefix?target=" + encodeURIComponent(target)),
  /** 从链接取设计页名（中文原名，如「停止调整」）：Target 由它翻译 + 区域前缀得到。 */
  designPageName: (link: string) =>
    post<{ ok: true; pageName: string; rootId: string }>("/api/design/page-name", { link }),
  identityCandidates: (body: {
    projectRoot: string
    pageName: string
    useAi?: boolean
    ui?: string
    link?: string
    autoAdopt?: boolean
  }) =>
    post<{ ok: true } & IdentityCandidates>("/api/identity/candidates", body),
  identityApply: (body: IdentityApplyBody) =>
    post<{ ok: true; registryPath: string; entry: IdentityRegistryEntry; replaced: boolean }>("/api/identity/apply", body),
  identityApplyBatch: (projectRoot: string, entries: IdentityApplyEntry[]) =>
    post<{ ok: true; registryPath: string; entries: IdentityRegistryEntry[]; replaced: boolean[] }>("/api/identity/apply-batch", {
      projectRoot,
      entries
    }),
  boardAdd: (body: BoardAddBody) => post<{ ok: true; board: Board; created: string[] }>("/api/board/add", body),
  boardStart: (id = "") => post<{ ok: true; board: Board }>("/api/board/start", { id }),
  boardStop: (id: string) => post<{ ok: true; board: Board }>("/api/board/stop", { id }),
  boardRemove: (id: string) => post<{ ok: true; board: Board }>("/api/board/remove", { id }),
  boardMerge: (id: string) => post<{ ok: true; board: Board; task: BoardTask }>("/api/board/merge", { id }),
  /** 冲突逐文件裁决；pick：mine 以本任务为准 / main 保留主工程 / clear 撤销选择。 */
  boardResolve: (id: string, path: string, pick: "mine" | "main" | "clear") =>
    post<{ ok: true; board: Board; task: BoardTask }>("/api/board/resolve", { id, path, pick }),
  boardMergeAll: (projectRoot: string) => post<{ ok: true; board: Board }>("/api/board/merge-all", { projectRoot }),
  boardClear: (states: string[]) => post<{ ok: true; board: Board }>("/api/board/clear", { states }),
  /** 清空一个「工程 + 区域」下的任务（侧边栏区域行的动作）；有任务在跑时后端会拒绝。 */
  boardClearArea: (projectRoot: string, ui: string) =>
    post<{ ok: true; board: Board }>("/api/board/clear-area", { projectRoot, ui }),
  updateStatus: () => request<{ ok: true; status: UpdateStatus }>("/api/update/status"),
  /** 拉远端清单：失败也回 200，原因在 status.error 里。 */
  updateCheck: () => post<{ ok: true; status: UpdateStatus }>("/api/update/check", {}),
  /** 下某一版（新版与历史版本都走它）：清单按那一版的 tag 取，之后同一条下载流程。 */
  updateStage: (version: string) =>
    post<{ ok: true; started: boolean; version: string; note: string; status: UpdateStatus }>("/api/update/stage", {
      version
    }),
  updateApply: (version = "") =>
    post<{ ok: true; version: string; previous: string; restartRequired: boolean; status: UpdateStatus }>(
      "/api/update/apply",
      { version }
    ),
  updateRollback: () =>
    post<{ ok: true; version: string; restartRequired: boolean; status: UpdateStatus }>("/api/update/rollback", {}),
  /*
   * 让当前这一份退出，由监督进程按指针换一份重跑；不监听响应之后的事。
   */
  clientRestart: () => post<{ ok: true; restarting: boolean }>("/api/client/restart", {}),
  /** 附件上传：界面把文件读成 base64 传上来，后端落在 chats/uploads/<批次>/ 下。 */
  agentUpload: (files: { name: string; relativePath?: string; base64: string }[]) =>
    post<{ ok: true; files: UploadedFile[] }>("/api/agent/upload", { files }),
  /** 弹系统文件夹选择框；取消或打不开时 path 为空，reason 里写原因。 */
  pickFolder: () => post<{ ok: boolean; path: string; reason?: string }>("/api/system/pick-folder", {}),
  codexStatus: () => request<{ ok: true; status: CodexStatus }>("/api/codex/status"),
  /** 拉远端发行版描述：失败也回 200，原因在 status.error 里。 */
  codexCheck: () => post<{ ok: true; status: CodexStatus }>("/api/codex/check", {}),
  codexDownload: () =>
    post<{ ok: true; started: boolean; version: string; note: string; status: CodexStatus }>("/api/codex/download", {}),
  /** 版本号为空串 = 用本机检测到的那个。 */
  codexSwitch: (version = "") =>
    post<{ ok: true; version: string; previous: string; status: CodexStatus }>("/api/codex/switch", { version }),
  codexRollback: () => post<{ ok: true; version: string; status: CodexStatus }>("/api/codex/rollback", {}),
  runtimeStatus: () => request<{ ok: true; status: RuntimeStatus }>("/api/runtime/status"),
  /** 缺哪份下哪份；上一次没结束或在跑流水线时 started 为 false，原因在 note。 */
  runtimeDownload: (tool: RuntimeId) =>
    post<{ ok: true; started: boolean; tool: string; note: string; status: RuntimeStatus }>("/api/runtime/download", {
      tool
    }),
  /** 看一眼某个安装包来源（内网镜像基址）下这两个文件在不在；base 留空就用设置里那个。 */
  runtimeProbe: (base: string) =>
    post<{ ok: true; base: string; results: RuntimeProbeResult[] }>("/api/runtime/probe", { base }),
  chatList: () => request<{ ok: true; conversations: ChatSummary[] }>("/api/agent/threads"),
  chatGet: (id: string) =>
    request<{ ok: true; conversation: ChatConversation }>("/api/agent/threads/get?id=" + encodeURIComponent(id)),
  chatNew: (body: { title?: string; projectRoot?: string } = {}) =>
    post<{ ok: true; conversation: ChatConversation; conversations: ChatSummary[] }>("/api/agent/threads/new", body),
  chatRemove: (id: string) => post<{ ok: true; conversations: ChatSummary[] }>("/api/agent/threads/remove", { id })
}

/*
 * 对话：一次提问就是一次 codex exec，后端把进程输出按行写成 NDJSON。
 * 这里逐行读、逐行回调 —— request() 是按整包 JSON 解析的，读不了这条流。
 */
export async function agentChatStream(
  body: {
    prompt: string
    /** 续跑认 thread id；新建的那条对话由后端在首轮里记下。 */
    resume?: string
    /** 落进哪条对话；空串＝后端现开一条并把它的 id 发回来。 */
    conversationId?: string
    /** 这次附上的文件（后端只认自己落下的那些路径）。 */
    attachments?: { path: string; name: string; kind: string }[]
    /** 这次用哪份参考源（代码库与系统提示词一起生效）。 */
    templateId?: string
    projectRoot?: string
    write?: boolean
    writeConfirm?: string
  },
  onEvent: (event: AgentStreamEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  let response: Response
  try {
    response = await fetch("/api/agent/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal
    })
  } catch (error) {
    throw new ApiFailure("OFFLINE", "连不上本地服务", String(error instanceof Error ? error.message : error))
  }

  if (!response.ok) {
    const text = await response.text()
    let failure: { code?: string; message?: string; hint?: string } | null = null
    try {
      failure = (JSON.parse(text) as { error?: { code?: string; message?: string; hint?: string } }).error ?? null
    } catch {
      failure = null
    }
    throw new ApiFailure(failure?.code ?? "HTTP_" + response.status, failure?.message ?? "这次对话没起来", failure?.hint ?? "")
  }

  const reader = response.body?.getReader()
  if (!reader) throw new ApiFailure("NO_STREAM", "这次响应没有可读的流", "")
  const decoder = new TextDecoder()
  let buffer = ""
  const drain = () => {
    let at = buffer.indexOf("\n")
    while (at >= 0) {
      const event = parseAgentStreamLine(buffer.slice(0, at))
      if (event) onEvent(event)
      buffer = buffer.slice(at + 1)
      at = buffer.indexOf("\n")
    }
  }
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) break
    buffer += decoder.decode(chunk.value, { stream: true })
    drain()
  }
  buffer += decoder.decode()
  drain()
  const tail = parseAgentStreamLine(buffer)
  if (tail) onEvent(tail)
}
