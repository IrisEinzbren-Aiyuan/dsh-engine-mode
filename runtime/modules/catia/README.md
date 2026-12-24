# dsh-catia-mcp

Profile plugin that registers [daiemon12/catia-v5-mcp-server](https://github.com/daiemon12/catia-v5-mcp-server)
as a dsh MCP server row named `catia`.

- Upstream server: `C:\Users\19191\.dsh\catia-v5-mcp-server` (Python, `pip install -e .`, venv `.venv`)
- Launched as: `<repo>\.venv\Scripts\python.exe -m catia_mcp` (stdio, 111 tools)
- MCP namespace: `catia` → tools `mcp__catia__*` / `catia_connect`, `catia_diagnose`, `catia_pad`, …
- Row config: `serverName: catia`, `toolCallTimeoutMs: 180000`, `failOnStartupError: false`
  (no CATIA installed is a normal state, so it must not break dsh startup)

## How it is wired

`dsh.profile.bundles` in `%USERPROFILE%\.dsh\profiles\desktop\package.json` lists
`dsh-catia-mcp`; the bundle patch `cordis.patch.yml` inserts the plugin row, and
`lib/index.js:apply` loads the host's own `@deepseek-ai/dsh-mcp-client` and calls
`ctx.plugin(McpClient, config)` — the same shape as `dsh-sw-cad`.

## Reinstall upstream

```
python -m venv C:\Users\19191\.dsh\catia-v5-mcp-server\.venv
C:\Users\19191\.dsh\catia-v5-mcp-server\.venv\Scripts\python.exe -m pip install -e C:\Users\19191\.dsh\catia-v5-mcp-server
```

## Disable / remove

1. Remove `"dsh-catia-mcp"` from `dsh.profile.bundles` and from `dependencies`
   in `%USERPROFILE%\.dsh\profiles\desktop\package.json`.
2. Delete the junction `%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-catia-mcp`.
3. Restart dsh (or reload the profile) — the `catia` tools disappear.

Backups taken during install: `package.json.bak-catia`, `cordis.patch.yml.bak-catia`.
