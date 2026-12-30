# Malayalam Caption Kit — MCP adapter

One local, provider-neutral Model Context Protocol server for the same Unicode font catalog, title renderer and subtitle engine as the CLI and [public gallery](https://ajayprakashk7.github.io/malayalam-caption-kit/). No API key, external service, arbitrary file paths, or model-specific SDK. The optional adapter has separately locked MCP SDK dependencies; the CLI remains zero-runtime-dependency.

## Install from the reviewed source

Clone the repository, then select the branch/tag containing this adapter. Until merged, use PR #6's review branch.

```sh
npm ci --ignore-scripts
npm run build
# Optional native Pango/Cairo tools; prerequisites described in root README
npm run build:shape
npm ci --prefix mcp --ignore-scripts
npm test --prefix mcp
```

Launch locally with `node /absolute/path/to/malayalam-caption-kit/mcp/server.mjs`. stdout is reserved for standard MCP messages. The server uses inline text inputs and never creates persistent user files; the native renderer uses isolated temporary outputs. No remote listener or network access.

## Tools

| Tool | Output |
|---|---|
| mck_capabilities | Version, supported frames, local native helper presence |
| mck_search_catalog | Paged search across fonts, caption and title styles |
| mck_query_database | Composable structured filters, provenance and bounded corpus evidence |
| mck_browser_fonts | Separately licensed browser-only color font metadata and axis ranges |
| mck_font_details | Exact family, licenses, source, font SHA-256 |
| mck_compare_fonts | Actual Pango widths and fit, missing/fallback evidence |
| mck_check_captions | Timing and grapheme-based QC for SRT/VTT |
| mck_recommend_typography | Actual render/fit results ranked by catalog mood |
| mck_render_title | Actual transparent PNG image + size and SHA-256 |
| mck_render_title_lockup | Measured bilingual transparent PNG, role bounds and SHA-256 |
| mck_export_captions | Complete measured ASS text + receipt |
| mck_build_production_pack | Actual ZIP receipt and opt-in embedded archive |

The native operations fail clearly when optional native tools are not built. Use exact catalog style/family IDs. One native compute request at a time, 25-second cancellation budget (POSIX subprocess group teardown; Windows native helpers are not certified). The server owns a private temporary directory per operation and removes it after normal completion, cancellation, client disconnect or graceful server termination. An uncatchable system/process kill can leave temporary data behind; the server cannot promise cleanup in that case. Up to 100 subtitle cues per MCP call; split longer documents or use CLI. An embedded ZIP may not be supported by every client; the CLI is the reliable fallback. A positive fit check is not visual, linguistic, or final-video approval.

## Client setup (examples, not installed)

Use an absolute path and the installed Node executable. Only enable the specific server inside the relevant project. Do not paste credentials into a config file.

Common local stdio JSON shape for clients such as Claude Desktop or Gemini CLI that accept `mcpServers`:

```json
{
  "mcpServers": {
    "malayalam-caption-kit": {
      "command": "node",
      "args": ["/absolute/path/to/malayalam-caption-kit/mcp/server.mjs"]
    }
  }
}
```

Codex project-local TOML example:

```toml
[mcp_servers.malayalam-caption-kit]
command = "node"
args = ["/absolute/path/to/malayalam-caption-kit/mcp/server.mjs"]
```

The actual config syntax, user approval and availability depend on the host version. This is a protocol-tested server, not a certified listing in any platform marketplace.

## Future connector architecture

- **Local clients:** stdio, same catalog and engine, client-specific configuration. [Gemini CLI MCP docs](https://geminicli.com/docs/tools/mcp-server/).
- **ChatGPT:** [plugin connection guidance](https://developers.openai.com/plugins/deploy/connect-chatgpt); private Secure MCP Tunnel or authenticated, stable HTTPS Streamable HTTP for public submission; subject to account/workspace policies.
- **Muse/JARVIS:** [official connector guidelines](https://platform.muse.ai/docs); needs supported external endpoint, test plan, auth/permissions and review. No claim of installation or approval.
- **Other MCP clients:** use standard protocol tools, resources, versioning and capability negotiation; test transferable image/text/embedded resource content in each real host.
- **Public site:** GitHub Pages is intentionally static, not an MCP endpoint. It does not expose the host Mac or native processing.

For any future network service: separate read-only public catalog from authenticated, quota-limited compute tools; bound bodies, concurrency and output size; fail closed for unverified fonts, redact logs, never expose credentials/file access, validate output independently. Do not expose the local stdio server directly to the internet.

## Acceptance evidence

The automated SDK client tests initialize a real subprocess, list tools, call strict validation and catalog search, reject malformed/path-shaped input, render a real PNG and check its dimensions/hash, make measured ASS and verify ZIP signatures/hash. Native tests skip with an explicit reason if helpers are missing.

The machine-readable [tool contract](tool-contract.json) is exported from the actual MCP server's tools/list response and checked during SDK tests. If changing a tool, review compatibility, bump the adapter version when appropriate, and regenerate the contract into a new file before replacing it.
