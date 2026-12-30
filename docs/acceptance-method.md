# Evidence-led acceptance

A passing test count alone is not a product-quality verdict. The release candidate must preserve source text and timing, refuse unsupported operations, produce inspectable artifacts and describe its limits. Run these checks on the **exact candidate commit**, not on a prior checkout or only the source branch on which a feature was developed.

| Gate | Evidence | What it does not certify |
| --- | --- | --- |
| Text and chronology | Deterministic seeded Malayalam/conjunct/chillu, Latin, emoji and non-centisecond SRT/VTT round trips; an independent integer timestamp oracle; Unicode opening punctuation and NBSP adversarial controls | Native-language editorial quality, translation or untested subtitle syntax |
| Frame sampling | Actual native packs with 100 synthetic cues at each of eight integer/fractional rates, alternating both profiles; an independent exhaustive frame-start oracle, exact source and editable cue checks | Destination editor import, frame interpolation or mixed/VFR source footage |
| Pack integrity | Duplicate-safe member inventory, CRC and SHA-256 checks, source-byte comparison, independently decoded RGBA alpha and safe area; bounded paths/size/count | Authenticated signatures or malicious post-export modifications |
| Font and renderer | Complete bundled font and OFL digest verification, partial-glyph/fallback refusal, invalid axis/weight, actual PNG/ASS evidence | Universal glyph coverage or artistic judgment |
| Security and lifecycle | Invalid/malformed local requests, explicit Host/origin/token and size gates, no raw diagnostic echo, symlinked installation and safe config publication, cancellation cleans only owned temp data | OS sandboxing, remote network deployment or protection from hostile code with the same OS permissions |
| Test sensitivity | Each controlled isolated mutant must fail the selected invariant while its identical unmutated baseline passes | Exhaustive mutation coverage |

## Reproduction (no user media required)

    npm ci --ignore-scripts --no-audit --no-fund
    npm test
    npm run build:shape
    node --test tests/invariants-native.integration.mjs
    node scripts/verify-invariant-mutants.mjs --native
    npm ci --prefix mcp --ignore-scripts --no-audit --no-fund
    npm test --prefix mcp

Run all other native integration suites listed in CI. On a host without compatible libass support, keep actual ASS rendering unqualified and run render.integration.mjs on Linux CI with the documented prerequisites. Do not replace a failed or missing native test with a mocked pass. Test-of-tests copies compiled source and synthetic fixtures into one private temporary directory; its precision, leading orphan, ZIP checksum, raw-error and frame-floor mutants are never written into the product checkout. It first runs the matching baseline, then demands the named test actually fails. Temp state is removed afterward.

Additionally verify installable pack paths, actual local MCP handshake, desktop plug-in build, clean installation paths (including symlinked parent where supported), public Pages assets and check the downloadable tagged package against its checksum. Inspect fresh rendered frames at both intended sizes, including edges and transparency. Report actual unmet gates, platform versions, skipped tests and review scope rather than claiming production quality from counts alone. Never run real customer files or use credentials in acceptance fixtures.
