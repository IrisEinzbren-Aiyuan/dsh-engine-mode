# Changelog

## 2.3.0

- Add model-enhanced distillation: console upload forms gain a 「使用模型增强蒸馏」 checkbox (`useModel`). The host reads the current default model (`agentDefaultModel.currentSelection()`) and calls `ctx.llm.stream` to produce strict JSON guides stored in profile `modelDistillation` (format: overview/typographyRules/layoutRules/structureRules/warnings; style: tone/sentencePatterns/paragraphStructure/diction/rhetoricalMoves/writingChecklist/caveats). Catalog entries record `modelEnhanced` and `model`; model failures are explicit errors. Local rule distillation remains the default and costs no model tokens.
- Inject a mandatory clarification rule into the engine-mode preset persona: whenever any possible disagreement, ambiguity, uncertainty, multiple valid interpretations, or tradeoff exists, the agent must ask the user (preferring `ask_user_question`) and wait for an explicit reply before acting; it must not assume or decide on the user's behalf.
- Build plugin tool data chains with shared refs: add `engine_ref` (resolve `memory:`, `artifact:`, `team:`, `review:`, `profile:` refs; compact summary by default, `detail:"full"` on demand); `engine_team_send` accepts refs with optional body; team artifacts and memory records persist optional `refs` and return canonical refs; `engine_git checkpoint` resolves artifact refs to paths; `engine_memory_search` returns compact ref/snippet results by default (`detail:"full"` keeps content slices).
- Update docs, manifest checks, console tests (mocked default model) and native tests (cross-tool refs and git artifact checkpoints); bump version to 2.3.0.


## 2.2.0

- Support `.pdf` uploads for both template types: format PDFs distill to an approximate page/font/margin layout profile via the new `pdf_profile.py` (PyMuPDF with pypdf fallback); style PDFs extract readable text through `style_profile.py` (PyMuPDF/pypdf; scanned PDFs without text are rejected with a clear error).
- Add the 「循环审核」 (`reviewLoop`) switch to the console basic configuration (default `false`). When enabled, `lib/native.mjs` injects the engineering-review loop requirement into engine-mode system prompts; the per-task hash gate remains authoritative.
- Extend console and manifest tests for PDF format/style distillation, PDF magic validation, and `reviewLoop` validation; bump plugin version to 2.2.0.


## 2.1.0

- Add a Web client bundle (`client.js`, exported as `./client`, declared in `dsh.client`): registers a left-sidebar entry named 「工程模式」 (`sidebar.panellist`) and a matching main-area console page (`main`).
- Add the console page with three tabs: basic configuration, paper-format templates, and writing-style templates. It supports uploading `.docx` format templates and `.txt`/`.md`/`.docx` style samples, one-click distillation via the bundled Python scripts, setting defaults, and deleting templates.
- Add the host console API (`lib/console.mjs`, row `engine-mode-console`): `/engine-mode-console/api/state`, `/config`, `/learn/format`, `/learn/style`, `/delete`. Uses DSH webServer routes with default authentication and same-origin checks for POST.
- Add `lib/customization.mjs`: local persistence under `<DSH_HOME>/engine-mode/` (configuration, catalogues, sources, distilled profiles); `lib/native.mjs` now injects optional intent-guard rules, custom instructions, and default template paths into engine-mode prompts.
- Add `test/console.test.mjs` covering config validation, real DOCX and TXT distillation, default selection, deletion, route disposal, and client sidebar/main registration. Update tests to `2.1.0`.

## 2.0.1

- Fix desktop startup crash `client bundles not found` caused by embedded CAE, Office, and Zotero packages retaining `dsh.client` metadata while only their Host runtime was shipped.
- Fix `engine-mode` preset mount failure on DSH 0.4.0-alpha.1 (`plan-mode (@deepseek-ai/dsh-plan-mode): PlanModeConfig needs a non-empty section`) by adding the required `config.section` guidance to the embedded plan-mode child.
- Add a manifest regression test that requires the preset's `dsh-plan-mode` child to declare a non-empty `config.section`.
- All embedded modules are now explicitly Host-only.
- Add a manifest regression test that forbids `dsh.client` in every `runtime/modules/*/package.json`.
- Restore and verify the complete 1826-file self-contained source tree, including all 75 research-writing skills.

## 2.0.0

- Self-contained release: embed CAD, CAE, CATIA, Zotero, Office runtime and research-writing skills.
- Replace external Agent Teams, Hindsight, and Purge dependencies with native team mailboxes, workspace memory, and intent rules.
- Add native Git tools and self-contained packaging.
