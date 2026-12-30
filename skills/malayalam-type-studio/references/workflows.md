# Tools and editor workflows

Read the live tools/list schema or mcp/tool-contract.json before calls; don't invent argument keys or assume a feature exists in an older host.

| Tool | Representative JSON arguments | Result |
|---|---|---|
| mck_capabilities | {} | Counts and native helper presence only |
| mck_search_catalog | {"query":"history","kind":"title","limit":5} | Catalog records |
| mck_query_database | {"kind":"font","family":"Rachana","weight":"bold"} | Provenance and finite prior corpus |
| mck_font_details | {"family":"Rachana"} | Exact asset/rights declarations |
| mck_browser_fonts | {"query":"Nupuram"} | Browser-only color entries |
| mck_plan_typography | {"target":"native","role":"title","style":"heritage","profile":"720x1280"} | Versioned recipe, not measured |
| mck_plan_typography | {"target":"browser-preview","role":"title","family":"Malini","axes":[{"tag":"wght","value":650}]} | Declared axis preview recipe |
| mck_compare_fonts | {"text":"കേരളം ക്ഷേത്രം സ്ത്രീ","families":["Rachana","Noto Sans Malayalam"],"weight":"bold","fontSizePx":48,"profile":"720x1280"} | Actual Pango width/fallback/fit |
| mck_inspect_glyphs | {"subtitles":"<supplied plain subtitles>","format":"srt","family":"Dyuthi","weight":"normal","profile":"720x1280"} | Actual native cluster byte/grapheme ranges and self-contained measured full-input alternatives (line counts, same size/frame, zero failures and verified local font/license hashes); source text omitted by default |
| mck_check_captions | {"subtitles":"1\n00:00:00,000 --> 00:00:04,000\nകേരളം","format":"srt"} | Text QC |
| mck_recommend_typography | {"text":"കേരളം","kind":"title","mood":"history","profile":"720x1280"} | Actual viability + keyword match, not artistic ranking |
| mck_render_title | {"text":"കേരളം","style":"heritage","profile":"720x1280"} | PNG/receipt |
| mck_render_title_lockup | {"title":"കേരളം","translation":"Kerala","metadata":"HISTORY","theme":"heritage","layout":"lower-left","profile":"1080x1920"} | PNG and measured roles |
| mck_export_captions | {"subtitles":"<supplied plain subtitles>","format":"srt","style":"classic","profile":"720x1280"} | Measured ASS text and receipt |
| mck_build_editor_pack | {"title":{"kind":"legacy","text":"കേരളം","style":"heritage"},"captions":"<supplied plain subtitles>","format":"srt","captionStyle":"classic","profile":"720x1280","includeArchive":true} | Portable SRT/PNG/font/recipe ZIP; archive opt-in |
| mck_build_cue_overlay_pack | {"captions":"<supplied plain subtitles>","format":"srt","captionStyle":"classic","profile":"720x1280","fps":"30000/1001","durationMs":12000,"includeArchive":true} | Per-cue full-frame transparent PNGs, exact SRT, source, frame-start ledger, font/recipe ZIP |
| mck_build_production_pack | {"titleText":"കേരളം","subtitles":"<supplied plain subtitles>","format":"srt","titleStyle":"heritage","captionStyle":"classic","includeArchive":true} | Older native title/ASS ZIP; separate from editable exact SRT |

Editor-pack title also accepts {"kind":"lockup","lockup":{"title":"കേരളം","translation":"Kerala","theme":"heritage","layout":"center"}}. Supply both titleStartMs and titleEndMs for exact placement, otherwise returned placement is a suggested default. includeAss is optional and refuses non-centisecond timing. No arbitrary user file paths accepted. Replace placeholder subtitle strings with actual supplied text.

## Model-neutral JSON bridge

