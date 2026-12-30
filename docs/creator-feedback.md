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

## Optional local diagnostic summary

The footer's optional diagnostic panel is **off by default**. If enabled, the browser counts only a fixed allowlist of views, explicit search submissions (not the query), filters, and operation attempts/outcomes. Counts remain in page memory, saturate at 999, and are cleared on disable or reload. It records no text, files, error strings, timing of individual events, device IDs, cookies or browsing activity. Downloading the JSON is a local action, and sharing it is entirely separate and manual. Attempts without recorded outcomes are not proof that someone abandoned a task. Public gallery estimates and local renderer operations are different surfaces, labeled in the report. Review voluntarily submitted reports weekly; do not infer active users or adoption from them.

View counts reflect route transitions, not repeated re-renders of the same view. “Success” means the requested operation returned a result (for example, a caption QC report may contain rejected cues); it does not certify creative quality, fit, or final editor output.
