# Malayalam Type Studio

*Open-source typography and caption tools for Malayalam creators. Repository and CLI package: `malayalam-caption-kit`.*

![malayalam-caption-kit — Malayalam captions that break where readers break, with a 9:16 safe-area reference frame](docs/images/malayalam-caption-render-reference.png)

[![CI](https://github.com/Ajayprakashk7/malayalam-caption-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/Ajayprakashk7/malayalam-caption-kit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Offline subtitle QC, grapheme-safe reflow, and vertical-caption ASS
generation for **Malayalam** creators. CLI + library, TypeScript,
zero runtime dependencies, Node ≥ 20.


## Explore Malayalam Type Studio

[**Open the live typography library**](https://ajayprakashk7.github.io/malayalam-caption-kit/) · [Variable-font Axis Lab](https://ajayprakashk7.github.io/malayalam-caption-kit/#variation) · [Verified development PR #6](https://github.com/Ajayprakashk7/malayalam-caption-kit/pull/6)

[Download stable v2.0.1 package and SHA256SUMS](https://github.com/Ajayprakashk7/malayalam-caption-kit/releases/tag/v2.0.1) · [Find a contribution task](https://github.com/Ajayprakashk7/malayalam-caption-kit/contribute)

The current stable command-line release includes Malayalam subtitle QC,
grapheme-safe reflow and ASS export. The expanded, continuously tested
**development preview** adds:

- 15 licensed native Malayalam font families and two separate browser-only
  COLRv1 color fonts, with source and license records.
- Eight caption presets, ten original cinematic title treatments, and
  transparent, measured Malayalam/English title lockups at 720p and 1080p.
- Browser variable font exploration and native Pango fit checks, with explicit
  distinctions between preview-only and native rendering support.
- A local provider-neutral MCP adapter (12 tools at the verified revision),
  plus a tested portable desktop plugin candidate; no marketplace approval
  or automatic installation is claimed.

![Actual native Malayalam cinematic title specimens from the development preview](docs/images/cinematic-title-reference.png)

The gallery is free to explore. Native rendering and editor exports require the
[review branch](https://github.com/Ajayprakashk7/malayalam-caption-kit/tree/friday/pango-shape-preflight)
and its documented optional dependencies. These features are **not yet in the
stable package**. The public preview site does not expose anyone's local
machine or execute native rendering.

### Help us improve Malayalam creator workflows

We welcome Malayalam readers, font designers, video editors, accessibility
reviewers and developers. Try the gallery or a synthetic caption fixture,
then report a reproducible issue with the exact font, platform, editor,
expected result and actual output (no private footage or subtitle data).

Good starting tasks: [markup-only cues](https://github.com/Ajayprakashk7/malayalam-caption-kit/issues/7),
[WebVTT entity measurement](https://github.com/Ajayprakashk7/malayalam-caption-kit/issues/8),
and [orphan-sign detection](https://github.com/Ajayprakashk7/malayalam-caption-kit/issues/9).
See [contribution guidance](CONTRIBUTING.md); no artificial stars or forks needed.

## The problem

Generic caption tools measure and cut text by characters or bytes.
Malayalam doesn't work that way: what you read as one letter —
**ക്ഷ**, **സ്ത്രീ**, **ൻ**, a vowel sign attached to its base — is
several Unicode code points. Cut in the wrong place and captions
show torn conjuncts, orphaned vowel signs (`ിത്` at a line start),
and chillu letters separated from their word. Add long Malayalam
words, a 9:16 frame, and Latin reading-speed rules, and auto-captions
become unreadable even when the words are right.

This kit treats text the way a Malayalam reader sees it: in
**grapheme clusters** (`Intl.Segmenter`, UAX #29). Lines are balanced
for vertical video, breaks prefer punctuation and Malayalam particles
(ആണ്, എന്ന്, പക്ഷേ…), English words in mixed Manglish text stay
intact, and reading speed is judged in graphemes per second with
Malayalam-tuned thresholds — not Latin characters per second.

## Before / after

Before (one 38-grapheme line, overlapping next cue, 400 ms flash cue):

```srt
1
00:00:00,000 --> 00:00:03,200
നമസ്കാരം, ഇന്ന് നമ്മൾ കേരളത്തിലെ ഒരു ചെറിയ ഗ്രാമത്തിലേക്കാണ് പോകുന്നത്.
```

After `mck fix` (balanced two lines, wording untouched):

```srt
1
00:00:00,000 --> 00:00:03,200
നമസ്കാരം, ഇന്ന് നമ്മൾ കേരളത്തിലെ
ഒരു ചെറിയ ഗ്രാമത്തിലേക്കാണ് പോകുന്നത്.
```

Reference frame (720×1280, caption inside the vertical safe area):

<img src="docs/images/malayalam-caption-render-reference.png" alt="720x1280 reference frame with two-line Malayalam caption inside the safe area" width="270">

Full worked example in [`examples/`](examples/): messy
`sample.srt`, the QC report it produces, `sample-fixed.srt`,
`sample.vtt`, and burned-in `sample.ass` / `sample-karaoke.ass`.

## Quick start (<60 seconds)

Not yet published to npm — clone and run (Node ≥ 20, zero runtime dependencies):

```bash
git clone https://github.com/Ajayprakashk7/malayalam-caption-kit.git
cd malayalam-caption-kit
npm ci --ignore-scripts && npm run build
node dist/cli.js check examples/sample.srt   # QC report; exit 1 on errors
node dist/cli.js fix examples/sample.srt /tmp/sample-fixed.srt
```

Sample output (from [`examples/qc-report.md`](examples/qc-report.md), real run
on the bundled fixture):

```text
6 cues · 1 errors · 6 warnings · 1 info
Cue 1 · warning · line-too-long — 38 graphemes (maximum 30)
Cue 3 · error   · overlap       — overlaps the next cue by 100 ms
Cue 5 · warning · cue-too-short — 400 ms (minimum 800 ms)
```

From a clone, `node dist/cli.js` is the CLI; `mck` below is the binary name
it will have once published to npm.

## CLI

```bash
mck check captions.srt                      # QC report (exit 1 on errors)
mck check captions.srt --format markdown    # or json
mck fix captions.srt captions.fixed.srt     # conservative reflow + change log; never silently retime
mck convert captions.srt captions.vtt       # SRT ⇄ WebVTT ⇄ ASS
mck ass captions.srt captions.ass           # 1080×1920 burned-in ASS
mck ass captions.srt captions.ass --profile 720x1280 --karaoke
mck stats captions.srt
```

Profile flags: `--profile reel|broadcast`, `--max-line`,
`--max-lines`, `--max-cps`, `--min-gap`, `--min-duration`.

The default **Reel profile**: 2 lines, 30 graphemes/line, reading
speed warn > 14 / error > 20 graphemes/sec, cues 0.8–7 s, minimum
84 ms gap (two frames at 24 fps).

## What QC checks

| Rule | Severity | Catches |
|---|---|---|
| `empty-cue` | error | blank cues |
| `broken-unicode` | error | U+FFFD replacement characters |
| `orphaned-sign` | error | line starting with a vowel sign/virama/ZWJ — a split cluster |
| `invalid-timing` / `overlap` | error | impossible or overlapping timings |
| `reading-speed` | warning/error | graphemes/sec above Malayalam thresholds |
| `line-too-long` / `too-many-lines` | warning | lines that won't fit a vertical frame |
| `cue-too-short` / `cue-too-long` | warning | flash cues and stale cues |
| `gap-too-small` | warning | changes viewers can't perceive |
| `mixed-script` | info | Malayalam + Latin (Manglish) consistency check |

Every issue names the cue number and a concrete fix. Reports in
text, JSON, or Markdown.

## Fix mode

Deterministic, wording never altered — only line breaks, cue
boundaries, and timings:

- reflows every cue grapheme-safely, balanced across lines;
- splits over-long cues at word boundaries, sharing the original
  timing proportionally to grapheme count;
- merges too-short adjacent cues that fit together;
- repairs overlaps and too-small gaps with configurable minimums;
- prints a change log of everything it did.

## Vertical ASS

`mck ass` emits burned-in captions for Reels/Shorts: 1080×1920 or
720×1280, bottom safe-area margins that clear platform UI, bold
white text with outline/shadow, and an optional word-by-word
karaoke (`\k`) sweep estimated from cue timing.

**Font matters:** render with a Malayalam font that has full
conjunct shaping — **Noto Sans Malayalam** (default) or
**Anek Malayalam** — installed on the rendering machine
(`--font "Anek Malayalam"`). A font without Malayalam shaping shows
broken conjuncts no matter how correct the subtitle file is.

## Library

```ts
import { parseSubtitles, checkDocument, fixDocument, generateAss } from "malayalam-caption-kit";

const doc = parseSubtitles(srtText, "captions.srt");
const report = checkDocument(doc);            // issues with cue numbers + fixes
const { document, changes } = fixDocument(doc);
const ass = generateAss(document, { karaoke: true });
```

Parsers/writers round-trip SRT, WebVTT (identifiers, voice tags,
settings, NOTE/STYLE blocks), and ASS/SSA (script info, styles,
event fields, override tags). Conversion between all three included.

## Contributing

Start with a [good first issue](https://github.com/Ajayprakashk7/malayalam-caption-kit/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). The easiest contribution
is a new QC rule: one small check in `src/qc.ts` plus a fixture test
— see [CONTRIBUTING.md](CONTRIBUTING.md). Malayalam examples from
real creator workflows are especially welcome.

## License

MIT
