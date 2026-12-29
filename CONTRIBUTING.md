# Contributing

Thanks for helping Malayalam captions read properly.

## Setup

```bash
npm install
npm test        # builds, then runs the full test suite
```

Node ≥ 20. Zero runtime dependencies — please keep it that way;
devDependencies for tooling are fine.

## Easiest first contribution: a QC rule

1. Add a small pure check in `src/qc.ts` inside `checkDocument`
   (or a helper it calls). Give it a kebab-case rule id, a severity
   (`error` = unreadable/broken, `warning` = hard to read,
   `info` = worth a human look), a message naming the measured
   value, and a concrete `fix` suggestion.
2. Add a fixture to `tests/kit.test.mjs`: a cue that triggers your
   rule and, ideally, a similar cue that must not.
3. If fix mode can repair it deterministically without changing
   wording, add that to `src/fix.ts` with a change-log line and a
   test. If it can't, say so in the PR — a good warning is enough.

## Ground rules

- **Grapheme safety is non-negotiable.** Never measure or cut text
  by `.length`, code units, or code points. Use the helpers in
  `src/grapheme.ts`. Tests with conjuncts (ക്ഷ, സ്ത്രീ), chillu
  (ൻ, ൾ), and ZWJ sequences must pass.
- **Fix mode never alters wording.** Line breaks, cue boundaries,
  and timings only, always logged, always deterministic.
- **Examples must be natural Malayalam.** If you're not a native
  speaker, flag example text for native review in the PR.
- Keep PRs focused: one rule, one format quirk, or one profile.

## Reporting bugs

Use the issue templates. A minimal subtitle file that reproduces
the problem (a few cues) is worth more than a description — please
strip anything private first.
