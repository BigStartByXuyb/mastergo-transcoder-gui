"use strict";

// 可选组件库清单：插件 references/libraries/<id>/ 下的库表，界面「组件库」下拉照它渲染。
//
// 「能不能选」由库自己说：已登记组件族（componentTemplates.variants 非空）才算可用。
// 空库是占位（还没登记组件族的库，例如刀轮库），界面照列但标不可用 ——
// 与 run-all.ps1 的启动校验同一判据，界面不另写一套。
// 目录结构就是流水线取库时的那一份，库名与显示名都从库里读，客户端不维护词表。

const fs = require("fs");
const path = require("path");

const SKILL_REL = ["skills", "mastergo-to-wpf"];
const LIBRARIES_REL = ["references", "libraries"];

function readJsonIfAny(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  }
  catch {
    return null;
  }
}

function createLibraries(deps) {
  const plugin = deps.plugin;

  function read() {
    const root = path.join(plugin.root, ...SKILL_REL, ...LIBRARIES_REL);
    let entries = [];
    try {
      entries = fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory());
    }
    catch {
      return { libraries: [] };
    }
    const libraries = entries.map((entry) => {
      const dir = path.join(root, entry.name);
      const meta = readJsonIfAny(path.join(dir, "library.json")) || {};
      const components = readJsonIfAny(path.join(dir, "components.json")) || {};
      const variants = components.componentTemplates && components.componentTemplates.variants;
      const count = variants && typeof variants === "object" ? Object.keys(variants).length : 0;
      return {
        id: String(meta.id || entry.name),
        name: String(meta.name || entry.name),
        variants: count,
        usable: count > 0
      };
    });
    libraries.sort((a, b) => a.id.localeCompare(b.id));
    return { libraries };
  }

  return { read };
}

module.exports = { createLibraries };
