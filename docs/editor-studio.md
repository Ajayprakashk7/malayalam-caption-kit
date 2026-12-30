# Studio editor handoff and public sample

The Studio uses the same native editor-pack engine and local session safeguards as other operations. It exports portable input assets for documented editor workflows, **not a CapCut project/plugin or automatic project editor**.

## Native Studio API

POST /api/editor-pack with the exact local Origin, X-MCK-Token from GET /api/session, and Content-Type: application/json. The server accepts only the following bounded inline fields:

- title: {kind:"legacy", text, style} or {kind:"lockup", lockup:{title, translation, metadata?, theme?, layout?}}.
- captions: plain SRT/VTT text, up to 16,000 UTF-16 code units, 48,000 UTF-8 bytes, and 100 cues. No unsupported metadata, styling or silent retiming.
- format: srt or vtt; captionStyle: exact current catalog caption preset; profile: 720x1280 or 1080x1920.
- titleStartMs and titleEndMs: both required together when supplied; integer milliseconds within 24 hours, positive duration. If omitted the engine identifies 0–2000 ms as a suggested default, not an inferred edit.
- includeAss: optional boolean, default false. ASS timing must be representable in centiseconds.

Successful response: application/zip, attachment filename editor-handoff.zip, X-MCK-SHA256 and the compact JSON X-MCK-Editor-Pack-Receipt header (schema version, kind, bytes, SHA-256, cue count, profile and scope). No submitted text or local filenames are echoed in the header. The actual ZIP includes the exact approved inline source; treat it as private when using private material. No user output path, account or network operation is accepted by the endpoint.

## Public demonstration

[Sample ZIP](../studio/editor-sample/editor-handoff.zip) · [Exact checksum and receipt](../studio/editor-sample/manifest.json)

This sample was created offline from two synthetic Malayalam caption cues and an original bilingual lockup. It contains actual SRT, transparent PNG, exact licensed original fonts and license texts, source text, style/placement JSON, README and manifest. The archive's checksums and CRC were verified. It is not a user's footage and asserts no final creative quality or destination import.

For a source checkout with native helpers built, reproduce it with a new path:

    node dist/cli.js editor-pack skills/malayalam-type-studio/fixtures/history-lockup.json skills/malayalam-type-studio/fixtures/history-captions.srt new-demo.zip lockup classic 720x1280 --title-start-ms 0 --title-end-ms 2000

Font rendering bytes may differ by qualified renderer environment; verify the checksums for your actual output rather than assuming the distributed sample's SHA. The checked-in sample's manifest is authoritative for that exact sample archive.

## Use in a supported editor

Follow [portable editor handoff](editor-handoff.md) and official [CapCut subtitle import](https://www.capcut.com/help/how-to-import-subtitles) and [PNG overlay](https://www.capcut.com/resource/how-to-get-icons-and-stickers-in-capcut) workflows. Desktop/Web can import supported SRT where available. Import the transparent PNG as a separate full-frame overlay, then manually apply the style and placement reference. Custom font import may require supported cloud/account access; no font upload is performed here.

CapCut's [official project-file limitation](https://www.capcut.com/help/how-to-export-pro-project) means this is not a proprietary CapCut timeline. Some India-created accounts may be restricted ([official account guidance](https://www.capcut.com/help/capcut-pro-benefits-not-working-after-purchase)); do not bypass regional restrictions. DaVinci Resolve and other SRT/PNG-capable editors are portable alternatives. Preview actual Malayalam glyphs, contrast, footage, frame timing and the editor's exported result before claiming destination compatibility.
