# Quality gates and evidence boundaries

Never convert an isolated technical check into a creative score.

| Gate | Check | Evidence and limits |
|---|---|---|
| Source | Approved wording/translation, ordered cues, exact start/end ms, no overlaps, intact line breaks | No silent retiming, invented words, metadata loss or recovery of damaged text. |
| Unicode | Preserve source wording; examine chillu/conjuncts such as ൻ ൾ ർ ൺ, ക്ഷ, സ്ത്രീ, ന്റ and legitimate joiners. Reject orphan signs, replacements, unknown glyphs, unsupported controls/markup. | Native measurement confirms tested glyphs/fallback only, not whole-font coverage, spelling or native-speaker approval. Never split graphemes or letter-space combining sequences. |
| Horizontal | Exact family/weight/size, pixel extents for profile, zero overflow/missing/fallback, verified font integrity | Pango scope limited to submitted text and selected settings. Browser canvas is approximate, not native glyph coverage. |
| Readability | Text QC, reading rate, duration, cue timing, line count and actual shaped width | Default thresholds are practical rules, not universal guarantees. |
| Alpha / lockup | Real PNG dimensions, nonempty alpha within safe area; role order and geometry, no intersecting bands | Geometry, not actual picture composition. |
| Footage contrast | Inspect light, dark, busy and moving representative frames; check subject visibility, title hierarchy, simultaneous captions and mobile readability | Human creative gate. Relocate to quiet negative space or use restrained backplate/outline adjustments if needed. Swatch contrast is illustrative only. Do not alter source footage automatically. |
| Artifact | Verify actual result, byte count, SHA-256, PNG dimensions, alpha, ZIP paths and member checksums | Valid asset, not destination-import proof, final visual approval or cinematic score. |
| Editor | Import exact SRT and PNG in supported editor, check cue count/boundaries/frame rounding, Malayalam glyphs, overlay and export proof | Pending without actual editor test. Never claim CapCut-native project/plugin. |

Native helper present is not a render test. Recipe is not a measurement. Preview is not exported artwork. Receipt without binary or saved output is not a delivered file.

When a gate fails, give the exact cue/role and reason, then suggest a low-risk correction; preserve source. Editable SRT retains exact source timing. Optional ASS is separate and limited to centiseconds; omit it or state the blocker rather than moving SRT times.
