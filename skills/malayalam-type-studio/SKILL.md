---
name: malayalam-type-studio
description: Design, compare, measure and deliver Malayalam Unicode typography for cinematic titles, bilingual lockups, subtitles, reels, video captions, motion-graphics handoffs, and font/style selection. Use whenever a user asks for Malayalam film-title lettering, readable captions, custom variable typography, type libraries, editor-ready asset packs, or AI typography workflows, even if they do not name Malayalam Type Studio. Distinguish native rendering from browser preview and source rights from aesthetic inspiration.
---

# Malayalam Type Studio

Use one canonical catalog and the local measured engine. This is a reusable typography tool, not a model, proprietary font generator, film-logo library or editor automation service.

## 1. Establish the brief

Identify exact supplied wording and language, deliverable (title, bilingual lockup, caption, comparison or handoff), mood/genre, destination and frame profile. Use the existing workflow when supported. Ask only for a missing decision that materially affects the result. Do not invent a translation, episode number, historical claim, source dialogue, timing or destination feature. Label proposed translations until accepted.

- Primary title: focal Malayalam words, deliberate line breaks and substantial negative space.
- Translation: a smaller, distinguishable Latin-script line when requested.
- Metadata: quiet episode/chapter label supplied by the user, never competing with title.
- Captions: short, clean, consistent reading texture suitable for the fastest scene, not miniature movie posters.

## 2. Discover before choosing

Use mck_capabilities, mck_query_database, mck_search_catalog and mck_font_details. Prefer a narrow query, exact shipped family and actual licensed binary. Read [Selection and design](references/selection.md) for practical genre starting points. Learn general design principles from public references (mass, rhythm, contrast, depth, spacing) without copying or claiming access to custom film lettering, logos, fonts or templates. Verify provenance and license before distribution.

Use mck_plan_typography and mck_browser_fonts for adjustable variables. A recipe records intent, not a render. Browser axes/color preview cannot be assumed available to native Pango, ASS or an editing application. Native family-only plans allow measurement; native rendering requires a supported preset or lockup theme. Do not claim an arbitrary new typeface was generated.

## 3. Measure the actual words

Run mck_compare_fonts with supplied specimen/weight/profile; for captions also run mck_check_captions. Inspect native width, missing glyphs, fallback and horizontal fit. Character or grapheme counts do not establish pixel width. Malayalam chillu, conjuncts, vowel signs and joining characters must not be split by reflow, letter spacing or artificial stretching. Read [Quality gates](references/quality-gates.md).

For a missing/substituted glyph, use mck_inspect_glyphs on the exact supplied SRT/VTT, family, nominal weight and profile. It returns native shaping-cluster range evidence and actual whole-document alternatives without source text by default. Each returned alternative already includes native zero-missing/fallback/overflow counts for every measured line at the same input, size and frame plus bundled font/license digests and declared source/rights. Reuse this receipt; do not call font details or remeasure unchanged input to establish the same evidence. Enable affected-span disclosure only when explicitly needed and authorized in a trusted local host. Never silently replace a font or normalize wording.

Without native helpers, provide a browser preview or plan-only result with that label. If native measurements show missing/substituted glyphs or overflow, change to a qualified family, supported smaller size, or reviewed line break. Do not rewrite or retime approved subtitle content.

## 4. Render and verify

Use mck_render_title for one native title, mck_render_title_lockup for measured bilingual hierarchy, or the matching local CLI. Use mck_export_captions for measured ASS and mck_build_editor_pack for editable SRT/PNG handoff. If a destination cannot preserve Malayalam shaping, use mck_build_cue_overlay_pack with actual footage profile, rational FPS and duration to obtain full-frame transparent PNGs, exact SRT and frame-start placement. Ask only for missing material timing metadata; no guessing, retiming or duplicate SRT/image render.

Verify the actual artifact exists, is nonempty, matches the receipt SHA-256 and bytes, has expected frame dimensions/role proof, and retains rights documentation. Assess negative space, hierarchy, actual background contrast and mobile legibility against intended footage. Without footage and destination-renderer inspection, label creative/destination checks pending. A checksum proves an artifact, not cinematic quality or Malayalam correctness.

## 5. Deliver the usable format

Prefer the portable editor handoff for CapCut, Resolve, Premiere or Final Cut. It carries exact editable UTF-8 SRT, full-frame transparent PNG, original licensed fonts, style/placement recipes and manifest, plus optional separate ASS. It is not a native project/plugin, auto-imported styling or certified editor render. [Tool and editor workflows](references/workflows.md) gives exact arguments, CLI and manual import routes. Respect lawful supported availability; no VPN, unofficial installer, unapproved cloud upload or undocumented API.

Return chosen family/style/weight, actual measurements, artifact file/link and limits, or the exact blocker. If no artifact exists, describe the plan rather than saying it is done. Never install global fonts, access arbitrary paths, send private text to a model/service, spend, publish, or change host configuration solely because this skill was selected.

## Reusable verification

[Examples and fixtures](references/examples.md) supplies a synthetic no-model-call CLI and actual MCP example. It verifies tool operations and files, not model task-selection behavior. Any host that can read these instructions and use standard MCP, the local JSON bridge, or the reviewed CLI can use this workflow.
