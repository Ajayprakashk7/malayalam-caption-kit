# Local MCP host interoperability

One stdio server, 16 tools in the unreleased 2.2.0 candidate (14 in published 2.1.0), no credentials, no provider-specific SDK in the adapter. Build the reviewed source checkout first:

```sh
npm ci --ignore-scripts
npm run build
npm ci --prefix mcp --ignore-scripts
npm test --prefix mcp
# Optional: npm run build:shape
```

Replace `/absolute/path/to/node` with the installed Node 20+ executable and `/absolute/path/to/malayalam-caption-kit` with the reviewed checkout or the built desktop package's `server/` directory. Use absolute paths because hosts need not launch from the project directory. Do not copy credentials into these examples. Retain the host's normal tool confirmations.

## Compatibility and observed results

Historical Mac host-discovery qualification (30 December 2026): earlier source branch with the eleven-tool contract; this table is not a fresh 16-tool host qualification. Host discovery used fresh temporary configurations, a network-denied process sandbox and no login or inference requests. No persistent configuration or app installation was changed.

| Host | Documented route | Actual qualification |
|---|---|---|
| Codex CLI / local app-server | Stdio via `mcp_servers` | Installed 0.180.0; isolated CLI lists server enabled. Actual local app-server initialized and `mcpServerStatus/list` discovered all 11 tools and advertised capabilities. No model/tool-selection trial in that historical check. Later project-scoped Codex sessions selected native title and cue-overlay tools; see the root README. This does not certify other hosts or every tool. |
| Claude Code | Local stdio / project or local scope | Installed 2.1.241; project config correctly pending approval. Isolated local-scope configuration: actual health check connected. No model/tool-selection trial. |
| Gemini CLI | Project `.gemini/settings.json` and `mcpServers` | Installed 0.46.0 recognized the stdio server; untrusted test project correctly disabled it. Connection not certified. Gemini CLI is moving to Antigravity. |
| Google Antigravity | Workspace `.agents/mcp_config.json`, or user profile | Desktop 2.43.1 installed; no `agy` on PATH. Documentation verified; host connection not tested. |
| Claude Desktop | Local stdio JSON config or desktop extension | Desktop 5.11492.5 installed; documentation verified; actual GUI installation not tested. Remote custom connectors are a separate cloud mechanism. |
| ChatGPT desktop | Local-executor plugin in a supported local thread | Desktop 26.1218.102019 installed; portable candidate packaged; GUI installation not performed. Public local-MCP submissions require partner allowlisting. |
| ChatGPT web / cloud | Authenticated reachable Streamable HTTP or private Secure MCP Tunnel | No remote endpoint, tunnel, account authorization, or model invocation tested. |
| Muse / JARVIS | Connector submission: endpoint, auth/scopes, business/security/privacy review and test account | Official connector requirements verified. No documented native local stdio setup found; no submitted connector or actual MCP installation claim. |

The isolated Codex discovery used the official [app-server MCP status method](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md#mcp-server-status), not a model-generated claim. The independent SDK suite checks actual stdio handshake, schemas, strict arguments, real PNG, ASS, archive receipts and cancellation. Host-specific image/resource delivery and model tool choice still require supervised host tests.

## Portable local configurations

### Codex

Trusted project `.codex/config.toml` (or user config if deliberately chosen). [Official documentation](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).

```toml
[mcp_servers.malayalam-caption-kit]
command = "/absolute/path/to/node"
args = ["/absolute/path/to/malayalam-caption-kit/mcp/server.mjs"]
```

`codex mcp list` checks configured entries; actual tool discovery is a separate runtime operation.

### Claude Code

[Official documentation](https://code.claude.com/docs/en/mcp). Use the local scope for this project or choose shared project scope only intentionally. This command writes host configuration, so run it only when ready to connect:

```sh
claude mcp add --scope local malayalam-caption-kit -- /absolute/path/to/node /absolute/path/to/malayalam-caption-kit/mcp/server.mjs
claude mcp list
```

### Gemini CLI, Antigravity, Claude Desktop

For Gemini use a trusted project `.gemini/settings.json`. For Antigravity use trusted workspace `.agents/mcp_config.json`. For Claude Desktop use its Settings / Developer / Edit Config facility (macOS `~/Library/Application Support/Claude/claude_desktop_config.json`). Merge this entry into the existing `mcpServers` object, rather than replacing other configured servers:

```json
{
  "mcpServers": {
    "malayalam-caption-kit": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/malayalam-caption-kit/mcp/server.mjs"]
    }
  }
}
```

Follow each host's workspace trust and restart/refresh prompts; never disable trust globally. Official references: [Gemini MCP](https://geminicli.com/docs/tools/mcp-server/), [Gemini migration](https://antigravity.google/docs/cli/gcli-migration/), [Antigravity MCP](https://antigravity.google/docs/mcp/), [Claude Desktop local MCP](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), [protocol local setup](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers).

### ChatGPT

Build the portable desktop plugin candidate using [the source builder](../desktop-plugin/README.md). Use [official package and local marketplace guidance](https://developers.openai.com/plugins/build/plugins). A desktop candidate is not a public listing: [desktop-only submission](https://developers.openai.com/plugins/deploy/desktop-only) requires approved partner status and organization allowlisting. 

For cloud ChatGPT, use [custom MCP connection guidance](https://developers.openai.com/plugins/deploy/connect-chatgpt) and [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) if eligible. The tunnel is outbound and private; public remote distribution requires a stable public HTTPS endpoint plus review and supported authentication. The local server currently exposes neither HTTP nor a tunnel.

### Muse / JARVIS

[Official Muse connector guidelines](https://platform.muse.ai/docs) require an endpoint, authentication setup, scope, use-case docs and a reviewable account. Supported transport and exact client connection settings must be verified with Muse before building any remote bridge. Do not expose the Mac, create an invented integration API, or present the stdio server as a confirmed Muse connector.
