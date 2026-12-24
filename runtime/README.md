# dsh-engine-mode embedded runtime

这些组件是插件发行内容，不在运行时解析或加载其他 DSH 插件。

- `modules/sw-cad`：SolidWorks / AutoCAD 连接、发现、技能和交付检查。
- `modules/catia`：CATIA V5 MCP 连接。
- `modules/cae`：Abaqus/CAE 原生工具与 socket bridge。
- `modules/office`：Word / Excel / PowerPoint COM 自动化。
- `modules/zotero`：Zotero 本地库、证据与写入工具。
- `research`：research-writing-preset v1.3.3 的 75 个随仓库分发技能及脚本。

各模块的 `ENGINE-PROVENANCE.json` 记录上游名称、版本、许可和仓库。第三方许可证随对应模块或 `runtime/research` 保留。DSH 核心服务由宿主提供；SolidWorks、AutoCAD、CATIA、Abaqus、Zotero、Office、Python/.NET 及其上游桥接运行时属于外部软件，不是 DSH 插件依赖。
