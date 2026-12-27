# Third-party runtime notices

`dsh-engine-mode` bundles **no third-party runtime code**.

Starting from **v3.0.0** the previously embedded runtime implementations were removed:

- `runtime/modules/{sw-cad, catia, cae, office, zotero}`（SolidWorks/AutoCAD、CATIA、Abaqus/CAE、Office、Zotero 运行时）
- `runtime/research`（research-writing 预设与 75 个科研写作技能）
- `runtime/shared`（仅供上述模块使用的宿主 MCP 解析器）

The plugin now ships only original code and relies on DSH host packages (declared as peer dependencies) plus Node.js built-ins.

- Original code: `index.js`, `client.js`, `lib/*.mjs`, `skills/*`, `cordis.patch.yml`, `docs/*`.
- Host packages (not bundled): `@deepseek-ai/cordis`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/schemastery`, `@deepseek-ai/dsh-attachment` (provided by DSH).
- External desktop applications (SolidWorks, AutoCAD, CATIA, Abaqus, Zotero, Office) are **not** bundled and are no longer integrated by this plugin.

No code from `dsh-agent-teams`, Hindsight, or `dsh-purge-community` is required or loaded. Team mailboxes, workspace memory, squad member pool, native Git, intent interception and per-task review are implemented in `lib/native.mjs` / `lib/*.mjs`.

This notice does not relicense any third-party code; any remaining peer packages retain their own licenses.

## Native capability adapters (v1.1.0)

`lib/capabilities/{zotero,office,cad,cae}.mjs` and `lib/abaqus/abaqus_bridge.py` are **first-party original code** authored for this plugin. They use only Node.js built-ins and Windows system facilities (COM via PowerShell, local TCP sockets, Zotero's local HTTP API). They do **not** bundle or depend on any third-party runtime packages. They drive separately-installed desktop applications (SolidWorks/AutoCAD, Abaqus, Microsoft Office/WPS, Zotero); those applications are not bundled and retain their own licences.
