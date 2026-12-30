# Changelog

## 2.0.1

- Use renderer smart wrapping and smaller proportional default fonts for vertical ASS, addressing observed clipping in the synthetic fixture.
- Add bounded font size and margin CLI overrides, leaving existing caption wording, explicit line breaks and timing unchanged.
- Regenerate example ASS scripts for both profiles and karaoke; test exact fixture consistency and override validation.
- Clarify renderer-dependent fit and native review limitations.

## 2.0.0

Breaking safety release:
- Removed implicit timing repair, merging, automatic cue splitting and splitting oversized words. Existing legitimate timing and wording are never rewritten; impossible reflow is reported.
- Strict bounded CLI options, timestamp syntax, encoding, cue limits and reflow limits.
- Output is complete and exclusive; existing input/output, hardlinks and symlinks are never overwritten.
- Conversions require explicit acceptance of supported losses. Preserve WebVTT header metadata; refuse lost ASS comments/unsupported sections by default; no invalid zero-duration ASS conversion.
- Positive exact-sum estimated karaoke tags preserve line breaks. Reject unsafe literal ASS escape/markup text and invalid font fields.
- Correct orphan checks, avoid markup-triggered mixed-script false positives, preserve prior legitimate coverage plus adversarial regression tests.
- Locked build dependencies, pinned CI actions, Linux/macOS Node 20/22/24 matrix.
- Honest install-from-source instructions, renderer limitations, and manually prepared clean source example.

## 1.0.0

Initial Malayalam subtitle QC, reflow and vertical ASS prototype. No registry publication implied.

## Unreleased
- Optional Pango font-aware horizontal preflight for plain SRT/VTT:
  shaped ink and logical width, missing glyphs and font-fallback checks.
- Original native adapter with licensed upstream attribution and real
  integration tests; the core remains zero runtime dependencies.
- Corrected documentation about conservative fix mode.
- Five typography presets, four unchanged licensed Malayalam font families, comparison and bounded optional fit gate.
- Six original display-title effects and transparent PNG exports, eight OFL font families, and machine-readable catalog for agents.
- Unified offline Studio with searchable catalog API, real previews/exports, measured recommendations and verified editor ZIP packs.

- Expand the catalog to 15 native families, two separate browser-only COLRv1 fonts, eight caption presets and ten original title treatments with versioned provenance.
- Add real native two-family comparison, browser estimate mode, variable-axis specimen lab, and a static GitHub Pages catalog.
- Add optional stdio MCP adapter with actual render/fit/asset receipt tests, bounded native workers and operation-owned temporary output cleanup.
