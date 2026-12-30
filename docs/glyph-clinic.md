# Glyph Clinic (local native diagnostic)

When a Malayalam caption is technically readable but Pango silently borrows a glyph
from another font, the existing `shape` command reports a fallback line. Glyph Clinic
locates the affected shaping clusters, preserving the original caption and timing.
It requires the optional native helpers (`npm run build:shape`) and verified bundled
fonts; no global font install, font download, network or subtitle rewrite.

```sh
mck glyph-clinic examples/sample-fixed.srt --font Dyuthi --weight normal --profile 720x1280
```

Output is JSON. Exit 0 means the requested family has no missing or substituted
glyphs and meets the horizontal width budget in this exact Pango measurement;
exit 1 means the original family fails, even when a measured alternative exists;
exit 2 means invalid input, unavailable helper, integrity error or an incomplete
diagnostic. This is not approval of spelling, typography aesthetics, native weight
fidelity, vertical placement, timing or another renderer. Supported input: plain
SRT or unstyled VTT only, at most 256 measurable lines, 16 KiB unique UTF-8
line text, 64 KiB total measured line occurrences and 4,096 diagnostic issue occurrences,
using an exact bundled family. Duplicate rows still count against the occurrence and
issue limits. Unsupported control characters and zero-width-only lines fail closed;
ordinary mixed RTL text and Malayalam internal ZWJ/ZWNJ are still measured.

Each issue's `startByte` (inclusive) and `endByte` (exclusive) index the exact UTF-8
text of the parsed cue line, **not** the original SRT/VTT file. `cue` and `line`
identify the parsed cue's displayed position. `graphemeStart` and
`graphemeEnd` are zero-based, half-open ranges of overlapping Unicode graphemes.
A shaping cluster may represent only part of a grapheme, or span several.
The diagnostic keeps both ranges instead of guessing a character from a cmap.
Pango's actual shaped glyphs distinguish unknown glyphs from family substitution;
substituted clusters may be technically rendered without any unknown glyph.
`actualFamily` is the family reported by Pango for that run (or null if unavailable).
A returned family name is not proof of an exact font face or intended stylistic
variation. Original orthography is untouched.

By default neither text nor codepoints are returned; offsets and measured metrics
still reveal structural information, so do not publish reports without review.
For explicit local debugging use `--include-text`, or library
`inspectGlyphs(document, profile, family, weight, {includeText:true})`. Only then
do affected cluster spans include the exact source characters and codepoints.
The command does not echo malformed subtitle contents in errors, even in this mode.

Example synthetic line `A ഠ ൠ സ്ത്രീ ൻ ക്‍ മലയാളം`: on the qualified macOS Pango
test, Dyuthi substituted only the rare U+0D60 at UTF-8 byte range [6,9), with
Rachana as the actual family. Noto Sans Malayalam, Noto Serif Malayalam and
Anek Malayalam independently measured with zero missing glyphs/substitution and
within the 720px profile's 612px usable width at normal weight. These are measured
alternatives for this text, not universal coverage or an aesthetic recommendation.
Font selection, Pango versions and available glyphs can vary; the tool measures
fresh each run. It returns up to three caption-preset alternatives whose catalog
declares the requested nominal weight and whose **full input** passes the same
width/family gate, not merely the affected span. The original is never silently
changed and candidates may be empty. Every alternative includes its measured/passing
line counts (including repeated occurrences), zero missing/fallback/overflow counts,
maximum width, available width, frame and font size, plus verified local bundled
font and license SHA-256 values and catalog-declared license/upstream URLs. This
uses the same already-performed measurement and integrity snapshot, not another
renderer call. A separate font-details lookup or identical recheck is unnecessary
to establish this bounded evidence; recheck if the source, family, weight, size
or profile changes. Hashes verify local installed bytes against the catalog, not
independent upstream authenticity or the exact selected glyph face. No source
text, source identifiers or local absolute paths are added to alternative receipts.

## Source and boundaries

- [Pango GlyphItemIter](https://docs.gtk.org/Pango/struct.GlyphItemIter.html):
  logical iteration over actual shaping clusters, including RTL glyph ranges,
  with absolute UTF-8 byte offsets in layout text.
- [Pango GlyphInfo](https://docs.gtk.org/Pango/struct.GlyphInfo.html):
  shaped glyphs, not reconstructed Unicode-to-glyph approximations.
- [Typotheque's Malayalam script history](https://www.typotheque.com/research/malayalam-scripting-tradition-and-modernity),
  [SMC catalog](https://smc.org.in/fonts/), and [RIT genesis](https://www.rachana.org.in/genesis.html)
  explain design/orthography provenance. A glyph diagnostic must never automatically
  normalize, modernize, respell, or decide linguistic correctness from coverage.

The ordinary `shape` report retains its prior four-field native measurement
protocol and JSON schema. Cluster mode validates output bounds/count consistency
and refuses incomplete evidence. The optional native test suite exercises
Malayalam chillu, conjuncts, ZWJ, the rare vocalic RR, mixed Latin, an impossible
Unicode glyph, RTL logical byte ordering, privacy and full-input alternate fit.

## AI agent tools (MCP / one-shot JSON)

Adapter 0.3.0 exposes `mck_inspect_glyphs` with inline plain subtitles, exact bundled
family, declared nominal weight, frame profile and optional 8–256 px font size.
Its native report retains the original family result, actual UTF-8 offsets and
measured full-input alternatives even when the original family fails. It does
not mutate captions or produce an artifact. MCP success means a diagnostic was
measured, not that the requested family fit.

```json
{"tool":"mck_inspect_glyphs","arguments":{"subtitles":"1\n00:00:00,000 --> 00:00:05,000\nA ഠ ൠ സ്ത്രീ","format":"srt","family":"Dyuthi","weight":"normal","profile":"720x1280"}}
```

Pass arguments directly to a local stdio MCP host, or pipe the envelope into
`node mcp/invoke.mjs call`. Affected source spans/codepoints are withheld by
default; explicit MCP `includeText:true` reveals them. The JSON bridge additionally
requires `--include-text` to make that disclosure deliberate. Review metadata
before sharing: even offset/width information can disclose structure. The local
tool cannot guarantee a remote model/host keeps its arguments private.

The MCP adapter has stricter inline input and output limits and a 25-second
native worker limit. It rejects unsupported nominal weights and reports that
choice explicitly; see [MCP tools](../mcp/README.md).
