# Malayalam Caption Kit — MCP adapter

One local, provider-neutral Model Context Protocol server for the same Unicode font catalog, title renderer and subtitle engine as the CLI and [public gallery](https://ajayprakashk7.github.io/malayalam-caption-kit/). No API key, external service, arbitrary file paths, or model-specific SDK. The optional adapter has separately locked MCP SDK dependencies; the CLI remains zero-runtime-dependency.

## Install from the reviewed source

These instructions and the 16-tool list describe the **unreleased 2.2.0 candidate, adapter 0.3.0**. The published [2.1.0 tagged documentation](https://github.com/Ajayprakashk7/malayalam-caption-kit/blob/v2.1.0/mcp/README.md) covers the 14-tool stable adapter and does not expose Glyph Clinic or cue overlays. Use the exact reviewed candidate checkout when following the new examples.

```sh
npm ci --ignore-scripts
npm run build
# Optional native Pango/Cairo tools; prerequisites described in root README
npm run build:shape
npm ci --prefix mcp --ignore-scripts
npm test --prefix mcp
```

If using an extracted npm-format archive instead of the source checkout, compiled core
JavaScript is already included. Skip the root npm install/build; run
`npm ci --prefix mcp --ignore-scripts` (add `--offline` if cached), then
`node scripts/build-shape.mjs` only if native prerequisites are installed and needed.
The adapter is optional, separately locked, and uses no core runtime dependency.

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
| mck_inspect_glyphs | Native glyph cluster fallback/missing evidence, exact parsed-line ranges, full-source alternatives; source text omitted by default |
| mck_check_captions | Timing and grapheme-based QC for SRT/VTT |
| mck_recommend_typography | Actual render/fit results ranked by catalog mood |
| mck_render_title | Actual transparent PNG image + size and SHA-256 |
| mck_plan_typography | Versioned stateless recipe and declared provenance; no render claim |
| mck_render_title_lockup | Measured bilingual transparent PNG, role bounds and SHA-256 |
| mck_export_captions | Complete measured ASS text + receipt |
| mck_build_production_pack | Actual ZIP receipt and opt-in embedded archive |
| mck_build_editor_pack | Portable SRT, transparent title PNG, licensed fonts and placement recipe; optional archive |
| mck_build_cue_overlay_pack | Native transparent PNG cue artwork, exact editable subtitles and frame placement; optional archive |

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

## One-shot JSON adapter (any language or agent host)

The optional MCP package includes its locked SDK client and a one-shot wrapper
which starts the same stdio server, calls the same validated tool, then closes
it. This is not a direct worker bypass. No AI provider SDK or model call is
required. The core CLI still has no runtime dependencies.

```sh
node mcp/invoke.mjs schema
printf '%s' '{"tool":"mck_plan_typography","arguments":{"target":"browser-preview","role":"title","family":"Malini","axes":[{"tag":"wght","value":650}]}}' | node mcp/invoke.mjs call
```

For actual production text use a private stdin pipe and do not put unreleased
script content in shell history or public logs. Up to 128 KiB UTF-8 JSON
request, closed input within five seconds. Exactly one JSON object on stdout.
Exit 0 success, 1 tool error, 2 request/transport/cancellation error. Errors
use stable generic codes without reflecting input. The server still has its
existing native operation limits and cancellation cleanup. This helper does
not publish or write user files.

By default, binary outputs contain a checksum/size receipt, and ASS export
omits the generated subtitle body. For actual asset delivery add
`--include-binary` on title or lockup calls; on production/editor/cue-overlay pack calls also set
`"includeArchive":true` in arguments. Add `--include-text` for the complete ASS
body. For Glyph Clinic source-span disclosure, both `"includeText":true` in arguments and `--include-text` on the one-shot command are required. Explicit binary/ASS results are verified against declared SHA-256 and byte counts.
Do not send those assets or private scripts to a remote model unless the
caller has authorized sharing with that host. Local tools do **not** prove
the host or model keeps your input or results local.

### Stateless typography recipes

`mck_plan_typography` accepts `target` (native/browser-preview), `role`
(title/caption), exact family or native style, named weight, frame profile,
and optional browser axis selections. Exact case-sensitive axis tags,
finite values, declared range and duplicate-axis checks are enforced.
Unknown fields and paths are rejected. A native style fixes its declared
family and named weight. Recipe v2 exposes fixed native axes for Kinetic,
Etched and Risograph, with the numeric wght overriding the nominal bold
label; unlisted native axes are not measured or asserted. Arbitrary native
axis overrides remain rejected. The older native_variable_axes=false
metadata means arbitrary customization, not absence of these fixed presets.
Capability, font details and title-render receipts show fixed preset axes.
Native family-only
recipes support measurement, not arbitrary native output rendering. Browser
plans return declared axis defaults and requested overrides; color display
fonts are browser-preview only and not spoken-caption/ASS/native outputs.
No text was measured or rendered by planning. Font and license digests are
catalog declarations; actual native execution checks local integrity. Every
recipe has a schema version and digest; it stores no user profile or mutable
agent preferences. Save the returned JSON privately only if desired.

### Additional clients

See [client-templates.json](client-templates.json) for source-linked examples
for VS Code new Copilot harness, Copilot CLI, legacy VS Code Local harness,
OpenCode V2, Grok Build (Cursor-style config), Continue Agent mode, Cline,
and LM Studio. These are **documented configuration candidates**, not
host-tested or installed integrations. Substitute absolute Node 20+ and
reviewed server paths; choose only one relevant project/host config. New
VS Code uses workspace-root `.mcp.json`; the old editor-managed
`.vscode/mcp.json` form is deprecated in the Local harness. OpenCode V2
uses `mcp.servers`, not the V1 nesting. The installed OpenCode 1.2.26
uses the older project-local `opencode.json` structure:

```json
{"mcp":{"mck":{"type":"local","command":["/absolute/path/to/node","/absolute/path/to/malayalam-caption-kit/mcp/server.mjs"],"enabled":true}}}
```

The 1.2.26 CLI reported this local server connected over stdio under a
network-denied isolated home, including a symlinked install path. This proves
host discovery/connection, not an LLM invocation. Newer V2 and other templates
remain documented candidates, not host-tested integrations. Do not copy configurations into
every AI client, use auto-approve, or install from unpinned packages.

An Ollama model with tool calls still needs an application-side executor;
the JSON adapter is that portable boundary, but no model runtime or
selection was tested. For true offline privacy, the caller and model must
also run locally. A future authenticated HTTP/OpenAPI adapter can reuse the
same strict registry and versioned response contract; an endpoint is not
included here. See the official
[MCP HTTP authorization specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization),
[MCP security guide](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices)
and [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1) before any deployment.

### One-command project setup and proof

Run from the reviewed engine checkout after building its optional native tools
and installing the locked MCP adapter. Pass the **project directory** (not your
home directory). The default prints the exact proposed configuration and runs
a synthetic native comparison via real stdio; it does not write any config.

```sh
node mcp/setup-project.mjs --project "/path/to/my-project" --client codex
node mcp/setup-project.mjs --project "/path/to/my-project" --client codex --write
```

Supported client IDs: `codex`, `claude`, `gemini`, `antigravity`,
`opencode-v1`, `opencode-v2`, `copilot`, `cursor`. See
[host documentation and evidence](../docs/mcp-host-compatibility.md) and
[additional-client templates](client-templates.json). Choose the documented
syntax matching the host version. Configurations target the canonical Git workspace root (no symlinked path or Git marker);
`--write` first requires successful local native proof, then exclusively publishes a complete new file, never opens or replaces an existing config
(which might contain credentials). If one already exists, review and merge
only the printed entry manually. Do not use this setup helper while another process can replace workspace directories: path checks and atomic leaf publication are not a sandbox against concurrent same-user ancestor replacement. No host trust, global configuration, process
activation or login is performed.

The JSON receipt distinguishes executable-on-PATH, project config status,
actual local tool proof, host discovery and host model invocation. The last
two remain null because the helper intentionally does not run provider hosts
or model calls. An installed GUI without a CLI on PATH can still have a
supported configuration; absence on PATH is not a claim of non-installation.
Follow the printed host-specific verification instructions after opening the
project and reviewing normal trust/tool permission prompts. Then ask, e.g.,
"Make a Malayalam history title from these words; compare fonts and return a
verified transparent PNG using Malayalam Type Studio." The agent should follow
the [canonical skill](../skills/malayalam-type-studio/SKILL.md) and use the
existing local renderer, never synthesize a claimed result.

### Structured caption fit blockers

A real native fit failure now returns a stable bounded diagnosis for the model:
`CAPTION_HORIZONTAL_OVERFLOW` or `CAPTION_GLYPH_COVERAGE`,
`exact-source-lines` or `ass-reflowed-lines`, measured and available width,
size, offending cue/line numbers and at most twenty numeric line records.
No subtitle words are echoed by this diagnostic. Native MCP errors retain
`isError: true`; the JSON bridge keeps `TOOL_FAILED` and exposes the typed
`error.fitFailure`; the CLI returns exit 2 with the JSON diagnosis on stderr.
No artifact was created or original cue changed. Use a different declared
preset and re-measure, or request approval for a grapheme-safe line break.
Do not silently change wording, timing or reduce beyond the supported floor.

Native display-title failures are separate from caption preflight. For a
named title style, the renderer reports the actual last measured ink width,
height and pixel size, with the title-specific ink bounds (78% frame width,
40% frame height). Codes distinguish `TITLE_INK_OVERFLOW`,
`TITLE_GLYPH_COVERAGE`, `TITLE_EMPTY_INK` and `TITLE_ART_BOUNDS`.
These are not interchangeable with caption safe-width or general font
comparison measurements. The MCP error has `structuredContent.fitFailure`,
the one-shot adapter preserves `error.fitFailure`, CLI emits JSON on stderr
and exits 2, and the authenticated local Studio API returns HTTP 400 with
the same diagnosis. All failed outputs remain absent. Try a different
declared style using exactly the original words; if needed, explicitly
approve edited wording or up to two line breaks. A successful alternative
must still be rendered and checked; a failure receipt is not a rendering.


### Native caption overlay handoff

Use the same local operation as the [cue-overlays CLI/API](../docs/cue-overlay-pack.md)
when the destination cannot preserve Malayalam glyph shaping. Supply the actual
plain SRT/VTT, exact caption preset, explicit vertical profile, accurate frame
rate (including supported rational rates) and declared footage duration. No
footage is read, and no source lines or milliseconds are changed.

```json
{"tool":"mck_build_cue_overlay_pack","arguments":{"captions":"1\n00:00:00,001 --> 00:00:03,999\nകേരളം","format":"srt","captionStyle":"classic","profile":"720x1280","fps":"30000/1001","durationMs":4000}}
```

Pipe into `node mcp/invoke.mjs call` for a hash-and-size receipt only. For
actual ZIP bytes explicitly add `"includeArchive":true` to arguments and
`--include-binary` to the command. The archive contains submitted text;
only share it with an authorized destination. The local MCP operation uses
the existing 25-second worker limit, 100 cues, 24 unique PNG artworks,
48 KiB input, 4 MiB aggregate PNG and 7 MiB ZIP bounds. Narrow the segment
or use longer-running local CLI if necessary; do not arbitrarily retime
or drop cues. The receipt alone is not a delivered asset. The package is not
a CapCut project or plugin, no destination import or footage contrast is
certified. Cue overlays were introduced in adapter 0.2.0.

## Native Glyph Clinic

Adapter 0.3.0 adds one tool (16 total). The Glyph Clinic addition preserved the prior 15 schemas; the expanded 2.2.0 catalog then adds supported family/title enum choices to relevant existing tools without removing prior options. The generated contract corresponds to the actual integrated tool list.

```json
{"tool":"mck_inspect_glyphs","arguments":{"subtitles":"1\n00:00:00,000 --> 00:00:05,000\nA ഠ ൠ സ്ത്രീ ൻ ക്‍ മലയാളം","format":"srt","family":"Dyuthi","weight":"normal","profile":"720x1280"}}
```

Use standard MCP tools/call arguments, or pipe the envelope into `node mcp/invoke.mjs call`. The native helper supplies actual Pango cluster indices and fallback/unknown-glyph evidence (not cmap guesses). Offsets refer to parsed cue line UTF-8, not raw SRT/VTT bytes. Alternatives measure the entire supplied document using a bundled family, nominal supported weight and same horizontal frame/size. Each alternative is a self-contained measured receipt with zero failures, all measured/passing lines, exact size/frame and verified local font/license hashes plus catalog-declared source/rights. Use it without repeating unchanged font-details/measurement calls. Optional `fontSizePx` overrides the default size (8–256 px); unsupported nominal weight is refused by MCP. A failed original fit is returned as diagnostic evidence, not an artifact; no source is changed.

Default results contain positions/metrics, no affected text/codepoints. In a trusted local MCP host only, set `includeText:true` to reveal the affected spans (this may reveal private text). The one-shot bridge additionally requires `--include-text`; it refuses either half of that opt-in alone. No arbitrary file inputs. The MCP context has the existing 48 KiB input, 100 cues, 256 measurable lines, 16 KiB unique UTF-8 line text, 64 KiB total occurrence text, 4,096 issue occurrence and 100,000-character JSON report limits. If these fail, split sections or use the CLI; no partial success report is returned. Cancellation and 25-second worker limits clean only their own temporary root. No proof of a remote host's privacy or final video approval. See [Glyph Clinic](../docs/glyph-clinic.md).
