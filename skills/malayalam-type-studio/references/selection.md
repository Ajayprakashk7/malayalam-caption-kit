# Select typography by role, genre and actual words

Start with the catalog. These are design starting points, not ways to mimic a protected movie logo. Exact style IDs, supported weights and rights come from current catalog records.

| Brief | Title candidate | Caption candidate | Rationale |
|---|---|---|---|
| History, period, folklore | heritage (Rachana), archive (AnjaliOldLipi) | classic-text (Meera), traditional (AnjaliOldLipi), cinema (Noto Serif Malayalam) | Traditional forms, restrained warm depth; let dates and images carry the story. |
| Documentary, travel, nature | monsoon (Gayathri), press (Meera) | documentary (Gayathri), classic (Noto Sans Malayalam) | Clear rhythm, spare composition. |
| Thriller, mystery | noir (Anek Malayalam) | classic, cinema, high-contrast | Tension through scale and negative space, not distressed body text. |
| Mythic, action | ember (Dyuthi) or electric (Anek Malayalam) | modern (Anek Malayalam), classic | Distinct display weight and accents; keep captions steady. |
| Personal, romance, drama | ink (Chilanka), brush (Karumbi) | cinema, editorial (Manjari) | Handwritten display feels personal; retain clean reading roles. |
| Comedy, youth | graphic (Baloo Chettan 2), electric | modern, classic | Playful forms and energy, not a new effect on every word. |
| News, nonfiction, explainer | press (Meera), archive | editorial, classic-text | Editorial structure, accurate wording, readable dates and names. |

Check actual Malayalam plus any Latin-script content. Equal grapheme counts can have different measured widths. Choose a coherent primary direction and at most one intentionally contrasting display role. Use restrained outline and shadow to separate text from footage, not replace legibility. Leave space for faces, objects, action rail and subtitle area. Preview over representative light, dark and busy footage. Platform UI margins are not universal.

Native bilingual themes heritage, monsoon and noir and layouts center and lower-left measure separate roles. Keep Malayalam primary dominant; translation secondary, metadata tertiary. Native lockup hierarchy enforces at least 1.9× title/translation and 1.3× translation/metadata font size ratios when those roles are present. Ask for intended translation rather than inventing it.

## Customization boundaries

- Native shipped fonts have source/license and binary hashes; perform per-text Pango checks. Normal/bold support varies by family.
- Browser Axis Lab previews declared axes (wght, wdth, slnt, opsz, SOFT) where that specific family supports them. Exact case and bounds matter.
- Native presets fix supported family/weight; arbitrary native axes and custom paths are not accepted by this MCP. Never modify shipped font binaries or promote a browser appearance into a verified native render.
- Browser-only COLRv1 WOFF2 entries are not native title/ASS families. Browser preview qualification does not guarantee all-device or editor export.
- A saved recipe records declared options and digests, not a new font, render, or permanent agent memory.

## Reference rights

Study mass, rhythm, texture, pacing, hierarchy and contrast using lawful public references or user-provided material. Do not reconstruct a film's unique custom logo or claim another designer's typography as yours. Use genuinely licensed fonts, preserve binaries, original licenses and authorship; avoid extracting closed templates or proprietary font files. Catalog declarations are not legal opinions. Confirm exact licensing before redistribution; outside editor assets retain independent rights.
