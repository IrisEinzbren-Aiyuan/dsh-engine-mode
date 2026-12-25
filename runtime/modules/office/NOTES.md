# office 模块（dsh-engine-mode 原生）

`lib/office-core.js` 是**打包生成物**（bundler 输出的单文件，内含 17 个 `//#region` 分块与 188 个顶层函数，仅末尾一处 `export {…}`）。请勿手工编辑或按行拆分：

- 正确做法：从上游 `@copylee/dsh-office` 的 TypeScript 源码重新构建后再进入 `lib/office-core.js`；
  本插件未随包附带其 `src/`，因此当前无法在此就地“拆分/重写”。
- `lib/index.js` 是 engine-mode 身份门面（facade），仅转发导出 `office-core.js` 的 `apply/inject/Config/...`。
- `helper/OfficeHelper.cs` 由 `office-core.js` 用系统 `csc.exe` 编译为按源码哈希缓存的 DLL；同样是生成/平台相关代码，不手工改写。

若需“精简体积/降复杂度”，建议：拿回上游 TS 源码后按能力（open/read/edit/render/save）拆分再打包，而非手工切割扁平化 bundle（会破坏顶层作用域，风险极高）。
