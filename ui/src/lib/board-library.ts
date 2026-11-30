import type { BoardTask } from "@/lib/api"
import { AUTO_LIBRARY } from "@/lib/board-form"

/*
 * 组件库的展示口径（任务详情与区域页共用一部）：
 *   auto        → 「自动」（这次运行已定库时再接「→ <库>」）
 *   库 id       → 原样
 *   空串        → 「默认」（老任务没有这个字段，插件按默认库跑）
 * 实际用哪个库由后端解析插件 stdout 得到（BoardTask.libraryResolved），界面不自己推。
 */
export function libraryLabelOf(task: Pick<BoardTask, "request" | "libraryResolved">): string {
  const requested = String(task.request.library || "")
  if (!requested) return task.libraryResolved ? "默认 → " + task.libraryResolved : "默认"
  if (requested === AUTO_LIBRARY) return task.libraryResolved ? "自动 → " + task.libraryResolved : "自动"
  return requested
}
