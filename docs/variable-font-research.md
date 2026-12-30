# SMC variable and COLRv1 typefaces: bounded compatibility evidence

All font archives came from official SMC download links. The TTF files independently fetched from the website matched the released ZIP entries byte for byte. The version fields come from font metadata rather than an older website release label.

| Family | Embedded version | Variable axes | Native title path |
|---|---|---|---|
| Malini | 1.210 | wght, wdth, slnt, opsz | monochrome; arbitrary axes not wired |
| Nupuram | 1.000 | wght, wdth, slnt, SOFT | monochrome; arbitrary axes not wired |
| Nupuram Calligraphy | 1.000 | wght | monochrome; arbitrary axes not wired |
| Nupuram Color | 1.000 | wght | intentionally excluded; COLRv1 paint lost on current outline path |
| Nupuram Arrows Color | 1.000 | none | intentionally excluded; same paint constraint; educational use |

Each TTF has GSUB script shaping data; the variable TTFs have fvar, gvar and HVAR. Color TTFs examined separately have COLR version 1 and CPAL version 0. Malini supplies width and optical-size control; Nupuram supplies a distinctive softness axis; Calligraphy supplies high-contrast pen-like display shapes distinct from Chilanka. Color and Arrows are actually multicolor in the tested browser, not gradients invented from a monochrome outline.

With macOS Pango 1.58.2/HarfBuzz 14.6.0, three standard families passed the existing 46-line corpus at 32/48px and normal/bold, zero fallback/unknown. Separate test of direct Cairo painting showed Nupuram Color orange-gold paints, but the existing project uses pango_cairo_layout_path; extracting that same layout path and filling it white produced entirely monochrome lettering. No native color workflow is claimed. A temporary private Pango map with explicit variation settings changed the three-line Malini measured ink width from 837 to 687 px; Nupuram width changed from 974 to 821 px. This confirms technical capability, **not** current project interface support.

Chromium headless on macOS loaded the official WOFF2 files for all five, confirmed actual custom family use via the DevTools CSS font inspection API and rendered all five. The same three standard TTF binaries used by this package were also checked in Chromium with no fallback and near-identical widths (854.7, 1004.6 and 1315.0 px). Browser WOFF2 combined-axis widths were 1030.2 to 854.7 px (Malini), 1175.5 to 1004.9 px (Nupuram), 1262 to 1315.2 px (Calligraphy) on the same specimen. Color changed visible weight without changing this specimen's width; Arrows did not change because it is static. Color rendering was visually confirmed. Other browsers, FFmpeg/libass and other engines have not been certified. Browser-only variants remain separate records and root browser-fonts/ assets, deliberately outside the native Fontconfig discovery directory, for compatibility-gated Axis Lab preview; they do not appear in supported native font lists or generated editor packs. The npm package explicitly includes browser-fonts/ for the browser Axis Lab; it remains outside native fonts/ and the allowlist serves only the two exact checksummed WOFF2 files.

Catalog digests and coverage data describe bounded inputs, not comprehensive Unicode certification or native Malayalam aesthetic approval. Sources: SMC official pages/archives and upstream [Malini](https://gitlab.com/smc/fonts/Malini), [Nupuram](https://gitlab.com/smc/fonts/Nupuram) under OFL 1.1. No proprietary film lettering or third-party logos were reproduced.
