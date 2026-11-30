import { useEffect, useState } from "react"

import { api, type LibraryOption } from "@/lib/api"

/*
 * 组件库清单：来自插件 references/libraries（后端读），创建任务的下拉照它渲染。
 * 读不到（插件未就绪、接口失败）时给空数组：下拉只剩「自动识别」，不挡建任务。
 */
export function useLibraries() {
  const [libraries, setLibraries] = useState<LibraryOption[]>([])
  useEffect(() => {
    let alive = true
    api
      .libraries()
      .then((payload) => {
        if (alive) setLibraries(payload.libraries)
      })
      .catch(() => {
        if (alive) setLibraries([])
      })
    return () => {
      alive = false
    }
  }, [])
  return libraries
}
