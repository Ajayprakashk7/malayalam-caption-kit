# Portable editor handoff

Export a native, measured set of Malayalam typography assets that can be **imported using documented editor workflows**, without installing or talking to the editor. This is not a CapCut project, plugin, automatic timeline, remote API, or guarantee of the destination editor's Malayalam shaping.

Build the optional Pango/Cairo helpers using `npm run build:shape` (see root README for platform-specific prerequisites).

## CLI

Single title:

```sh
mck editor-pack title.txt captions.srt handoff.zip heritage classic 720x1280 --title-start-ms 0 --title-end-ms 2000
```

Bilingual lockup with plain WebVTT (the lockup JSON follows `mck lockup`):

```sh
mck editor-pack lockup.json captions.vtt handoff.zip lockup classic 1080x1920
```

Append `--include-ass` if you also need a **separate** libass-compatible caption file. ASS only represents centiseconds: an ASS request with non-centisecond input timing fails, instead of retiming the SRT. Only new ZIP output paths are accepted.

If title placement is omitted, 0–2000 ms is an explicitly labeled suggestion, not an inferred scene or footage timing. Set both title placement boundaries to override it.

The in-memory API is `editorPack({title, captions, format, captionStyle, profile, titleStartMs?, titleEndMs?, includeAss?})`. `title` is `{kind:"legacy",text,style}` or `{kind:"lockup",lockup:{title,translation,metadata?,theme?,layout?}}`. It returns `{zip,manifest}`, never writes paths by itself.

## What is in the ZIP?

- `captions.srt`: editable UTF-8 SubRip, exact cue wording, source line breaks and integer millisecond timing; no automatic retiming or reflow. Plain VTT is converted without metadata loss. Inputs with metadata, markup, ambiguous whitespace, non-sequential SRT numbering or unsupported controls fail closed. Up to 100 cues and 48 KiB; split longer projects.
- `title.png`: genuine full-frame transparent legacy title or bilingual title lockup at the selected vertical resolution. The engine checks decoded alpha pixel bounds and, for lockups, validates individual role geometry.
- `fonts/`: exact original font binaries and accompanying license texts for selected title/caption roles, checked against the native catalog. No redistribution of CapCut's proprietary fonts, effects or templates.
- `style-recipe.json`: manual style reference, type family, supported weight, measured font size, color, margins and alpha evidence. Not an editor-native style file.
- `placement.json`: exact caption cue boundaries plus title placement, suggested layer and any simultaneous title/caption cue numbers. It uses timeline milliseconds; a destination editor may quantize to frames.
- `source/`: the reviewed submitted Unicode caption/title text or reserialized title lockup JSON. CLI UTF-8 decoding recognizes a BOM; this is not an archival guarantee of original file bytes.
- `optional/captions.ass`: optional independent libass route, which may reflow line breaks but preserves exact representable timings.
- `manifest.json`: byte sizes, SHA-256 for all other ZIP members, text QC and native preflight evidence. `README.txt` contains the import steps.

Native Pango measures the **actual source caption lines**, reduces font size conservatively if necessary, rejects unknown/substituted glyphs and refuses any line still too wide. It does not claim final video readability, visual design, or target-editor behavior.

## CapCut (only where lawfully available)

1. Extract the ZIP. Open a project using the matching vertical resolution and footage aligned to timeline zero.
2. Desktop: Captions → Add captions → Import file → select `captions.srt`. Web: Captions → Upload caption file (where supported). [Official subtitle import help](https://www.capcut.com/help/how-to-import-subtitles). Mobile does not offer direct subtitle-file import.
3. Import `title.png`, place it above the footage, and use `placement.json` to position it at full-frame scale and enter its title interval. [Official transparent PNG workflow](https://www.capcut.com/resource/how-to-get-icons-and-stickers-in-capcut).
4. If authorized and supported by your account, select the original font family in the editor (custom upload through Space may be needed). [Official custom font guidance](https://www.capcut.com/resource/how-to-add-free-and-custom-fonts-in-capcut). Do not assume local font installation, cloud import rights, weight/axis support, or exact visual parity.
5. Apply the recipe manually and verify an actual export with the acceptance checklist below.

CapCut confirms that direct third-party project-file transfer is not supported ([official help](https://www.capcut.com/help/how-to-export-pro-project)). ASS styling and transparent motion-video import are not certified. We found no documented general-purpose CapCut Desktop MCP/timeline plugin API.

On 30 December 2026, Apple's public India storefront lookup for CapCut app ID 1500855883 returned no listing, while the US lookup returned a listing. This does not establish every desktop/web surface's availability or an exact government order. CapCut [official account guidance](https://www.capcut.com/help/capcut-pro-benefits-not-working-after-purchase) warns India-created accounts may have Pro disabled. Do not use VPNs, unofficial installers or other restriction bypasses. Bundle generation runs entirely offline and requires no CapCut account or upload.

CapCut built-in and AI assets have separate [material licensing restrictions](https://web-sg.capcut.com/clause/material-license-agreement?lang=en); this kit uses only reviewed bundled fonts and original renderer output. Do not assume all editor-provided material is cleared for commercial redistribution.

## Other editors

The same SRT and PNG files are portable. Prefer DaVinci Resolve free when available: [official timed-caption support](https://www.blackmagicdesign.com/uk/products/davinciresolve/edit/) and [free edition](https://www.blackmagicdesign.com/products/davinciresolve). Premiere: [official SRT import](https://helpx.adobe.com/premiere/desktop/add-text-images/insert-captions/import-caption-file-from-third-party-service.html). Final Cut Pro: [official SRT import](https://support.apple.com/en-vn/guide/final-cut-pro/ver4185ef95a/mac). Each editor requires its own import and rendering test.

## Destination-editor acceptance checklist

Verify cue count and start/end times; review frame quantization, first and last cues, Malayalam chillu/conjuncts, and caption legibility. Check the PNG over a contrasting background to establish real transparency. Inspect title/caption simultaneous placement and typography with actual footage, then export a small review segment. Do not certify the editor output using native preflight alone.
