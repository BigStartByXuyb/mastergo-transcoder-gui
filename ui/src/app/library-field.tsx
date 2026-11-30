import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { LibraryOption } from "@/lib/api"
import { AUTO_LIBRARY } from "@/lib/board-form"

/*
 * 组件库这一项：默认自动识别；已登记组件族的库可选，空库照列但不可选。
 * 清单来自插件 references/libraries（/api/libraries），界面不维护库名；
 * 「能不能选」与 run-all.ps1 的启动校验同一判据（componentTemplates.variants 非空）。
 */
export function LibraryField(props: {
  value: string
  libraries: LibraryOption[]
  onChange: (library: string) => void
}) {
  const known = props.libraries.find((item) => item.id === props.value)
  const isAuto = props.value === AUTO_LIBRARY
  const display = isAuto ? "自动识别" : known ? known.name : props.value
  const hint = isAuto
    ? "跑完「取数 + 结构化快照」后，按设计稿里的组件实例逐库打分，选命中数最高的库；命中不了会当场报错，不猜。"
    : !known
      ? "插件里没有这个库；跑起来会失败，换一个或选自动识别。"
      : !known.usable
        ? "这个库还没有登记组件族，不能用于转换。"
        : "这次任务固定用这个库。"
  return (
    <div className="flex flex-col gap-2">
      <Label>组件库</Label>
      <Select value={props.value || AUTO_LIBRARY} onValueChange={props.onChange}>
        <SelectTrigger className="w-full">
          <SelectValue>{display}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTO_LIBRARY}>自动识别（按设计稿的组件判定）</SelectItem>
          {props.libraries.map((item) => (
            <SelectItem key={item.id} value={item.id} disabled={!item.usable}>
              {item.name}
              {item.usable ? "" : "（未登记组件族）"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-muted-foreground text-xs">{hint}</p>
    </div>
  )
}
