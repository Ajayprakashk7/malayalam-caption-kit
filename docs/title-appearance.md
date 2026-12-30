# Native title appearance qualification (art revision 2.2)

This is a concrete renderer appearance audit, not a score for artistic quality
or a native Malayalam reader study. It revises 17 of the 25 existing title
presets intentionally: no font, wording, shaping or fit algorithm changed.
The remaining eight styles produced byte-identical PNGs at both resolutions
on the same Mac and build dependencies. The reviewed baseline was commit
`20f7beaf32e15a3599cab08d79d70e8f0cb3c0db`.

## Why the artwork changed

The earlier gradient treatment spanned the whole title block; on a two-line
title this made the lower words much darker. Thick extrusion or duplicated
registration sometimes dominated the shape, and the halftone overprinted
fine character strokes. Two identical light editorial treatments could
disappear on pale footage. The design changes preserve variation among
handwriting, poster type, literary type, archival engraving and print labels
rather than applying one generic glowing effect to every font.

- Electric, Monsoon and Brush now use luminous midtones and shallow effects.
  The bronze, steel, warm archive and coral families retain distinct palettes
  with reduced shadow depth and contour thickness.
- Kinetic uses closer registration offsets. Lasya has a separate subtle
  copper registration treatment, not the same doubled cyan/red edge.
- Risograph's lower dot screen is smaller and less opaque. Indira uses a flat,
  solid ink print strip and thin side rule.
- Press and Lekha are explicitly dark editorial inks for **light footage**,
  without a large cast shadow. Do not use them on dark scenes without a
  contrasting pale backing field.
- Ala, Kutty and Keraleeyam have lighter lower faces. Other new treatments
  remain unchanged.

Every catalog title record has background guidance. Bright titles do not
automatically work on pale footage; choose a dark-ink style or add a
contrasting backing plate. The warm print strip is a deliberate independent
field, not a native editor layer API. Busy imagery can defeat even a good
static title: review the actual frame or simplify the backing area.

## Measured evidence

The repeatable local audit renders the exact same original text
`നിഴലിന്റെ\nദേശങ്ങൾ` at 720×1280 and 1080×1920 for every style, with four
original procedural illustrative swatches: charcoal, pale ivory, teal
midtone, and high-detail alternating checker-like values. It builds a temporary
test-only native glyph-face mask using the exact Pango layout and fitted size
and independently decodes each actual RGBA PNG with FFmpeg. Comparison is
performed on face-mask interior pixels, excluding most shadows and
antialiasing; opaque adjacent-edge contrast is an additional proxy. Panel
styles are measured against their own backing color, not the unrelated
footage below the panel.

The tenth-percentile ratio (p10) and proportion of face pixels below 3:1 are
reported per swatch. The 3:1 large-display-text benchmark is an engineering
proxy inspired by W3C—not a claim of WCAG conformance for a movie title,
a guarantee of reading speed, or a substitute for Malayalam reader review.

The [full measured before/after evidence](title-quality-audit.json) records
each of 50 render pairs, hashes, geometry masks, and four-background
measurements. All 50 mask hashes are byte-identical before/after. 34 PNGs
changed intentionally and 16 remained byte-identical on the measured
environment. All intended swatches have p10 ≥3:1 and at most 10% of measured
face pixels below 3:1. Non-intended bright/detailed swatches frequently fail
and remain a human review gate; do not falsely claim automatic color
selection, accessibility certification, film-grade acting or native-reader approval.

Selected 1080p native proof comparisons:

![Before and after appearance proof, first group](images/title-quality-before-after-1.png)

![Before and after appearance proof, second group](images/title-quality-before-after-2.png)

![Before and after appearance proof, third group](images/title-quality-before-after-3.png)

Each pair uses a shared, independently verified lossless crop rectangle that
includes all visible source pixels, proportional scaling and clear margins.
The displayed scene fields are representative; numerical metrics refer to
their corresponding measured procedural swatches. Browser layout checks
found zero clipped or unloaded images across all three evidence pages.
See the [exact crop and layout receipts](title-proof-layout-evidence.json).
For a cleaner editorial overview without metric labels, see the
[optional title specimen sheet](images/title-editorial-specimen.png).

The images are composited QA specimens using generated swatches, not actual
film frames or a production-quality promotional poster.

## Reproduce and test

Build the reviewed optional native helpers and run the targeted regression:

```sh
npm run build:shape
npm run test:title-quality
# New output directory; all 25 styles in both sizes; may take a few minutes.
python3 scripts/audit-title-quality.py /path/to/new-audit --enforce
```

To regenerate comparison pages after retaining the exact baseline and revised
audit output folders:

```sh
python3 scripts/render-title-quality-proof.py /path/to/before-audit /path/to/after-audit /path/to/new-proof
```

The comparison helper verifies source hashes and every decoded pixel of
each lossless shared crop. Open the generated HTML in a local browser at
1500×1320 for the comparison pages (1500×1340 for the editorial specimen).
The audit uses local Node, Python stdlib, a C compiler, Pango/Cairo/Fontconfig,
and FFmpeg. No cloud, network or model call. It writes fresh proof PNGs,
face masks, numerical reports and optional offline HTML specimen sheets.
Exact PNG digests are environment-specific; the actual intended-background
regression runs fresh native renders rather than asserting all platform
pixels are identical. The non-native evidence test protects recorded
geometry, intentional change set and catalog guidance. Existing native
integration tests separately check alpha, dimensions, safe bounds, unsupported
glyph refusal and source-preserving output.

## Design references

- [Typotheque, Designing Type Systems](https://www.typotheque.com/articles/designing-type-systems)
  and [Optical sizes](https://www.typotheque.com/fonts/optical-sizes): separate
  display and text roles, preserve proportion, spacing, detail and optical intent.
- [Pangram Pangram, Choosing typefaces](https://pangrampangram.com/blogs/journal/choosing-typefaces)
  and [Display fonts](https://pangrampangram.com/blogs/journal/best-display-fonts):
  compare options in context; let expressive letterforms supply much of
  the character rather than adding competing decoration.
- [W3C contrast technique G145](https://www.w3.org/WAI/WCAG21/Techniques/general/G145.html):
  3:1 large-text contrast benchmark and a backing/halo where background varies.

Only the principles informed this original renderer treatment; no foundry
art, movie logos, fonts beyond the already licensed project assets, or
copyrighted footage were copied.
