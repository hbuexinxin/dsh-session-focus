<div align="center">

# 会话聚焦 · Session focus

**简体中文** | [English](#english)

[![DSH](https://img.shields.io/badge/DeepSeek%20Harness-%E2%89%A50.3.0--rc.1-5B7CFA)](https://github.com/hbuexinxin/dsh-session-focus)
[![Platform](https://img.shields.io/badge/platform-Web%20%2F%20Desktop-6E7781)](https://github.com/hbuexinxin/dsh-session-focus)

一个 DeepSeek Harness 侧边栏插件：把**置顶**与**需要关注**（正在回答 / 等待交互 / 未读）的会话汇聚到左侧栏的一个入口里，随状态实时更新。

![Session focus 预览：左侧栏入口与面板分区](docs/preview.svg)

</div>

## ✨ 功能特性

- **左侧栏独立入口** —— 在 Plugins / Schedules 等入口旁新增"会话聚焦"图标行，标签随界面语言切换（支持中、英、日、法、德、俄、葡、西 8 种语言）。
- **三个分区**
  - **置顶**：按置顶顺序列出你手动置顶的会话；无活动状态的会话显示灰色"已完成"图标。
  - **需要关注**：正在回答、等待你处理（审批 / 计划审阅）、有未读完成轮次，或主对话已完成但仍有子智能体 / 后台任务在运行的会话，按最近活跃排序。
  - **最近完成**：最近 3 天内回答完成且没有剩余后台工作的会话，按最近时间倒序；行首显示粗粒度相对时间（"3 天前 / 2 小时前 / 5 分钟前 / 不足 1 分钟"），刚跑完的会话不会静默消失，方便回找。后台工作全部结束后会自动从“需要关注”转入这里。
- **行首状态胶囊（图标 + 文字）** —— 形状即含义、颜色辅助：⚡ 正在回答（图标带 2s 脉冲）、⏳ 等待交互、✉ 未读、⚠ 失败未读、✓ 已完成；主对话虽已完成但仍有工作时，改为蓝色活动胶囊：⑂ 子智能体运行中、▣ 后台任务运行中，两者都有时显示“后台仍在运行”。悬浮胶囊可看精确数量。主状态为正在回答 / 等待 / 未读时，胶囊后另跟紧凑的“⑂ 数字 / ▣ 数字”小药丸标明剩余工作。
- **后台活动感知** —— “后台任务”只统计该会话自己拥有的任务：由 Host 投影 `sessionFocus.activity` 折叠本会话的 `job/registered` / `job/settled` 生命周期事件得出（覆盖 bash、终端、workflow 等）；运行中的子智能体沿各会话的 `subagentCatalog` 递归统计，实时状态以会话状态表为准，子智能体内部执行的命令不会重复算作父会话的后台任务。
- **侧边栏状态药丸** —— 入口行尾部一排"图标+数字"药丸：[⚡运行中] [⏳需要处理] [⑂后台运行中] [✓已完成]；收起窄栏显示单个语义图标（优先运行中 / 需要处理，否则显示后台活动图标）。快捷按钮徽标与“需要关注”计数同样包含后台仍在运行的会话。
- **常驻快捷入口** —— "新建会话"行右侧的紧凑聚焦按钮（带需要关注计数徽标），位于滚动区之外、永远在"工作区"上方可见；当 DSH 侧边栏收起时，同一快捷按钮移到顶部标题区"新建会话"图标按钮的右侧继续显示（同样带需要关注计数徽标），重新展开侧边栏后回到列表上方。悬浮显示名称提示；点击在按钮下方锚定弹出非模态会话列表浮层（约 480px 宽、内部可滚动、无遮罩，当前聊天窗口保持原样、不跳转），再次点击按钮或点击关闭 / 浮层外 / 按 Esc 收起；点击浮层内某一行才打开该会话并收起。左侧栏“会话聚焦”导航行仍打开主栏完整列表页。可在 **设置 → 通用 → 偏好** 中开关（默认开启）。
- **悬浮预览最近输出** —— 鼠标悬浮在任务标题文字上，延迟 250ms 弹出预览气泡：显示最近一条 assistant 输出的完整正文（最多保留 8000 字符；超出时从行边界截取尾部，并明确标注“更早的内容已省略”），按 Markdown 渲染标题、列表、表格、代码块与行内强调。气泡左对齐于标题文字并向右展开，落在标题上方或下方空间较大的一侧；标题与提示固定，正文超出可用高度时可在指针停留于标题上时用滚轮滚动查看，不再用固定行数渐隐截断结尾。气泡是鼠标穿透的：移开标题即收起，不移开标题也能直接悬浮或点击气泡下方的列表项，不会被预览挡住操作。悬浮路径仍显示状态 + 完整路径，互不干扰。摘录由 Host 投影 `sessionFocus.excerpt` 提供，每条 assistant 消息提交后刷新（轮内流式 token 对未打开的会话不可见）。
- **行尾工作目录** —— 每行右侧显示会话所在工作目录（超长保留尾部省略、绝不溢出面板）；悬浮弹出气泡：首行状态、次行完整路径，自动换行且不超出屏幕。
- **数量药丸** —— 存在运行、需要关注或后台活动中的会话时，入口行显示图标+数字药丸排（运行中 / 需要处理 / 后台运行中 / 已完成），一眼获知各状态数量；收起窄栏显示单个语义图标。
- **点击直达** —— 点击任意一行立即打开对应会话。
- **实时且只读** —— 数据来自宿主共享的会话状态表与工作区快照，会话开始、结束、完成轮次时自动刷新；插件不写任何状态、不联网、不收集数据。
- **不打扰** —— 已归档、空白会话以及**子代理会话**（委托任务）不会进入"需要关注"列表；已读/未读标记与置顶操作仍由内置会话列表负责，本插件只做汇总。

## 📦 安装

要求：DeepSeek Harness ≥ `0.3.0-rc.1`。

```sh
git clone https://github.com/hbuexinxin/dsh-session-focus.git
```

然后在 DSH 中打开 **Plugins** 页面 → **Add plugin** → 选择克隆出来的目录（例如 `dsh-session-focus/`）。安装后插件立即生效，并在重启后保留；无需额外配置。

## 🖱️ 使用

1. 在左侧栏点击 **会话聚焦** 入口打开面板。
2. **置顶** 区查看你置顶的会话；**需要关注** 区查看正在回答、等待交互或未读的会话。
3. 行首图标含义：
   | 图标 | 含义 |
   |---|---|
   | ⚡ 闪电 | 会话正在生成回答（图标轻微脉冲） |
   | ⏳ 沙漏 | 有审批或计划审阅在等你 |
   | ✉ 信封 | 有未读的完成轮次 |
   | ⚠ 三角 | 未读轮次以执行错误结束 |
   | ✓ 对勾 | 会话空闲，无待处理事项 |

   悬浮任意行：气泡首行显示状态文字、次行显示完整工作目录路径。
4. 点击任意行打开该会话；入口上的徽标数字 = 当前需要关注的会话总数（含置顶的）。

## ⚙️ 工作原理

面板不订阅会话事件、也不重新扫描日志，而是直接读取客户端已有的三块共享快照：

| 数据 | 来源 | 用途 |
|---|---|---|
| 置顶集合、归档集合 | Workspace 快照（`pinnedSessionIds` / `archivedSessionIds`） | "置顶"分区与过滤 |
| 会话目录、标题、最近活跃 | Session 列表快照（`ids` / `byId`） | 行内容与排序 |
| 运行中 / 等待交互 / 未读 / 失败 | Session 状态表（`useSessionStatus`） | "需要关注"分区与徽标计数 |

子代理会话（`origin: 'subagent'`）按宿主目录规则从"需要关注"中排除；点击行通过 `uiWorkspace.openSession` 走宿主的标准导航。

## 🔧 仓库结构

```
dsh-session-focus/
├── package.json        # 包清单：dsh.bundle 补丁 + dsh.client 声明
├── cordis.patch.yml    # Loader 补丁层：插入 session-focus 行
├── index.js            # Host 半（空实现，渲染全在客户端）
├── client.js           # Client 半：槽位注册、数据筛选、面板渲染
├── icon.svg            # 插件图标
├── locale/*.json       # 8 种语言的 meta 标题/描述
└── docs/
    ├── DETAIL.md       # Plugin Manager 详情页文档
    └── preview.svg     # 本预览图
```

## English

Session focus adds one entry to the DeepSeek Harness left sidebar that gathers
the Sessions worth your attention: **pinned** Sessions and Sessions that are
**answering**, **waiting for input**, or **unread** — with a live count badge,
click-to-open rows, and eight UI languages. It reads shared Session status and
Workspace snapshots only: no session events are subscribed, nothing is
written, no network access, and subagent Sessions are excluded from the
attention list.

Install: clone this repository, then open **Plugins → Add plugin** in DSH and
pick the directory. Requires DeepSeek Harness ≥ `0.3.0-rc.1`. See
[docs/DETAIL.md](docs/DETAIL.md) for the full detail document.

## License

No license declared yet — please open an issue if you plan to reuse this code.