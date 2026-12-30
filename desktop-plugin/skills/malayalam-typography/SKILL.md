---
name: malayalam-typography
description: Discover licensed Malayalam typography, select measured font treatments, validate inline subtitles and prepare native captions or title assets.
---

Use the named local Malayalam Caption Kit tools; do not assume the native renderer is installed. 

1. Call `mck_capabilities` before native work; helper presence is not proof that rendering succeeds.
2. Use `mck_query_database` or `mck_search_catalog` with narrow filters. Explain the declared license, source, and the difference between a prior finite corpus and a current specimen test.
3. For browser-only color fonts, use `mck_browser_fonts`. Do not request native color output or arbitrary variation axes; they are unsupported. Native weight selection is normal or bold where shipped.
4. For a supplied specimen, use `mck_compare_fonts`; actual native width/coverage is scoped to this exact text, size and font. A width fit does not certify reading quality or final video rendering.
5. Use `mck_check_captions` for inline plain SRT/VTT. For an actual title, ASS or editor ZIP, call the corresponding render/export/pack tool; verify returned receipt, size and result. The ZIP content is opt-in and client transfer support varies.
6. Never request credentials, unapproved private text, arbitrary filesystem paths, public publication, or network services from this server. If a helper or supported font is missing, state the blocker or use the static gallery. Do not fabricate assets or a quality score.

The local server is not a standalone AI model. The host handles conversation data and its own permissions. No automatic file saving or publishing.
