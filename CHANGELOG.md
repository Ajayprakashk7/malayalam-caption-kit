# Changelog

## 1.0.0 — 2026-12-30

First complete release.

- SRT, WebVTT, and ASS/SSA parsers/writers with round-trip fidelity
  (timings, settings, identifiers, voice tags, styles, override tags)
  and conversion between all formats.
- Grapheme-cluster-safe text handling via `Intl.Segmenter`: conjuncts,
  chillu, and ZWJ sequences are never split.
- Malayalam-aware line breaking: balanced lines, breaks preferred at
  punctuation and particles, English words kept intact in Manglish.
- QC rules with severities and fixes: reading speed (graphemes/sec,
  Malayalam thresholds), line length, line count, cue duration,
  overlaps, gaps, empty cues, broken Unicode, orphaned signs,
  mixed-script notes. Text/JSON/Markdown reports.
- Deterministic fix mode with change log: reflow, proportional cue
  splitting, short-cue merging, overlap/gap repair. Wording untouched.
- Vertical ASS generation: 1080×1920 and 720×1280 profiles,
  safe-area margins, Noto Sans Malayalam default, optional
  word-by-word karaoke timing.
- CLI (`mck check|fix|convert|ass|stats`) and library API.
- Worked Malayalam example with before/after, QC report, and ASS.
