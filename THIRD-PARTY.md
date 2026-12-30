# Upstream acknowledgments

This project remains MIT-licensed. The optional font preflight uses the
system's **Pango** text layout and shaping library (LGPL-2.1-or-later)
through its public C API. Pango is dynamically linked, not bundled,
and remains under its own license. The small adapter in
`native/measure.c` is original MIT-licensed code.

- [Pango project and license](https://gitlab.gnome.org/GNOME/pango)
- [Pango pixel extents API](https://docs.gtk.org/Pango/method.Layout.get_pixel_extents.html)
- [Subtitle Edit pixel-width feature](https://github.com/SubtitleEdit/subtitleedit/blob/main/docs/features/list-errors.md)
  ([original feature discussion](https://github.com/SubtitleEdit/subtitleedit/issues/4059)):
  product inspiration only; no Subtitle Edit source copied.
- Unicode UAX #29 and the host JavaScript runtime's Intl.Segmenter
  continue to provide grapheme segmentation.

The project bundles unmodified **SIL OFL 1.1** Malayalam fonts with full
license notices and upstream blob identities in [fonts/README.md](fonts/README.md).
These fonts retain their original authorship. Pango and Fontconfig binaries
are not bundled. No Subtitle Edit source was copied.

Additional original Rachana Institute of Typography fonts are distributed with the complete OFL-1.1 notices from official tagged archives. See [the font provenance table](fonts/README.md#rachana-institute-of-typography-expansion).

The [expanded RIT collection](fonts/README.md#expanded-rit-type-collection-official-tagged-releases)
preserves original released font data and complete upstream license notices,
including authorship of the six 2024–2025 competition fonts. The title
treatments are original Cairo styling applied to these licensed Unicode
fonts, not reproduced film title lettering. The two related font revisions
are separately identified rather than counted as unrelated type designs.
