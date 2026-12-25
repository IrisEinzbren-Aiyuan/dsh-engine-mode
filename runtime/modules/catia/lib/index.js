// dsh-engine-mode · CATIA V5 原生模块
//
// 由 cordis.patch.yml 以 ./runtime/modules/catia/lib/index.js 直接加载，不依赖任何外部 DSH 插件。
// 复用引擎级共享的宿主 MCP 客户端解析器（runtime/shared/host-mcp.mjs），
// 把一个指向本机 catia-v5-mcp-server venv 的 MCP server 行注册到宿主（serverName = catia）。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { loadMcpClient } from '../../../shared/host-mcp.mjs'

const McpClient = await loadMcpClient()

export const name = 'dsh-engine-mode-catia'
export const inject = McpClient.inject

const LOG = '[engine-mode:catia]'
// catia-v5-mcp-server 的可编辑安装位置（repo 检出 + pip install -e）。
const SERVER_REPO = path.join(os.homedir(), '.dsh', 'catia-v5-mcp-server')
const SERVER_PYTHON = path.join(SERVER_REPO, '.venv', 'Scripts', 'python.exe')
// 命名常量，避免魔法数字散落。
const TOOL_CALL_TIMEOUT_MS = 180000
const RECONNECT = Object.freeze({ enabled: true, initialDelayMs: 500, maxDelayMs: 30000, maxAttempts: 10 })

function serverConfig() {
  if (!fs.existsSync(SERVER_PYTHON)) {
    throw new Error(
      LOG + ' 缺少 catia-v5-mcp-server 的 venv（' + SERVER_PYTHON + '）。\n' +
        '重建：\n  python -m venv "' + SERVER_REPO + '\\.venv"\n' +
        '  "' + SERVER_PYTHON + '" -m pip install -e "' + SERVER_REPO + '"',
    )
  }
  return {
    serverName: 'catia',
    transport: 'stdio',
    command: SERVER_PYTHON,
    args: ['-m', 'catia_mcp'],
    env: { PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8' },
    toolCallTimeoutMs: TOOL_CALL_TIMEOUT_MS,
    // 本机未安装 CATIA 属正常状态，不得阻断 dsh 启动。
    failOnStartupError: false,
    reconnect: { ...RECONNECT },
  }
}

export function apply(ctx) {
  const config = serverConfig()
  ctx.plugin(McpClient, config)
  console.log(LOG + ' registered catia (' + config.command + ' ' + config.args.join(' ') + ')')
}
