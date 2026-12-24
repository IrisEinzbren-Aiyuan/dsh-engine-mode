/**
 * Zotero 的 profile 目录解析。
 *
 * 只为一件事服务：找到 Zotero 的 profile 目录，再顺着它读 `prefs.js`
 * （`localAPIKeys.json` 的写权限 key、`extensions.zotero.dataDir`）。Zotero
 * 本地 API 不报告这些路径，只能按平台约定读 `profiles.ini` 自己推。
 *
 * **不**解析数据目录：阅读位置已改成插件自己记录，不再从 Zotero 的
 * `storage/<key>/` 里读（`dataDir` 可能是用户改过的任意路径，拿不到可靠值）。
 */
/** Zotero 的 profiles.ini 所在目录（各平台固定，Zotero 未提供查询接口）。 */
export declare function dataRoots(): string[];
/**
 * 解析 `profiles.ini`，拿到所有 profile 目录。
 *
 * 只认 `[Profile*]` 段里的 `Path` / `IsRelative` / `Default`，其余键与用途无关；
 * 解析失败就当没有 profile。
 *
 * `Default=1` 的段排在**最前**：多 profile 的机器上（旧版本残留、测试用档），
 * 按文件顺序取第一个会拿到早就没在用的那个，进而读到它的 `dataDir`。
 */
export declare function parseProfilesIni(text: string, root: string): string[];
/**
 * 丢弃缓存。两种场景：用户刚装/刚启动 Zotero（之前读到空），以及验收脚本要在
 * 同一进程里换一套 profile 布局。
 */
export declare function clearProfileDirsCache(): void;
/** 本机所有 Zotero profile 目录；读不到 `profiles.ini` 时为空（空结果不缓存）。 */
export declare function profileDirs(): Promise<string[]>;
