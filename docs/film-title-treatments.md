# Original Malayalam film-title art direction

These are four reusable, original native Unicode treatments. They do not recreate a film's custom lettering, trade identity, keyart, illustration or composition. No reference imagery is embedded or distributed. They are flat transparent RGBA title overlays, except Risograph's deliberately bounded paper strip behind the letterforms; they do not automatically change footage.

## Portfolio research

The following credited portfolio references were visually inspected through public image previews. Their images and title designs remain their creators' work. Only broad, non-exclusive principles were studied:

- [Lokah: Chapter 1 – Chandra, official keyarts](https://www.behance.net/gallery/234268519/LOKAH-Chapter-One-Chandra-Official-Keyarts), title design Yedhu Murugan, Aesthetic Kunjamma creative direction Arun Ajikumar and Deepak Jyothibasu: compact title silhouette, restrained hierarchy and material accents.
- [Thudarum official title design](https://www.behance.net/gallery/212050975/Title-Design-for-Thudarum), Varun VSM: confident broad strokes, soft forms, uncluttered contrast.
- [Chatha Pacha official title design](https://www.behance.net/gallery/242626147/Title-Design-for-CHATHA-PACHA), Varun VSM: directional energy and editorial print texture. No slash, logo structure or letters have been reproduced.
- [A.R.M. official title design](https://www.behance.net/gallery/178834357/Title-Design-for-ARM), Varun VSM: material cues convey genre; the original title's molten lettering and ornament are not reproduced.
- [Bramayugam key art portfolio](https://www.behance.net/gallery/197607887/Key-art-posters-Bramayugam-%282024%29), Kishor Gopi/Aesthetic Kunjamma: tonal restraint and purposeful negative space. No poster imagery, photography or letterforms are copied.

## New original treatments

| Style | Original construction | Licensed native family | Creative workflow |
|---|---|---|---|
| Kinetic | Full glyphs with restrained offset teal/coral registration, flat bright face; true slant/width/softness axes | Nupuram, fixed wght850/wdth85/slnt−10/SOFT0 | Sport/movement, optional editor reveal with offsets settling |
| Etched | Multi-contour edge and clipped diagonal/crosshatch engraving, flat ivory face | Nupuram Calligraphy, fixed wght700 | Craft, artefacts, heritage textures; optional light-sweep reveal |
| Risograph | Localized opaque paper label, navy ink, restrained coral register edge, lighter clipped halftone | Malini, fixed wght800/wdth110/opsz48 | Graphic, comedy, print-style sequences; optional paper-then-ink reveal |
| Lumen | Monochrome open serif shapes and two short asymmetric rules; no gradient or grain | Noto Serif Malayalam, bold | Quiet drama, reflective documentary; optional rule then title reveal |

Motion suggestions are editorial concepts only. These PNGs are static and do not include independently animated layers.

### Native proofs (720×1280 transparent PNG)

- [Kinetic](images/film-title-kinetic.png) – മിന്നലിന്റെ വഴി
- [Etched](images/film-title-etched.png) – കല്ലിന്റെ ഓർമ്മ
- [Risograph](images/film-title-risograph.png) – നഗരത്തിന്റെ താളം
- [Lumen](images/film-title-lumen.png) – മൗനത്തിന്റെ വെളിച്ചം

The fixed variation settings are applied by Pango to the official bundled font, not simulated with arbitrary glyph distortion. The native renderer requires exact declared family, no missing glyphs, no fallback, and fit inside the frame. Added paint is checked against all-alpha pixel bounds; opaque areas remain under 35% of the frame. These are not final footage contrast checks or guarantees of native Malayalam artistic approval.

Use `mck title title.txt new.png --title-style kinetic --profile 720x1280` (or the other three IDs, at 1080x1920 as required). The default style and output format remain unchanged. Art revision 2.2 intentionally refines the palettes and effects; see the [native appearance audit](title-appearance.md). Browser Axis Lab supports flexible preview settings, but the native treatments here use fixed axis instances, not arbitrary user-supplied variation parameters.
