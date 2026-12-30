# Security policy

The runtime is offline and uses no external APIs or credentials. Build dependencies are separately declared and locked.

Use trusted subtitle paths and a trusted working directory. Input is bounded to 8 MiB/10,000 cues/8,192 UTF-16 code units per parsed cue; reflow work is bounded by token and profile limits. Inputs that exceed supported format/size/syntax fail rather than being silently repaired. CLI output is exclusive and complete via a temporary file and atomic hard link. Shell redirection is outside this safeguard. This is not a sandbox, durability guarantee, renderer security audit or proof of native-language reading quality.

Before native bundled-font measurements, title rendering and production packs, the engine verifies every declared native font and license SHA-256 and rejects undeclared directory entries or symlinked assets. An engine operation reuses a synchronous verification snapshot, never a cross-request cache; pack assets use the verified bytes. This is not an upstream-authenticity or hostile-concurrent-filesystem guarantee. Explicitly selected system font families remain available for native preflight, but the report labels them unverified.

Please report actual security defects privately via GitHub vulnerability reporting if enabled. Include a minimal synthetic reproduction, version and expected/actual result; do not attach private subtitles.
