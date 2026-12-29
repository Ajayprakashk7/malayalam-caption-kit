# Caption QC report

6 cues · 1 errors · 6 warnings · 1 info

| Cue | Severity | Rule | Problem | Fix |
|---|---|---|---|---|
| 1 | warning | line-too-long | Line is 38 graphemes (maximum 30): "നമസ്കാരം, ഇന്ന് നമ്മൾ കേരളത്തിലെ ഒരു ചെറ…" | Reflow grapheme-safely; never split a conjunct or chillu. |
| 2 | warning | line-too-long | Line is 49 graphemes (maximum 30): "അവിടെ ക്ഷേത്രത്തിനടുത്തുള്ള പഴയ വീട്ടിൽ …" | Reflow grapheme-safely; never split a conjunct or chillu. |
| 2 | warning | gap-too-small | Gap to next cue is 50 ms (minimum 84 ms) — viewers may miss the change. | Trim this cue's end to leave a visible gap. |
| 3 | warning | line-too-long | Line is 36 graphemes (maximum 30): "അവർ പറഞ്ഞു, "മഴ പെയ്താലും ഞാൻ ഈ വീട് വിട…" | Reflow grapheme-safely; never split a conjunct or chillu. |
| 3 | error | overlap | Cue overlaps the next cue by 100 ms. | Trim this cue's end or move the next cue's start. |
| 4 | info | mixed-script | Cue mixes Malayalam and Latin (Manglish). Check the English words are intentional and spelled consistently. | Keep product/brand names in Latin; transliterate the rest for consistency. |
| 5 | warning | cue-too-short | Cue is only 400 ms (minimum 800 ms). | Merge with a neighbour or extend it. |
| 6 | warning | line-too-long | Line is 49 graphemes (maximum 30): "ചില്ലക്ഷരങ്ങളും കൂട്ടക്ഷരങ്ങളും തെറ്റായി…" | Reflow grapheme-safely; never split a conjunct or chillu. |

