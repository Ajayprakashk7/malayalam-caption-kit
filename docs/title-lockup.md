# Bilingual title lockups (native renderer)

A regular multi-line title uses one font size and effect. A translation can force the Malayalam title to shrink and an episode marker can compete with the main line. The new **lockup** command keeps the existing title renderer unchanged while providing three independent, measured roles:

- Required Malayalam primary title (one or two lines).
- Required Latin-script translation (one line).
- Optional episode/chapter label (one line, above the title).

Choose theme `monsoon`, `heritage`, or `noir` and layout `center` or `lower-left`. These original layouts use exact bundled fonts, not the lettering of any film. The lower-left layout reserves upper picture space, a 22% right margin and 24% bottom region; this is a conservative composition rule, **not** a guarantee of any platform UI safe area. The centered layout uses 11% horizontal margins.

    npm run build:shape
    npm run build
    node dist/cli.js lockup examples/lockup.json new-title.png 720x1280

Use `1080x1920` for the other supported profile. The resulting full-frame transparent PNG can be overlaid in an editor; the command reports actual alpha boundaries and pixel counts per role. Every painted pixel must stay inside the declared safe rectangle. Role bands cannot overlap. Primary and secondary font sizes are independently measured with a 1.9× minimum title/translation ratio and 1.3× translation/metadata ratio. Unknown glyphs, fallback fonts, oversized text, insufficient fit and unsafe painter bounds are rejected. Use an explicit line break in a long primary title; automatic wrapping is not silent, and translation/metadata cannot be multi-line.

The output is deliberately restrained for compositing; the creator still reviews contrast and placement against the intended footage. Native arbitrary font selection, arbitrary assets, browser raster export, and provider-specific safe-area guarantees are out of scope. Existing `mck title` and title presets are unchanged.

## Verification

`npm run test:lockup` invokes the optional native helper, checks both frame profiles and independently decodes PNG alpha with FFmpeg. The API reports measured role size/family and exact RGBA alpha bounds, not an estimated browser layout. 

### Contrast and mobile preview

The same unmodified 720×1280 monsoon PNG was inspected on a dark teal CSS gradient, a pale cream/blue gradient, and the heritage PNG on a mixed light/dark gradient at desktop and mobile widths. The near-white secondary text read cleanly over dark teal, but became weak on the pale/mixed regions despite the thin dark outline. Representative sRGB face/background colors (#F7F7F0 vs #122A2C) give approximately 14:1 contrast; the same face vs #F2F0E7 is close to 1:1. These are illustrative swatches, not a contrast guarantee for the actual gradient or footage. On bright footage, move the overlay to a darker negative-space area, or have an editor manually add a subdued dark backplate/feathered strip or stronger outline after checking the actual frame. No footage or background is automatically altered; the exported PNG stays transparent.

### Visual Studio

Open the local studio with `mck studio`, choose **Studio → Bilingual lockup**, enter the three roles and choose treatment, composition and frame. Render a transparent PNG locally and inspect the measured role receipt. The four preview backgrounds are CSS only; they never modify the exported PNG. Changing any composition field invalidates the previous render and its download. Download the exact input JSON or copy the CLI/MCP arguments to reproduce it.

The GitHub Pages browser gallery cannot execute Pango/Cairo. It shows three actual bundled native reference PNGs with fixed input labels and measured receipts, never a fake live rendering of the user's text. Input JSON and MCP arguments are prepared locally in the browser. No browser render calls, file uploads or arbitrary file paths are accepted. The local rendering endpoint requires the same loopback host, origin and session token as existing Studio tools; it returns the PNG and a measured receipt header without echoing text or local paths.