Any host able to run reviewed local commands can use the same stdio server without a model API:

    node mcp/invoke.mjs schema
    printf '%s' '{"tool":"mck_query_database","arguments":{"kind":"font","family":"Rachana"}}' | node mcp/invoke.mjs call

Pipe actual personal text privately, not through shell history. The bridge returns one JSON object; binary outputs and ASS text are omitted by default. Use --include-binary for title/lockup images, and additionally includeArchive:true for production/editor/cue-overlay pack binaries. Use --include-text for complete exported ASS text. Glyph Clinic defaults to text-free evidence; affected cluster disclosure over one-shot additionally requires includeText:true and --include-text, only when authorized. Check installed bridge support before requesting editor-pack binary delivery; the local CLI is a reliable explicit-file route. A receipt alone is not the delivered file.

## Local CLI

Use a reviewed built checkout, new output paths explicitly selected by the caller:

    node dist/cli.js catalog
    node dist/cli.js find history title
    node dist/cli.js shape captions.srt --profile 720x1280 --typography classic --format json
    node dist/cli.js title title.txt new-title.png --title-style heritage --profile 720x1280
    node dist/cli.js lockup lockup.json new-lockup.png 1080x1920
    node dist/cli.js editor-pack lockup.json captions.srt new-handoff.zip lockup classic 1080x1920 --title-start-ms 0 --title-end-ms 2000
    node dist/cli.js cue-overlays captions.srt new-overlays.zip classic 720x1280 30000/1001 12000

Add --include-ass only for exact centisecond boundaries. CLI refuses existing output; do not use unchecked shell redirection. Native helpers require local Pango/Cairo and reviewed build; no unattended installation.

For cue overlays, exact fps and integer duration must describe the target
timeline. Each full-frame PNG is manually placed at the zero-based
startFrame/endFrameExclusive ledger entries; each boundary is
ceil(milliseconds × numerator / (1000 × denominator)). Show no image in gaps,
and do not burn the editable SRT on top of the PNGs. Up to 24 distinct cue
artworks and 100 cues; explicit source timing remains unchanged. The render
does not inspect footage or guarantee editor behavior. If the pack exceeds
limits or the 25-second MCP operation budget, use smaller aligned segments
or the local CLI; seek approval for source alterations.

## Destination editor

- CapCut Desktop: Captions → Add Captions → Import file for SRT; import PNG on a track above footage. Web has SRT upload where supported; mobile no direct SRT import. Custom font import via Space may require cloud/account support. Do not claim ASS style conversion, transparent video import, timeline automation, proprietary project transfer or plugin. India availability can be restricted; do not bypass.
- DaVinci Resolve supports timed subtitles and editable styles; free version is a sensible fallback. Premiere supports SRT and official UXP; Final Cut supports SRT/FCPXML. This pack remains portable assets, not a native project.
- Use exact SRT and original licensed fonts, manually apply placement/style recipe, verify actual Malayalam shaping and contrast against footage, export a small proof. Simultaneous title and caption may require spatial review.

Official: [CapCut subtitles](https://www.capcut.com/help/how-to-import-subtitles), [PNG overlay](https://www.capcut.com/resource/how-to-get-icons-and-stickers-in-capcut), [custom fonts](https://www.capcut.com/resource/how-to-add-free-and-custom-fonts-in-capcut), [project-file limit](https://www.capcut.com/help/how-to-export-pro-project), [account/India restrictions](https://www.capcut.com/help/capcut-pro-benefits-not-working-after-purchase), [DaVinci timed subtitles](https://www.blackmagicdesign.com/uk/products/davinciresolve/edit/), [Premiere SRT](https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/import-caption-file-from-third-party-service.html), [Final Cut SRT](https://support.apple.com/en-vn/guide/final-cut-pro/ver4185ef95a/mac).

Local tool execution does not prove the model processes inputs locally. Never forward confidential content or embedded source without authorization; no spending, publishing, global fonts, exposing the Mac or unreviewed remote APIs.
