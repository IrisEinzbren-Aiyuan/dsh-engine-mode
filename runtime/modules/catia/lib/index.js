// dsh-catia-mcp plugin entry point.
//
// Same shape as dsh-sw-cad (the proven profile plugin that registers the
// autocad/solidworks MCP rows): load the *host's* own @deepseek-ai/dsh-mcp-client
// (it lives inside app.asar, so a bare import from here cannot see it), then
// register one MCP client row pointing at the local catia-v5-mcp-server venv.
//
// The server itself is pure Python + pywin32: `python -m catia_mcp` speaks MCP
// over stdio and exposes 111 tools. It starts fine on a machine with no CATIA
// installed; only catia_connect/diagnose then report the missing session, so
// failOnStartupError stays false — a missing CATIA must not kill dsh startup.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { loadMcpClient } from "./mcp-client.mjs";

const McpClient = await loadMcpClient();

export const name = "dsh-catia-mcp";
// Wait for the same services the MCP client needs.
export const inject = McpClient.inject;

const LOG_PREFIX = "[dsh-catia-mcp]";

// Where the upstream server was installed: repo checkout + editable pip install.
const REPO = path.join(os.homedir(), ".dsh", "catia-v5-mcp-server");
const PYTHON = path.join(REPO, ".venv", "Scripts", "python.exe");

function say(message) {
  console.log(`${LOG_PREFIX} ${message}`);
}

function catiaConfig() {
  if (!fs.existsSync(PYTHON)) {
    throw new Error(
      `${LOG_PREFIX} the catia-v5-mcp-server venv is missing (${PYTHON}).\n` +
        `Reinstall it with:\n` +
        `  python -m venv "${REPO}\\.venv" && "${REPO}\\.venv\\Scripts\\python.exe" -m pip install -e "${REPO}"`,
    );
  }
  return {
    serverName: "catia",
    transport: "stdio",
    command: PYTHON,
    args: ["-m", "catia_mcp"],
    env: {
      PYTHONUNBUFFERED: "1",
      PYTHONIOENCODING: "utf-8",
      // No CATIA on this machine is a normal state, not a startup failure.
    },
    toolCallTimeoutMs: 180000,
    failOnStartupError: false,
    reconnect: { enabled: true, initialDelayMs: 500, maxDelayMs: 30000, maxAttempts: 10 },
  };
}

export function apply(ctx) {
  const config = catiaConfig();
  ctx.plugin(McpClient, config);
  say(`registered catia (${config.command} ${config.args.join(" ")})`);
}
