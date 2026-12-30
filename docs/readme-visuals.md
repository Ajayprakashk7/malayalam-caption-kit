# Malayalam Type Studio — README design & evidence

The cover and three editorial spreads are original, repository-native artwork
prepared from release documentation commit `18bdaa28f47804fc3ef6d368316e0a2c9ecda3a4`.
They are not concept UI screenshots or generated imitations of Malayalam glyphs.

## Art direction

- [Fontshare](https://www.fontshare.com/): specimens are the artwork; ownership and
  technical labels remain secondary.
- [Pangram Pangram](https://pangrampangram.com/): bold display scale and contrasting
  voices within an editorial system.
- [Google Fonts](https://fonts.google.com/): compare actual typefaces with
  meaningful controls rather than character-count claims.
- [Commercial Type](https://commercialtype.com/): strong flat colour blocks,
  typography-led negative space and consistent specimen annotation.

Only principles were transferred. No external artwork or typeface was downloaded
or incorporated. The word on the cover and spread is the ordinary Malayalam word
“അക്ഷരം”. All title specimens are real native output of the repository renderer.
No film logos, custom movie lettering or protected source artwork was copied.
Original upstream font files and preserved notices are listed in
[the font directory](../fonts/README.md).

## Reproduce the visual evidence

Use a reviewed source checkout and optional Pango/Cairo/Fontconfig development
libraries. Compile the engine and native helpers as documented in the README.
The following commands produce only original synthetic outputs in a new folder.

```sh
npm ci --ignore-scripts
npm run build
npm run build:shape
mkdir native-evidence
printf 'അക്ഷരം\n' > native-evidence/hero.txt
for style in lumen heritage kinetic etched risograph; do
  node dist/cli.js title native-evidence/hero.txt "native-evidence/$style.png" \
    --title-style "$style" --profile 1080x1920
done
node dist/cli.js compare skills/malayalam-type-studio/fixtures/history-captions.srt \
  --profile 720x1280 --format json > native-evidence/compare.json
node dist/cli.js editor-pack \
  skills/malayalam-type-studio/fixtures/history-lockup.json \
  skills/malayalam-type-studio/fixtures/history-captions.srt \
  native-evidence/handoff.zip lockup classic 720x1280 \
  --title-start-ms 0 --title-end-ms 2000 --include-ass
unzip -p native-evidence/handoff.zip title.png > native-evidence/pack-title.png
```

For the optional *documentation* composition, provide Playwright and Chromium
in a separately prepared environment; these are not product dependencies.
`PLAYWRIGHT_PATH` can point to that installation and `CHROMIUM_EXECUTABLE` to
a reviewed local Chromium binary:

```sh
node docs/design/compose-readme.cjs . native-evidence new-visuals
```

The script uses real transparent PNGs, the original licensed bundled TTFs,
browser typography and actual measurement data. It crops transparent margins
for specimens and uses the complete 9:16 PNG for placement context. Exact
native output bytes may vary with the rendering backend/font stack.

## Measured results on the supplied fixture

The [complete native comparison output](design/readme-measurements.json) records
the rendered width of each line, font, grapheme count, font integrity, fallback,
and missing glyph counts. The featured same-phrase first line has ten graphemes.

| Preset | Family and weight | Font size | Measured width | Usable width |
| --- | --- | ---: | ---: | ---: |
| Classic | Noto Sans Malayalam, bold | 32px | 396px | 612px |
| Cinema | Noto Serif Malayalam, normal | 32px | 345px | 612px |
| Classic Text | Meera, normal | 32px | 276px | 614px |

Widths are native Pango results. The enlarged glyph specimens in the comparison
panel are browser-rendered using the same real font files and do not claim
pixel-identical native results.

The [actual editor package manifest](design/readme-editor-manifest.json) records
13 declared members. Every member's byte length and SHA-256 was independently
verified against the generated ZIP, and the PNG matched a separate native
lockup invocation byte-for-byte. The two SRT cues were preserved exactly. The
editor image uses this actual PNG with a preview background, dashed safe-area
guide and enlarged detail; it does not show a running editor or rendered video.

### Recorded native input and output fingerprints

```text
e0c0c1325aca9f8472245fd45d0aaca21422c1c36ac25af8ece3b948e4a9252c  lumen.png
edabb8f496b4041dfab68eb3613452bf4059952547dea4a9d036556df635b27c  heritage.png
23f1c6acfe4ad747cfb3168079c06c6b0acc6605c07771bd0332f609b00d8156  kinetic.png
f8e0c6cef19f19314e3d949e169bf9b50b6a096986f0396daeb1aab4743648da  etched.png
64c8ef445077026fd4bf948f2a7586a679e9ad987aee03a398cf674bb23ff509  risograph.png
ac95db4c1c50f9e524f9af370aef361f575256427e82f7a7231d4a0547378b45  compare.json
82374b5821547da91ceb3694a95d9b23cd070c39901f17de537badda8cc4abfa  pack-title.png
32d22d71fed4b7474e465d70b219b19e63ab512352a3f0657a4339239db48c0c  handoff.zip
```

The legacy [caption render](images/malayalam-caption-render-reference.png),
[typography sample](images/typography-reference.png), and
[cinematic title proof](images/cinematic-title-reference.png) remain available
as historical QA artifacts, rather than the studio's introductory identity.
