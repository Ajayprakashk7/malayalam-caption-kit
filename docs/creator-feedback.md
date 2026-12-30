# Creator feedback loop

The studio is free and local-first. The website and README link to a public GitHub issue form; using the product does not automatically transmit creative inputs, files, activity history or feedback. Designers who prefer private feedback can send their maintainer an anonymized description directly rather than post a public issue.

## Pilot: three people, one task each
- Malayalam graphic designer: compare two typefaces and choose a title treatment for an original synthetic poster.
- Malayalam video editor: create one title, check two caption cues, and inspect the editor handoff; record timing, font substitution and manual steps.
- AI-assisted creator: request a title using a normal sentence in a supported local MCP host; note time to first usable output and any setup friction.

Ask what they tried, where they stopped, time to useful output, what was missing, and the next change that would most help. They decide whether to share a synthetic screenshot. Don't ask them to star, fork, or endorse the project.

## Maintainer workflow
1. Check whether a report is reproducible with synthetic inputs and identify the affected source/version. Categorize correctness, accessibility/quality, workflow friction, performance or integration.
2. Prioritize data loss, malformed glyphs, wrong timing, unreadable output and misleading compatibility claims ahead of new styles. For speed, record a consistent before/after fixture; do not compare unrelated machines or input sizes.
3. Turn the reproducible part into a small regression test. Fix on an isolated branch, independently verify actual output, then communicate the verified result through its existing issue when authorized.
4. Re-test the original creator task with consent. Track time to first useful result, avoidable steps, failure rate, and repeat usage only from feedback explicitly provided by testers. No hidden tracking or automatic uploads.

Three pilot responses are learning signals, not statistically valid adoption or a promise of universal editor compatibility.
