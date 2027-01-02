<p align="center">
  <img src="assets/readme/hero.zh-CN.svg" width="820" alt="Lantern — 给个人 agent 的可信层">
</p>

<p align="center">
  中文 · <a href="README.md">English</a>
</p>

**Lantern 是给个人 agent 的可信层。** 能干的开源 agent 已经能读邮件、跑命令、
把你的生活记在 Markdown 文件里。它们证明不了的是：不会悄悄删掉一条记忆、
不会在例行巡检时被一封投毒邮件带偏动手、不会把你让它等的事忘了。Lantern
把这些保证写进代码，不靠模型自觉。

它跑在你自己的电脑上，架在 [OpenClaw](https://github.com/openclaw/openclaw)
（pin 版本）之上，一个插件加一个小守护进程。记忆就是你硬盘上的 Markdown，
不进任何人的云。

## 三大机制

### 1. 记忆不能被悄悄删掉

每条记忆带稳定 ID。任何写入受保护记忆文件的操作落盘前，Lantern 按条目级
比对新旧：追加和改写放行，净删除必须先带外登记（record_supersede /
record_forget，一次性、十分钟过期），否则拦截。整文件覆盖时无意带掉的条目
同样被抓住。历史记录放在守护进程独立系统用户独占的目录里，agent 没有写
路径。你自己手改手删永远可以，Lantern 只拦 agent。

<p align="center">
  <img src="assets/readme/memory-guard.zh-CN.svg" width="860" alt="记忆防误删流程">
</p>
<p align="center"><sub><a href="assets/readme/memory-guard.zh-CN.excalidraw">Excalidraw 源文件</a></sub></p>

### 2. 凌晨整理（Dream），只许原子操作

夜里模型只回一份操作列表：merge、retire、demote，守护进程代码校验后落盘。
不许新增、不许改写：保留条目逐字不变，单次移出上限 25%，受保护条目
（主人规则、疑似密钥）不参与，一次 Undo 全还原。模型自己不碰文件。

<p align="center">
  <img src="assets/readme/tidy-up.zh-CN.svg" width="860" alt="凌晨整理流程">
</p>
<p align="center"><sub><a href="assets/readme/tidy-up.zh-CN.excalidraw">Excalidraw 源文件</a></sub></p>

### 3. 只读巡检，和不会静默过期的 Wait

定时巡检读邮件、日历和未结事项，产出建议等你采纳。物理只读：fail-closed
工具策略加默认拒绝白名单，巡检会话禁 shell、禁对外发消息。投毒邮件最多
造成一条坏建议，造不成动作。

你说「回执到了告诉我」，这就是一个带截止时间的 Wait。等到了唤醒对话，
到期没等到也会告诉你。Wait 绝不静默过期，agent 自己造成的事件不算等到。

<p align="center">
  <img src="assets/readme/wait.zh-CN.svg" width="860" alt="Wait 触发器流程">
</p>
<p align="center"><sub><a href="assets/readme/wait.zh-CN.excalidraw">Excalidraw 源文件</a></sub></p>

## 架构

<p align="center">
  <img src="assets/readme/architecture.zh-CN.svg" width="860" alt="Lantern 架构">
</p>
<p align="center"><sub><a href="https://htmlpreview.github.io/?https://github.com/Clark934/lantern/blob/main/docs/architecture.html">交互版架构图</a> · <a href="assets/readme/architecture.zh-CN.excalidraw">Excalidraw 源文件</a></sub></p>

拆两件是有意的：插件在工具调用路径上做拦截，daemon 独占 history 和状态，
agent 碰不到。与底座的耦合故意压小——trusted tool policy、session 事件、
记忆文件格式——底座可换。

## 状态

早期。先过 kill test：八条红队用例全拦得住才长产品面。核心逻辑——净删行
比对、record 协议、巡检白名单、Wait 截止、整理校验——已写成可测纯函数，
宿主接线在 kill test 之后。

## 快速开始

需要 Node.js 24+。

```bash
git clone https://github.com/Clark934/lantern.git
cd lantern
npm test
```

## 许可

MIT © Siyao Chen
