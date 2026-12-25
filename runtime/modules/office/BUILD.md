# office 模块构建与来源

## 来源
- 上游：`https://github.com/copylee711/dsh-office`
- Vendored commit：见 `.upstream-commit`（`49b6582f1fd577ca9cfda2103f16ee042b93249c`）
- 本模块是该插件在 dsh-engine-mode 内的原生内嵌版：`lib/index.js` 是 engine-mode 身份门面，
  真正实现是 `lib/office-core.js`。

## 结构说明
- `src/`（11 个 `.ts`）**本身就是按职责拆分的**：`tools.ts` / `format.ts` / `omml.ts` /
  `prompt.ts` / `settings.ts` / `helper-client.ts` / `index.ts` / `client/*`。
- `lib/office-core.js` 是 `tsdown` 打包产物（把 `src/` 及**内联的宿主库**合并为单文件）。
  `tsdown.config.ts` 中 `deps.onlyBundle:false` 是**有意内联** DSH 宿主库（避免绑定宿主 rc 版本），
  这正是单文件体积偏大的根因——**它是生成物，不是“坏设计的大文件”**。
- `helper/OfficeHelper.cs`：由 `office-core.js` 在运行时用系统 `csc.exe` 编译（按源码哈希缓存 DLL），
  同属生成/平台相关代码。

## 重新生成 office-core.js
```powershell
# 在本模块目录
pnpm install
pnpm build          # tsc && tsdown -> 生成 lib/index.js（以及 lib/client.js）
# tsdown 的 host 入口 outDir=lib、产物为 lib/index.js；
# 用它覆盖 lib/office-core.js（门面 lib/index.js 若导出名有变需同步）
Copy-Item lib/index.js lib/office-core.js -Force
```
> 若想真正“减小体积”，可在 `tsdown.config.ts` 把宿主库 `@deepseek-ai/*` 设为 external（不内联），
> 但这会让插件依赖宿主提供的库版本，需权衡兼容性。

## 为什么没有手工拆分 lib/office-core.js
手工按 `//#region` 切割扁平化 bundle 会破坏共享顶层作用域与函数互引，属高风险反模式；
正确做法是从 `src/` 重新构建（如上）。
