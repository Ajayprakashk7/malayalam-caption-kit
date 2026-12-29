# Malayalam Caption Kit

A local, offline **subtitle quality-control and conservative reflow CLI/library** for Malayalam and Malayalam–English captions. It reads supported SRT, WebVTT and ASS v4+ files, reports timing and text issues, reflows existing whitespace without changing cue timing, and writes vertical-format ASS subtitle scripts.

This is not transcription, dubbing, translation, a video renderer, or an automatic timing editor.

## Visual render reference

![Two genuine libass-rendered synthetic Malayalam subtitle frames on a neutral background](docs/images/malayalam-caption-render-reference.png)

*Actual stills from the checked 1080×1920 example at 1.5s (left) and 10.0s (right), composited side by side for documentation. Both have measured horizontal bounds within the preset margins (approximately x=81–1000 and x=322–760 respectively in their original 1080px frames). Reproduce from `examples/sample.ass` with the [FFmpeg command below](#vertical-ass-output). No real footage or audio was used; this is not native-reader approval or final platform QC.*

## Install from a reviewed source checkout

Node 20+ is required, with Intl.Segmenter and Malayalam conjunct support. The package has zero runtime dependencies; the TypeScript build uses locked development dependencies. Registry publication is **not** implied.

    git clone https://github.com/Ajayprakashk7/malayalam-caption-kit.git
    cd malayalam-caption-kit
    npm ci --ignore-scripts --no-audit --no-fund
    npm test
    npm pack
    npm install -g ./malayalam-caption-kit-2.0.1.tgz
    mck --version

You may instead run the CLI directly with node dist/cli.js after npm run build. Before using someone else's source, review the commit and the npm lockfile. No paid services, credentials or AI APIs are needed.

## CLI

    mck check captions.srt
    mck check captions.srt --format json
    mck check captions.srt --format markdown
    mck fix captions.srt captions.reflowed.srt
    mck convert captions.srt captions.vtt
    mck ass captions.srt captions.ass --profile 720x1280
    mck ass captions.srt captions.ass --karaoke --allow-lossy
    mck ass captions.srt captions.custom.ass --font-size 42 --margin-x 90 --margin-bottom 340
    mck stats captions.srt

Use a new output path for every command. Existing files, including aliases of the input (hardlinks and symlinks), are never overwritten. The CLI writes a complete temporary file beside the output and publishes it with an exclusive atomic hard link. If the filesystem does not support hard links this fails safely. Use stdout "-" to redirect responsibly; the CLI cannot protect a shell's own redirects.

Exit codes: **0** success, **1** QC errors (check/stats/fix), **2** invalid input, unsupported or unsafe operation. Warnings do not alter exit status; inspect reports. A successful conversion is not a certificate of readability or synchronization.

### Fix behavior (breaking change from 1.0.0)

Fix is deliberately conservative. It retains cue count, ordering, original start/end timestamps, and original words. It may replace ordinary spaces with line breaks (or vice versa). It preserves valid speaker lines, markup and formatting where supported, and refuses to reflow styled cues if alteration might lose meaning.

It never guesses word timing, merges adjacent speakers, cuts a long word in half, drops empty cues, moves overlaps, extends a cue or inserts spaces into a grapheme cluster. If text cannot fit the requested profile or timing is invalid, correct the source manually. The CLI does not write a fix output with QC errors.

The former automatic retiming and merge switches are not supported. For API compatibility, explicit false values for splitLongCues/mergeShortCues are accepted. CLI --no-split and --no-merge are compatibility no-ops.

### Quality checks and profiles

Rules include empty/damaged text, orphan signs, invalid timing, overlap, gap, estimated reading speed, line count and length, short/long duration, and mixed scripts. Gap and duration values are adjustable; choose settings to fit the actual editorial context and frame rate.

- Reel (default): 30 grapheme clusters/line, 2 lines, warning 14 and error 20 clusters/sec (excluding spaces), duration 0.8–7 seconds, minimum gap 84 ms.
- Broadcast: 42 clusters/line, 2 lines, warning 17 and error 25 clusters/sec, duration 1–7 seconds, minimum gap 80 ms.
- Override with --max-line, --max-lines, --max-cps, --min-gap, --min-duration. Invalid values and unknown/duplicate switches fail closed.

These are editable starting heuristics, **not validated Malayalam reading standards or Netflix compliance**. Text units are Intl.Segmenter extended grapheme clusters, and behavior follows the runtime's Unicode/ICU version. Grapheme count is not pixel width, font shaping, or user reading comprehension.

Malayalam conjuncts, vowel signs and modern/historical chillu sequences can comprise different numbers of code points. Unicode's [text segmentation algorithm](https://unicode.org/reports/tr29/) explains this. The [Malayalam timed-text style guide](https://partnerhelp.netflixstudios.com/hc/en-us/articles/4482522640275-Malayalam-Timed-Text-Style-Guide) gives context on professional editorial conventions; this project does not certify delivery against that guide. Native-reader review and actual editor/player review remain required.

### Format support and potentially lossy operations

Supported subsets: UTF-8 SRT (ordinary cues), WebVTT (header metadata, cue identifiers/settings, simple voice spans, NOTE/STYLE/REGION blocks) and ASS v4+ (Script Info, standard styles, dialogue events and original override text). The writer normalizes line endings and cue numbering and is **not** a byte-identical serializer, a general-purpose HTML parser, a legacy SSA parser or a full ASS/VTT implementation.

The default converter refuses to discard source-specific settings, styles, identifiers, headers, speaker metadata or ASS millisecond precision. Use --allow-lossy only after reviewing the source and accepting those losses. Unsupported markup conversions, malformed syntax and invalid output durations still fail even with that flag. ASS comments and unsupported sections require explicit --allow-lossy because this writer cannot represent them. Source VTT timestamp maps are preserved on same-format writes and refused when converting without explicit loss.

ASS uses centiseconds. By default, conversion must preserve exact cue timing. Explicit --allow-lossy floors the start and ceils the end to centiseconds, which may create an overlap; review the converted file before use.

### Vertical ASS output

The ass command emits a subtitle script, not a burned-in MP4. Its default presets are:

| Resolution | Font size (ASS units) | Left/right margins | Bottom margin |
|---|---:|---:|---:|
| 1080×1920 | 48 | 72 | 340 |
| 720×1280 | 32 | 48 | 228 |

Use a shaping-capable Malayalam font such as Noto Sans Malayalam, installed on your rendering machine. Use `--font NAME` to set one family, `--font-size N` to override size, `--margin-x N` for equal left/right margins, and `--margin-bottom N` for bottom margin. Sizes and margins are bounded integers; combinations that leave trivially insufficient space fail, without writing output. The library also accepts a custom `VerticalProfile`.

The generated script uses `WrapStyle: 0` ([ASS smart wrapping](https://aegisub.org/docs/latest/properties/)) to allow a capable renderer to wrap shaped text when it exceeds the usable width. Explicit line breaks, text and cue timing remain intact; the renderer may produce more visual rows than the text QC line count. The previous no-wrap preset clipped a synthetic cue. Lower default font sizes and smart wrapping mitigate this; they do not certify actual pixel fit or readability for arbitrary fonts, long unbreakable text, layouts or engines. Margin positions are approximate, **not guaranteed platform safe areas**. Visual style flags affect only ASS output, not QC thresholds, text or timing. Literal markup/escape syntax in plain ASS output and invalid font fields are rejected.

If --karaoke is selected, timing is estimated proportionally from grapheme count, not derived from audio; every tag is positive, the tag sum equals the exported cue duration, and line breaks remain intact. Actual word synchronization is not guaranteed. If insufficient centiseconds exist for every word, export fails. Vertical export replaces source styling; metadata-bearing input requires --allow-lossy.

Render/preview with your own approved libass-compatible editor and verify font shaping, actual pixel width, safe areas, number of visual rows, and the audio-to-caption sync before delivery. Native Malayalam-reader review remains necessary.

For a reproducible silent preview from the original synthetic fixture, use an FFmpeg build with libass and the specified font installed:

    ffmpeg -f lavfi -i color=c=0x152538:s=1080x1920:r=2:d=12 -vf "ass=examples/sample.ass" -ss 1.5 -frames:v 1 preview.png

This creates a still reference at 1.5 seconds (use `-ss 10` for the dialogue frame); it does not generate audio or validate an entire video. Use matching frame dimensions for the 720 preset.

On this exact synthetic 1080×1920 ASS fixture, a reference render with libass 0.17.3, HarfBuzz 10.2 and Noto Sans Malayalam Bold showed the first cue's changed-pixel bounds inside the frame (x≈81–1000, two visual rows). The previous font-64/no-wrap reference touched both frame edges (x≈0–1080), visibly clipping. These are measured observations for that fixture and renderer only, not a universal pixel-width or reading-quality guarantee.


## Examples

- examples/sample.srt: deliberately problematic synthetic input. QC intentionally reports errors; fix refuses unsafe changes.
- examples/qc-report.md: actual generated report for that sample.
- examples/sample-clean.srt: manually prepared original synthetic fixture with correct timing.
- examples/sample-fixed.srt, sample.vtt, sample.ass (1080), sample-720.ass and sample-karaoke.ass: generated from the clean fixture.

## Library

    import { parseSubtitles, checkDocument, fixDocument, generateAss } from "malayalam-caption-kit";
    const doc = parseSubtitles(srtText, "captions.srt");
    const report = checkDocument(doc);
    const { document, changes } = fixDocument(doc);
    const ass = generateAss(document);

Check the library report explicitly before writing; the library fix function preserves unresolved timing issues (the CLI refuses them).

## Scope and safety

The project is an offline headless QC adjunct, not a replacement for [KathaCut](https://github.com/vxlabs/KathaCut), [Subtitle Studio](https://studio.malayalamsubtitles.org/), [Indic Subtitler](https://github.com/kurianbenoy/Indic-Subtitler), Aegisub or Subtitle Edit. It does not claim to be the first Malayalam subtitling product. Our focused difference is the auditable, local CLI workflow and conservative reflow.

Limits: 8 MiB input/output, 10,000 cues, 8,192 UTF-16 code units per parsed cue, 512 tokens for reflow, 1–200 graphemes per line, 1–20 lines, finite bounded profile settings, and a maximum timestamp of 99:59:59.999. These are defensive limits, not a sandbox.

## Contributing

See CONTRIBUTING.md and SECURITY.md. Use original synthetic fixtures (no private caption files or copyrighted film dialogue); reproducible Malayalam text, Unicode issues, actual renderer behavior and native-reader feedback are especially valuable.

MIT license.
