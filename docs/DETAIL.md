# Session focus

English | 中文

## English

Session focus adds one entry to the left sidebar. Its panel lists the Sessions
you should look at:

- **Pinned** — Sessions you pinned in the sidebar session list, in pin order.
  Each row leads with a state capsule combining a semantic icon and its text
  label (bolt = answering, hourglass = waiting, envelope = unread, triangle =
  failed unread, check = done); a Session with no active status shows the done
  capsule.
- **Needs attention** — Sessions that are answering, waiting for your input
  (an approval or a plan review), have an unread completion, or whose main
  reply finished while subagents or background tasks still run, most recently
  active first. Archived, blank, and subagent Sessions are excluded from the
  list as rows: delegated subagent tasks are not your own unread work.
- **Recently completed** — Sessions whose answer finished within the last 3
  days and have no remaining background work, newest first, each row leading
  with a coarse "how long ago" label (days, hours, minutes, or "less than 1
  minute"), so a finished Session stays findable before it leaves the focus
  view. Once remaining work settles, the Session moves here automatically.

Background work stays visible: the Host projection `sessionFocus.activity`
folds `job/registered` and `job/settled` lifecycle events to count the
Session's own live background jobs (shell, terminal, workflow); running
subagent descendants are counted separately by walking each Session's
`subagentCatalog` projection and reading the live Session status. Jobs run
inside a subagent belong to that subagent and are not double-counted as the
parent's background tasks. A Session
whose main state is done but still has work shows a blue activity capsule —
subagent running, background task running, or "background work running" when
both exist — with exact counts in its accessible title. While the main state
stays answering, waiting, or unread, compact icon+count badges follow it. The
sidebar pills add a blue background-running count alongside running,
attention, and done, and the quick-button badge includes these Sessions.

Clicking a row opens that Session in the conversation view. A compact focus
button with an attention badge also sits beside New Session, outside the
scroll region, so the entry stays visible above the workspace area; hovering
it shows a name tip. Clicking either quick shortcut opens a non-modal popover
anchored beneath it (about 480px wide, internally scrollable, with no
backdrop): the current conversation stays visible and active behind it, and
the main column never navigates away. Toggling the trigger, choosing the
close button, clicking outside, or pressing Escape dismisses it; choosing a
row opens that Session and closes the popover. The sidebar navigation entry
still opens the full main-column list page. When the desktop sidebar is
collapsed, the same shortcut (with its badge) appears in the frame's top-left
leading controls, directly to the right of the New Session button, and
returns to the sidebar row when the sidebar is reopened. Its visibility is a
General Settings preference (Preferences group), on by default. Each row also
shows the Session's work
directory on the right, tail-truncated so it never leaves the panel; hovering
the row reveals a bubble with the status and the full path, while hovering
the row title previews the Session's latest returned output: the Host
projection `sessionFocus.excerpt` keeps the most recent assistant message
(up to 8000 characters; a longer answer keeps its tail from a line boundary
and is marked as clipped) and the bubble shows it after a short delay,
rendered as Markdown, left-aligned with the title text and opening to the
right on the roomier side of the title. Title and hints stay pinned while
the body scrolls (wheel over the hovered title) whenever the answer is taller
than the room available, so the ending is never cut off or faded out. The
bubble is pointer-transparent: leaving the title closes it at once, and the
rows beneath stay hoverable and clickable even while it is shown. Committed
turns refresh it, in-turn streaming tokens stay invisible for Sessions that
are not open. The sidebar entry shows
icon+number pills for running, attention, active background work, and done
counts (a single glyph on the collapsed rail, preferring running / attention
and otherwise showing the activity glyph).

The panel reads the shared Session status and Workspace state, so it updates
live as Sessions start, finish, or complete turns. Reading marks and pinning
stay with the built-in session list; this panel only summarizes.

## 中文

会话聚焦在左侧边栏添加一个入口，面板汇总值得你查看的会话：

- **置顶** — 你在侧边栏会话列表中置顶的会话，按置顶顺序排列。
  每行行首为"图标+文字"状态胶囊（闪电=正在回答、沙漏=等待交互、
  信封=未读、三角=失败未读、对勾=已完成）；无活动状态的会话显示
  已完成胶囊。
- **需要关注** — 正在回答、等待你处理（审批或计划审阅）、有未读完成轮次，
  或主对话已完成但仍有子智能体 / 后台任务运行的会话，按最近活跃排序。
  已归档、空白以及子代理会话不会作为列表行列出：子代理承接的委托任务不属于
  你本人的未读工作。
- **最近完成** — 最近 3 天内回答完成且没有剩余后台工作的会话，按最近时间倒序；
  行首显示粗粒度相对时间（天 / 小时 / 分钟 / 不足 1 分钟）：刚跑完的会话不会
  静默消失，方便回找。剩余后台工作全部结束后会自动移入这里。

后台活动同样可见：“后台任务”只统计会话自己拥有的任务——Host 投影
`sessionFocus.activity` 折叠本会话的 `job/registered` 与 `job/settled` 生命周期
事件（覆盖 shell、终端、workflow 等）；运行中的子智能体会话则沿各会话的
`subagentCatalog` 投影递归查找，并以实时会话状态表判断是否运行。子智能体内部
执行的命令属于该子智能体自身，不会重复算作父会话的后台任务。主对话已完成
但仍有工作时，行首显示蓝色活动胶囊：子智能体运行中、后台任务运行中，或两者都
有时的“后台仍在运行”，精确数量放在标题 / 无障碍标签中；主状态仍为正在回答、
等待交互或未读时，胶囊后追加紧凑的图标+数字小药丸。侧边栏状态药丸新增蓝色
“后台运行中”计数，快捷按钮徽标也会计入这些会话。

点击某一行会打开该会话。"新建会话"行右侧另有一个紧凑聚焦按钮（带需要
关注计数徽标），位于滚动区之外、永远在"工作区"上方可见；悬浮显示名称
当 DSH 侧边栏收起时，同一快捷按钮移到主界面顶部左上角的"新建会话"图标按钮右侧继续显示（同样带需要关注计数徽标），重新展开侧边栏后回到列表上方；悬浮显示名称提示；点击任一快捷按钮会在按钮下方锚定弹出非模态会话列表浮层（约 480px 宽、内部可滚动、无遮罩），当前聊天保持可见可操作、主栏不跳转；再次点击触发按钮、点关闭、点浮层外或按 Esc 收起，点击列表中的会话才打开该会话并关闭浮层；左侧导航行仍打开主栏完整列表页。其显隐可在设置→通用→偏好中配置（默认开启）。悬浮在任务标题文字上
则延迟预览最近返回输出：Host 投影 `sessionFocus.excerpt` 保留最近一条
assistant 消息（最多 8000 字符；超出时从行边界截取尾部并标注已省略更早内容），
按 Markdown 渲染，左对齐于标题文字并向右展开，落在标题上方或下方空间较大的一侧；标题与提示固定，正文
超出可用高度时可在指针停留于标题上时用滚轮滚动查看，结尾不再被截断或渐隐。
气泡鼠标穿透：移开标题立即收起，显示期间气泡下方的列表行仍可直接悬浮与点击；
提交后刷新，轮内流式 token 对未打开的会话不可见。每行右侧显示会话所在工作目录（超长时保留尾部并省略），悬浮该行
弹出气泡：首行状态、次行完整路径。侧边栏入口显示"图标+数字"药丸排
（运行中 / 需要处理 / 已完成）；收起窄栏显示单个语义图标。

面板读取共享的会话状态与工作区数据，随会话开始、结束或完成轮次实时更新。
已读/未读标记与置顶操作仍由内置会话列表负责，本面板只做汇总展示。
