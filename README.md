# dsh-engine-mode · 工程模式

`dsh-engine-mode` 是一个**自包含** DeepSeek Harness（DSH）插件。CAD、CAE、CATIA、Zotero、Office、科研写作、小队协作、跨对话记忆、Git、操作者意图拦截和按任务审核都随本包提供，不要求安装其他 DSH 插件，也没有 npm/GitHub 运行时依赖。

- 完整能力说明：[docs/CAPABILITIES.md](docs/CAPABILITIES.md)
- 插件、工具、存储与外部接口协议：[docs/PROTOCOL.md](docs/PROTOCOL.md)

## 自包含能力

| 能力 | 本插件内部实现 |
|---|---|
| SolidWorks / AutoCAD | `runtime/modules/sw-cad`：MCP、技能、几何/图纸回读与交付检查 |
| CATIA V5 | `runtime/modules/catia`：CATIA MCP 连接与诊断 |
| Abaqus/CAE | `runtime/modules/cae`：原生 `abaqus_*` 工具和 socket bridge |
| Zotero | `runtime/modules/zotero`：本地文献库、证据、笔记与写入权限 |
| Office | `runtime/modules/office`：Word / Excel / PowerPoint COM 自动化 |
| 科研写作 | `runtime/research`：75 个文献检索、精读、综述、论文、引用与审稿技能 |
| 操作者意图与拦截 | `lib/native.mjs` + 工程模式人设：意图优先、冲突/覆盖/高风险操作拦截 |
| 小队分工与互通 | 原生 `engine_team_*` + DSH 核心 `subagent`：信箱、广播、产物哈希与状态 |
| 跨对话承接 | 原生 `engine_memory_*`：同一工作区的本地可搜索记忆 |
| 本地版本管理 | 原生 `engine_git`：status/diff/log/init/checkpoint |
| 格式与风格 | `document-format-studio`、`writing-style-studio` |
| 循环审核 | `engineering-review`：按任务开关、预设身份、修改复审与哈希门禁 |

不加载 `dsh-agent-teams`、Hindsight 或 `dsh-purge-community` 的代码。若旧版外部 SW/CAD、CATIA、CAE、Office、Zotero 插件仍在 profile 中，本包会禁用对应旧行，避免同名工具重复注册；这些旧插件不需要卸载，也不再是本包功能来源。

## 安装

打开 DSH：**插件 → 添加插件**，选择：

```text
D:\Productivity\AI\DeepSeek Harness\dsh-engine-mode
```

安装并启用 `dsh-engine-mode`，然后**新建会话**并选择 **工程模式**（`engine-mode`）。

安装过程不需要联网。外部桌面软件及桥接运行时仍需满足相应要求，例如 SolidWorks、AutoCAD、CATIA、Abaqus、Zotero、Office、Python、.NET 和本地 MCP 服务。`sw-cad` 首次发现已安装 CAD 但缺少其上游服务器时，可能按其内置引导程序补齐服务器；这属于应用运行时，不是 DSH 插件依赖。

## 原生小队

```text
为轴承座设计建立小队：cad 负责建模，reviewer 负责独立审查。
成员通过原生信箱交换尺寸决策和审查意见，产物登记哈希，最后由队长复核。
```

工具：

- `engine_team_create`：建立成员表。
- `engine_team_send`：定向消息或 `to:"*"` 广播。
- `engine_team_inbox`：成员读取定向消息和广播。
- `engine_team_artifact`：登记/列出共享产物及 SHA-256。
- `engine_team_status`：团队状态、消息和产物统计。

核心 `subagent` 负责实际分工，原生信箱负责成员间信息互通。大文件不塞入消息，落盘后登记 artifact。

## 跨对话记忆

- `engine_memory_write`：写入稳定主题，例如 `project-units`、`paper-format`。
- `engine_memory_search`：按标题、标签和正文检索。
- `engine_memory_read`：读取完整记录。

数据保存在当前工作区 `.dsh-engine-mode/memory/`，不向外部服务同步。只有明确写入的内容才会承接；记忆必须回查当前文件和 Git，不能覆盖新证据。

## 原生 Git

```text
engine_git {action:"status"}
engine_git {action:"diff"}
engine_git {action:"log"}
engine_git {action:"init",approve:true}
engine_git {action:"checkpoint",approve:true,message:"checkpoint",files:["deliverables/report.docx"]}
```

`init` 和 `checkpoint` 必须经操作者确认后传 `approve=true`。检查点只接受明确的仓库相对路径；原生工具不暴露 push/reset/rebase。

## 按任务循环审核

审核默认关闭，每项任务独立开启：

```text
为任务 paper-01 开启审核，任务书是 spec.md，交付物是 deliverables/paper.docx。
按任务书合规、学术审稿和数据引用三个身份循环审查，直至通过。
```

状态保存在 `.dsh-engine-mode/review/<task>.json`。每轮绑定任务书和交付物 SHA-256；任何变化都会使旧批准失效。最终 `check` 返回 0 才表示当前文件与批准候选一致。

## 格式模板与写作风格

```powershell
python skills/document-format-studio/scripts/docx_profile.py learn template.docx --output format-profile.json
python skills/document-format-studio/scripts/docx_profile.py update format-profile.json --set 'sections.0.margins.left=1440'
python skills/document-format-studio/scripts/docx_profile.py audit paper.docx --profile format-profile.json

python skills/writing-style-studio/scripts/style_profile.py learn sample.docx --output style-profile.json
python skills/writing-style-studio/scripts/style_profile.py audit draft.txt --profile style-profile.json
```

格式脚本学习 OOXML 样式与节设置；真实 Word 修改使用内置 Office 工具并渲染复核。风格分析是近似、可解释的辅助比较，不承诺降低或绕过 AI 检测。

## 隐私与边界

- 小队、记忆、格式、风格和审核数据均保存在本机工作区。
- 模型仍按 DSH 当前模型路由处理你让它读取的内容。
- 不保存密码或凭据，不向其他工作区自动同步。
- 本包静态与单元测试不代替 CAD/CAE/Office/CATIA 真机验证。
- 上游组件许可证见 `THIRD_PARTY_NOTICES.md` 和各模块随附许可文件。

## 开发验证

```powershell
npm test
```

覆盖自包含清单、内置资源、原生小队、产物哈希、跨对话记忆、Git 批准拦截、DOCX 学习与审计、风格分析及审核循环。

## 许可证

本包原创代码采用 MIT。内置第三方实现保留各自许可证与归属，不被本包重新授权。
