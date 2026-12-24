# Third-party runtime notices

`dsh-engine-mode` is self-contained with respect to DSH plugins. It embeds the following runtime implementations instead of requiring their plugin bundles to be installed.

| Internal component | Upstream | Version | Declared license |
|---|---|---:|---|
| `runtime/modules/sw-cad` | `dsh-sw-cad` | 3.3.4 | MIT |
| `runtime/modules/catia` | `dsh-catia-mcp` | 0.1.0 | MIT |
| `runtime/modules/cae` | `dsh-cae-agent` | 0.2.3 | MIT; see bundled NOTICE |
| `runtime/modules/office` | `@copylee/dsh-office` | 1.2.2 | MIT |
| `runtime/modules/zotero` | `dsh-plugin-zotero` | 2.0.8 | MIT |
| `runtime/research` | `lxwang98/research-writing-preset` | 1.3.3 | MIT for original composition; individual skills retain their own licenses |

Each module includes an `ENGINE-PROVENANCE.json`. Available upstream license and notice files are preserved beside the corresponding code. Research-writing skills and their `LICENSES` directory retain upstream attribution and license boundaries. The seven license-gated extras fetched by the upstream `install-extra.ps1` are not included.

No code from `dsh-agent-teams`, Hindsight, or `dsh-purge-community` is required or loaded. Team mailboxes, workspace memory, native Git, and operator-intent rules are implemented in `lib/native.mjs`.

This notice does not relicense third-party code. External applications and runtime bridges retain their own licenses and prerequisites.
