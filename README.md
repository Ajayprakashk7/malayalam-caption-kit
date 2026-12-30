# Malayalam Type Studio

**A free, open-source type and caption studio for Malayalam creators.**

Browse licensed typefaces, make original cinematic titles, measure subtitle fit,
and export editable production assets from one local engine.

![Original specimen അക്ഷരം in the Lumen title treatment, rendered with Noto Serif Malayalam](docs/images/studio-specimen-cover.png)

[Explore the live type library](https://ajayprakashk7.github.io/malayalam-caption-kit/) ·
[Download v2.1.0](https://github.com/Ajayprakashk7/malayalam-caption-kit/releases/download/v2.1.0/malayalam-caption-kit-2.1.0.tgz) · [Checksums](https://github.com/Ajayprakashk7/malayalam-caption-kit/releases/download/v2.1.0/SHA256SUMS) ·
[Quick start](#quick-start) ·
[Contribute](https://github.com/Ajayprakashk7/malayalam-caption-kit/contribute) · [Creator feedback](https://github.com/Ajayprakashk7/malayalam-caption-kit/issues/new?template=creator_feedback.yml)

[![CI](https://github.com/Ajayprakashk7/malayalam-caption-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/Ajayprakashk7/malayalam-caption-kit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

### Make it beautiful. Keep it readable.

**Release status:** this document describes the **unreleased 2.2.0 candidate**.
The published package is **2.1.0**. The public gallery and download can be on
different revisions: check the release/tag and the local CLI version before
following an example.

| | Published 2.1.0 | Candidate 2.2.0 |
|---|---:|---:|
| Native families (plus related variants/revisions) | 19 (+1) | 30 (+3) |
| Browser-only color previews | 2 | 2 |
| Native title treatments / caption presets | 14 / 8 | 25 / 8 |
| Local MCP tools | 14 | 16 |
| Native Glyph Clinic / frame-mapped cue artwork | Not included | Included |

For the stable package, follow the [2.1.0 tagged README](https://github.com/Ajayprakashk7/malayalam-caption-kit/blob/v2.1.0/README.md).

- **Explore.** Compare 30 distinct native font families, three clearly labeled related variants/revisions and 2 browser-only color font previews. Five new display families have bounded coverage limitations and are not recommended for long captions. See variable axes and original license records in the [catalog](catalog.json).
- **Design.** 25 original cinematic title treatments and bilingual title lockups, with transparent PNG output using optional local Pango/Cairo.
- **Check.** 8 caption presets, grapheme-safe reflow, SRT/VTT/ASS conversion, timing and coverage checks, real horizontal measurement and [Glyph Clinic](docs/glyph-clinic.md) cluster diagnostics.
- **Deliver.** Editable SRT, transparent title PNG, licensed fonts, style and placement recipes, verified ZIPs and [frame-mapped transparent caption artwork](docs/cue-overlay-pack.md). Use the CLI, loopback studio, 16 local MCP tools or the [reusable typography skill](skills/malayalam-type-studio/SKILL.md).

The core CLI has zero runtime dependencies (Node ≥ 20). The optional native
and MCP components have their own documented requirements. This is a free
local toolkit; it is not a hosted AI model, proprietary font collection or
native editor plug-in. Browser previews and native rendering have distinct
capabilities.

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

A [real 720×1280 subtitle render](docs/images/malayalam-caption-render-reference.png) illustrates the earlier safe-area fixture. For current font selection and fit evidence, see [font-aware preflight](#font-aware-horizontal-preflight-optional).

Full worked example in [`examples/`](examples/): messy
`sample.srt`, the QC report it produces, `sample-fixed.srt`,
`sample.vtt`, and editable `sample.ass` / `sample-karaoke.ass` scripts for rendering.

## Quick start

**Use the reviewed GitHub release** (Node ≥ 20, no npm registry publication required).
In a new empty folder on macOS/Linux, download and verify first. If command-line downloads are blocked, use the two direct release links above or `gh release download v2.1.0 --repo Ajayprakashk7/malayalam-caption-kit --pattern "*.tgz" --pattern SHA256SUMS`:

```bash
curl -fLO https://github.com/Ajayprakashk7/malayalam-caption-kit/releases/download/v2.1.0/malayalam-caption-kit-2.1.0.tgz
curl -fLO https://github.com/Ajayprakashk7/malayalam-caption-kit/releases/download/v2.1.0/SHA256SUMS
shasum -a 256 -c SHA256SUMS  # Linux: sha256sum -c SHA256SUMS
# Continue only if verification succeeds.
npm install --ignore-scripts --no-audit --no-fund --prefix . ./malayalam-caption-kit-2.1.0.tgz
./node_modules/.bin/mck catalog
./node_modules/.bin/mck check node_modules/malayalam-caption-kit/examples/sample.srt
```

Published release SHA-256: `a08ef528bf0dc7a30a1b0e9e26416715e68717df36c144cb7021096c06d8cc10`.
The deliberately messy sample returns QC findings (exit 1 is expected).
The stable 2.1.0 archive has an older CLI version label; use the verified archive
filename and package.json version, not that historical label, to identify it.
This package check verifies release bytes against the published checksum,
not creative quality or destination compatibility.

**For the candidate**, use the exact 2.2.0 source checkout reviewed for
release (not an unqualified clone of the default branch). In that checkout:

```bash
npm ci --ignore-scripts && npm run build
node dist/cli.js --version    # 2.2.0 for the candidate
node dist/cli.js check examples/sample.srt   # QC report; exit 1 on errors
node dist/cli.js fix examples/sample-fixed.srt sample-reflowed.srt
```

Sample output (from [`examples/qc-report.md`](examples/qc-report.md), real run
on the bundled fixture):

```text
6 cues · 1 errors · 6 warnings · 1 info
Cue 1 · warning · line-too-long — 38 graphemes (maximum 30)
Cue 3 · error   · overlap       — overlaps the next cue by 100 ms
Cue 5 · warning · cue-too-short — 400 ms (minimum 800 ms)
```

From a clone, `node dist/cli.js` is the CLI. The reviewed GitHub release tarball also installs the `mck` and `malayalam-caption-kit` commands with a local npm install; registry publication is not required. Check the release checksum before installing.

## Running an extracted package

The distributable npm-format archive includes compiled JavaScript and TypeScript source,
the offline gallery, example inputs, licensed fonts, native C sources and the reusable
skill. It does not include platform-specific native binaries or installed dependencies.

From a fresh local npm-format archive or an installed package directory (not a global install),
use `node dist/cli.js` directly. No core runtime dependencies or TypeScript rebuild are required.
If the optional Pango/Cairo development libraries, pkg-config and compiler are already
present, build the local native helpers **inside a writable package directory**:

```sh
node scripts/build-shape.mjs
node dist/cli.js lockup examples/lockup.json new-title.png 720x1280
```

For the optional local MCP/JSON adapter, install its separate locked dependencies:

```sh
npm ci --prefix mcp --ignore-scripts
node mcp/invoke.mjs schema
npm test --prefix mcp
```

This uses npm for the adapter only; add `--offline` to the install command when the exact
dependencies are already cached. No model credentials or paid API are needed for the
local server. The [skill](skills/malayalam-type-studio/SKILL.md) and its bundled references
and verification script work with that prepared package. Building the desktop plugin
distribution still uses the reviewed source checkout (see [desktop candidate](desktop-plugin/README.md)).
Native operations are unavailable until their optional helpers build successfully.

## CLI

```bash
mck check captions.srt                      # QC report (exit 1 on errors)
mck check captions.srt --format markdown    # or json
mck fix captions.srt captions.fixed.srt     # conservative reflow + change log; no silent retiming
mck convert captions.srt captions.vtt       # SRT ⇄ WebVTT ⇄ ASS
mck ass captions.srt captions.ass           # 1080×1920 ASS script
mck ass captions.srt captions.ass --profile 720x1280 --karaoke
mck stats captions.srt
mck shape captions.srt --profile 720x1280 --font "Noto Sans Malayalam"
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
| `line-too-long` / `too-many-lines` | warning | line-count/length risk; use native shaping for measured fit |
| `cue-too-short` / `cue-too-long` | warning | flash cues and stale cues |
| `gap-too-small` | warning | changes viewers can't perceive |
| `mixed-script` | info | Malayalam + Latin (Manglish) consistency check |

Every issue names the cue number and a concrete fix. Reports in
text, JSON, or Markdown.

WebVTT QC measures supported character references once, **without changing**
source cue text, timing, or rendering. It supports semicolon-terminated
decimal/hexadecimal numeric references and the common names
`amp`, `nbsp`, `lt`, `gt`, `quot`, `apos`, `copy`, `reg`, `lrm`, and `rlm`.
Unknown, malformed, or unterminated references remain literal. Invalid numeric
scalars are measured as Unicode replacement characters and reported. This is
a bounded QC subset, not a complete HTML/WebVTT entity parser; SRT and ASS do not
apply this decoding. Markdown report excerpts are escaped as plain text.

## Fix mode

Conservative and deterministic: reflows whitespace at word boundaries and preserves cue timings. It refuses to write output while QC errors remain; manually resolve overlaps or invalid timings against the source audio. It never overwrites the input.

## Font-aware horizontal preflight (optional)

A grapheme count cannot predict how wide the shaped glyphs will be.
Inspired by [Subtitle Edit's pixel-width check](https://github.com/SubtitleEdit/subtitleedit/issues/4059),
this optional command integrates the open-source **Pango** engine using
its documented pixel-extents API. It measures logical and ink extents,
including Malayalam shaping, and flags overflow, missing glyphs and
font substitution instead of giving a false all-clear.

On macOS with Homebrew, install Pango and a compiler if absent; on Debian/Ubuntu
install `libpango1.0-dev`, `pkg-config`, a C compiler and your chosen font.
Build inside a clone:

```bash
npm ci
npm run build
npm run build:shape
node dist/cli.js shape examples/sample-fixed.srt --profile 720x1280 --font "Noto Sans Malayalam"
```

By default the preflight measures bold, matching the generated ASS style.
Select `--weight normal` for regular-weight subtitles.
Choose a bundled family or an exact locally installed font family (for example,
`Malayalam Sangam MN` on macOS). The optional native checker needs Pango 1.44+ and Fontconfig, and currently targets
macOS/Linux; ordinary CLI/library commands retain zero runtime dependencies.
It does not install software or modify subtitles. Output is a horizontal
preflight, not a final ASS/video render: font weight, kerning, final margins,
line wrapping, safe-area UI, and renderer differences still require visual QC.
It refuses styled ASS/VTT and markup; use plain text with the intended profile.

With the Mac's Malayalam Sangam MN at 32 px, normal weight, two synthetic 30-grapheme
lines of W and i measured 870 px and 210 px respectively against a 612 px
allowance. Neither had an excessive grapheme count; the first overflows.
A Malayalam-only synthetic comparison of 12 simple ക clusters and 12
സ്ത്രീ conjunct clusters measured 326 px and 937 px respectively;
only the simple-cluster line fitted the same width.
See [upstream acknowledgments](THIRD-PARTY.md) for licenses and attribution.

## Eight caption presets

Choose genuine existing Malayalam typefaces, all distributed unchanged with
their original [OFL licenses and source hashes](fonts/README.md). The
bundled fonts are used by the Pango preflight without system installation.
No glyphs are synthesised by the kit.

![Three real bundled-family specimens and Pango-measured widths for the same 10-grapheme line: Noto Sans Malayalam 396 pixels, Noto Serif Malayalam 345 pixels, Meera 276 pixels](docs/images/studio-measured-caption.png)

The comparison uses the synthetic line “കേരളത്തിന്റെ കഥകൾ” at the three
preset sizes (32px); actual native Pango widths are **396px / 345px / 276px**.
The displayed specimens use those same licensed font files in the browser,
not the native renderer. Measured horizontal fit is not a substitute for final
frame and native-language review. All eight presets are available from the CLI.

The reference sheet shows shaped glyphs, font size, weight and foreground
colour; it is not an ASS-video burn-in proof.

| Style | Font | Design |
|---|---|---|
| `classic` | Noto Sans Malayalam | Bold, neutral captions (default) |
| `cinema` | Noto Serif Malayalam | Regular, warm-white storytelling |
| `modern` | Anek Malayalam | Bolder, slightly larger creator style |
| `editorial` | Manjari | Regular Malayalam lettering |
| `high-contrast` | Noto Sans Malayalam | Larger bold text and stronger outline |
| `documentary` | Gayathri | Clear nonfiction captions |
| `classic-text` | Meera | Traditional reading texture |
| `traditional` | AnjaliOldLipi | Malayalam editorial style |

```bash
mck styles
mck fonts-dir
mck compare captions.srt --profile 720x1280
mck shape captions.srt --typography cinema --profile 720x1280 --reflow
mck ass captions.srt captions.ass --typography cinema --profile 720x1280 --fit
```

- `compare` checks all eight presets against the same planned reflow.
- `--verify-fit` refuses ASS output if the exact planned lines exceed the
  measured horizontal width or contain missing/substituted glyphs.
- `--fit` optionally tries up to six font sizes, never below 75% of the
  requested size. It preserves source cue timing and words, rejects excess
  line counts, and fails without creating an output if none fits.
- `--font`, `--weight`, `--font-size` and the frame profile remain
  explicit overrides. No letter spacing is inserted inside conjuncts.

On the bundled Malayalam sample, Manjari fit at 32 px; cinema initially
overflowed and the measured fit selected 29 px on macOS. Final display
still depends on the actual player/libass build. To render in a verified
FFmpeg build with its `subtitles`/libass filter, from the repository
directory with the source and generated ASS files present:

```bash
ffmpeg -i input.mp4 -vf "subtitles=captions.ass:fontsdir=fonts" -c:a copy output.mp4
```

The package is not a video encoder and does not download/install FFmpeg.
Check that the required filter is available on your machine.

## One-place offline Typography Studio

```bash
npm ci
npm run build
npm run build:shape
node dist/cli.js studio 8776
```

Open `http://127.0.0.1:8776/` on the same computer. Search all fonts
and styles, preview your own text in bundled fonts, inspect upstream sources
and licenses, generate transparent PNG titles, check and export measured
ASS captions, and download the combined production pack. Search and render
use the same underlying catalog and toolkit functions as the CLI.
The local server listens only on IPv4 loopback and requires a same-origin
session token for rendering; the local engine does not persist or upload submitted text.
The public gallery can fetch public release metadata; it does not send editor text.
This is a local development/creative tool, not a hardened public multi-user
hosting service. Stop the process with Ctrl+C.

### Choose your task

| I want to… | Use |
|---|---|
| Explore a font, preview axes or compare specimens | [Public gallery](https://ajayprakashk7.github.io/malayalam-caption-kit/) or local Studio; browser metrics are estimates |
| Create an original transparent title | [Named native title treatments](#cinematic-title-cards-and-ai-readable-typography-catalog) or [bilingual lockup](docs/title-lockup.md) |
| Explain broken shaping or fallback | [Glyph Clinic](docs/glyph-clinic.md), candidate only |
| Give an editor editable SRT & artwork | [Editor handoff](docs/editor-handoff.md); manual import, not a plugin |
| Preserve caption appearance as transparent artwork | [Cue overlay pack](docs/cue-overlay-pack.md), candidate only |
| Connect an assistant | [Local MCP tools and project setup](mcp/README.md); no remote model endpoint |

For an AI agent or automation:

```bash
mck find history title
mck recommend title.txt title history 720x1280
mck recommend captions.srt caption editorial 720x1280
mck pack title.txt captions.srt output.zip heritage classic 720x1280
```

`find` queries the machine-readable catalog. `recommend` actually tries
each native style and rejects unavailable or unfit glyphs, ranks viable
styles with matching catalog genre/mood first, and explains the result.
It is deterministic and does not claim to assess artistic taste or
guarantee high engagement. `pack` atomically creates a new ZIP (no
overwrite) containing a real transparent title PNG, a width-checked
ASS, the exact selected font family files and original licenses,
editor instructions, and a manifest with per-file SHA-256 checksums.
Review final footage in your actual renderer before publishing.

## Cinematic title cards and AI-readable typography catalog

The original display-title treatments are **separate from spoken captions**:
mythic bronze, cool thriller, heritage brass, electric action colour,
handwritten ink, and bold graphic coral. They use real, licensed Malayalam
fonts with intact conjunct shaping; no movie logos or proprietary fonts
are included.

![Four original native treatments of അക്ഷരം: Heritage in Rachana, Kinetic in Nupuram, Risograph in Malini, and Etched in Nupuram Calligraphy](docs/images/studio-title-specimens.png)

One short specimen rendered by the native Pango/Cairo title engine in four
of the 25 supported candidate treatments. These are original arrangements
of the bundled, licensed typefaces—not replicas of film logos or new fonts.

```bash
mck title-styles
mck catalog > typography-catalog.json
mck title title.txt title.png --title-style ember --profile 1080x1920
```

Put one to three lines of original UTF-8 Malayalam title text in `title.txt`.
Output is a transparent, full-frame RGBA PNG that editors can overlay on
video without a background. The native helper shapes glyphs, checks
coverage and width before committing the image, then applies layered
shadow/extrusion, gradient and optional deterministic grain to the intact
glyph paths. It refuses unsupported glyphs, excessive title length,
and existing output paths. Build the optional native helpers first
(`npm run build:shape`); no fonts are installed globally.

| Title style | Font | Suggested use |
| --- | --- | --- |
| ember | Dyuthi | mythic, action |
| noir | Anek Malayalam | thriller |
| heritage | Rachana | history and period storytelling |
| electric | Anek Malayalam | action / youth |
| ink | Chilanka | personal, drama |
| graphic | Baloo Chettan 2 | feel-good / comedy |
| monsoon | Gayathri | nature / travel / documentary |
| press | Meera | editorial / news / nonfiction |
| archive | AnjaliOldLipi | archival / biography / period |
| brush | Karumbi | personal / playful display |
| kinetic | Nupuram | action / motion |
| etched | Nupuram Calligraphy | craft / artefact |
| risograph | Malini | graphic print / music |
| lumen | Noto Serif Malayalam | quiet / intimate |
| rit-ala | RIT Ala | lyrical / romance (display coverage limited) |
| rit-keram | RIT Keram | folk / craft (display coverage limited) |
| rit-lasya | RIT Lasya | dance / youth (display coverage limited) |
| rit-indira | RIT Indira | editorial / nostalgia (display coverage limited) |
| rit-thaara | RIT Thaara | period / literary |
| rit-lekha | RIT Lekha | documentary / literary (display coverage limited) |
| rit-ezhuthu | RIT Ezhuthu | diary / memoir |
| rit-kutty | RIT Kutty | letters / drama |
| rit-sundar | RIT Sundar | nature / adventure |
| rit-uroob | RIT Uroob | industrial / suspense |
| rit-keraleeyam | RIT Keraleeyam | period / journalism |

A family can be browsed or measured without having a dedicated title or
caption preset. Named native title/lockup rendering and editor packs use
declared styles, while the native comparison and Glyph Clinic accept exact
bundled families and supported nominal weights. The arbitrary-family native
plan is measurement-only; it is not permission to render a new title effect.
The two browser-color records are display-preview only, never native
caption/ASS/title export fonts. For partial-coverage display families, test
the exact wording before choosing a treatment; no universal glyph claim.

The reusable [machine-readable catalog](catalog.json) contains 30 distinct native font families plus three separately labeled related variants/revisions, two separately licensed browser-only
color font records, 33 selectable caption/title styles, source URLs, licenses,
file hashes, recommended genres, supported profiles and exact commands.
An AI agent can fetch or read the JSON, choose a style suitable for a
scene, run the relevant command and validate the artifact instead of
guessing a font name. The kit works offline and does not send text to
an external service.

Design references (not copied): [Lokah title design by Yedhu Murugan](https://www.behance.net/gallery/236273083/LOKAH-CHAPTER-1-CHANDRA-TITLES),
[Lokah official key art](https://www.behance.net/gallery/234268519/LOKAH-Chapter-One-Chandra-Official-Keyarts),
[Chatha Pacha title design by Varun VSM](https://www.behance.net/gallery/242626147/Title-Design-for-CHATHA-PACHA),
and [Sarvam Maya key art](https://www.behance.net/gallery/241177935/Keyarts-for-Sarvam-Maya-%282025%29).
These informed visual hierarchy, contrast and effects only.
[MalayalamFontStyle](https://malayalamfontstyle.co.in/) and
[Malayalam Font Generator](https://malayalamfontgenerator.com/font-styles/)
offer style browsing and PNG/export ideas. [Malayalam Image Editor](https://www.malayalameditor.com/browse-font)
currently describes its fonts as legacy ASCII; those fonts are not bundled
or presumed Unicode/OFL. The catalog only uses verified Unicode fonts
from their actual upstream maintainers.

## Vertical ASS

`mck ass` writes an editable ASS subtitle script for rendering in a compatible player/encoder: 1080×1920 or
720×1280, conservative bottom margins intended to avoid platform UI (verify on your destination), bold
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
real creator workflows are especially welcome. Start with [markup-only cues](https://github.com/Ajayprakashk7/malayalam-caption-kit/issues/7) or [currently open contributor issues](https://github.com/Ajayprakashk7/malayalam-caption-kit/contribute). The WebVTT reference and orphan-sign fixes are already under contributor review ([#10](https://github.com/Ajayprakashk7/malayalam-caption-kit/pull/10), [#11](https://github.com/Ajayprakashk7/malayalam-caption-kit/pull/11)); please avoid duplicate patches. Use fictional or consented caption fixtures and avoid sharing private footage or subtitles.

## License

MIT

### Public typography gallery

The GitHub Pages gallery uses the same versioned catalog, original licensed font files and native-rendered reference art as the offline studio. It is a static browser collection: search, font specimens, side-by-side comparison (browser estimates), live variable axes, color-font previews, downloads and production command preparation work without a backend; exact Pango/Cairo title rendering, shape-fit checks and production ZIP creation require the local CLI/studio. From a reviewed **source checkout** (the Pages builder is not included in the npm archive), build the public gallery into a new directory with `node scripts/build-pages.mjs <new-output-directory>`.

### Use Malayalam Caption Kit with AI agents

![A real portable editor ZIP: full 720×1280 title PNG on a dark preview backing and cropped detail, with the two exact SRT cues, original font files and manifest](docs/images/studio-editor-handoff.png)

The image above is an annotated view of an actual synthetic editor ZIP, not
a mock-up of an editing application. All **13 declared archive members**
were independently hash-verified, and the editable SRT matches the input
exactly. The native title is shown on a dark preview backing with a
dashed safe-area guide; the PNG itself is transparent. The destination editor
still needs manual import and review. [See exact visual provenance](docs/readme-visuals.md).

The optional [local MCP adapter](mcp/README.md) exposes the same licensed catalog, native measurements and export tools over standard stdio MCP. Candidate 2.2.0 has 16 tools; published 2.1.0 has 14. The separate SDK dependency lock keeps the core CLI dependency-free. See client configuration examples, supported outputs, and explicit remote-connector limits. Real project-scoped Codex model sessions have selected title and overlay tools from ordinary requests; independently reproduced PNG/ZIP receipts matched the actual renderer. Other host installations and marketplace listings are not certified. The reusable [Malayalam Type Studio skill](skills/malayalam-type-studio/SKILL.md) gives agents a measured production workflow and synthetic verification example. The [portable editor handoff](docs/editor-handoff.md) supports documented manual SRT/PNG imports in CapCut where available and other editors; not a native editor plugin. The separate [portable cue overlay pack](docs/cue-overlay-pack.md) also exports full-frame transparent PNG caption artwork alongside editable SRT and explicit FPS/frame placement; destination-editor import remains untested. The additive [native Glyph Clinic](docs/glyph-clinic.md) locates actual Pango fallback/unknown clusters and measured full-input alternatives through the CLI and local MCP/JSON tool; diagnostic source spans are opt-in.

The 13 added RIT records retain exact original font files and licenses; [qualification evidence](docs/rit-expansion-evidence.json) distinguishes full bounded-corpus coverage from display-only candidates. No new caption preset is automatically created for a display-only font. The separately licensed Nupuram Color and Nupuram Arrows Color WOFF2 fonts are preview-only in the browser Axis Lab; native Pango/Cairo title output cannot preserve their color paints. Native caption measurement supports normal/bold, not arbitrary axis combinations. Kinetic, Etched, and Risograph use fixed verified variation settings in their native title presets. Browser control ranges are cataloged from real font metadata. No global font installation is required. Legacy Dyuthi lacks at least one rare Malayalam glyph in the extended corpus; native fit/title gates reject fallback. No typeface is certified for universal glyph coverage. Monsoon, Press, Archive and Brush use the newly qualified SMC families. Brush is display lettering, not recommended for long spoken captions. The historical ten-style reference sheet was generated from a source checkout via `scripts/render-title-specimens.py` (optional Pillow).

### Bilingual title lockups

Use `mck lockup examples/lockup.json new-title.png 720x1280` with the optional native helper for a Malayalam primary title, English/Latin-script translation, and optional episode marker in a measured center or lower-left layout. See [the lockup workflow](docs/title-lockup.md). Existing single-style title rendering is unchanged.

### Original film title expansion

Kinetic, Etched, Risograph and Lumen use independently designed geometry, print registration, engraved line texture and editorial negative space. See [the source and render notes](docs/film-title-treatments.md) and real [native examples](docs/images/film-title-kinetic.png). These are original open-font treatments, not copies of film logos or animation footage.
