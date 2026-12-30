# Synthetic worked example

The bundled fixture is original generic text, not an excerpt from a film or a historical factual claim. It contains a primary title, Latin translation, label and two short Malayalam cues. No user file or model is used.

Run from the source checkout or alongside a reviewed packaged engine that has already been built (Node 20+, local MCP SDK, native Pango/Cairo helpers):

    node skills/malayalam-type-studio/scripts/verify-example.mjs . /absolute/new/example-output

In a packaged plugin, point the first argument at its server directory; the second must be new. The script uses only fixed bundled fixtures, calls the actual CLI and one-shot stdio MCP bridge, and produces title.png, editor-handoff.zip and verification.json. It does not install dependencies, sign in, request credits, launch an editor or call a model. If a native helper is missing, it stops and reports an error instead of claiming a render.

## Acceptance evidence

- Schema has the editor-pack tool; capability status confirms local server.
- Native and browser plan requests are returned separately, never called renders.
- Rachana and Noto Sans measured on the exact Malayalam specimen, without missing/fallback and within selected width.
- Source caption QC has no error.
- Native lockup contains all visible roles, correct 720×1280 RGBA PNG; identical bytes via CLI and MCP on the same engine.
- Exact source SRT text and timings preserved in ZIP.
- Every archive member apart from manifest itself has matching declared byte length and SHA-256; member paths are safe.
- MCP receipt and actual CLI ZIP hash/bytes match.
- No creative score or destination import certification; footage contrast/native-language and actual editor export review pending.

The evals/evals.json prompts provide future behavior-test cases. The deterministic script tests the operations and files, not whether a particular model triggers or follows the skill, and no model benchmark is claimed.
