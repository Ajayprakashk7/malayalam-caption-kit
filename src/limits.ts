// Bounded, deterministic offline processing. Limits are not media/player guarantees.
export const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;
export const MAX_CUES = 10_000;
export const MAX_CUE_CHARS = 8192;
export const MAX_TOKENS = 512;
export const MAX_TIMESTAMP_MS = 359_999_999; // 99:59:59.999

export function assertTextBounds(text: string): void {
  if (text.length > MAX_CUE_CHARS) throw new Error("Cue exceeds character limit");
  if (/\p{Surrogate}/u.test(text)) throw new Error("Cue contains invalid Unicode surrogate");
}
export function assertDocumentBounds(input: string): void {
  if (Buffer.byteLength(input, "utf8") > MAX_DOCUMENT_BYTES) throw new Error("Document exceeds 8 MiB");
  if (input.includes("\u0000") || /\p{Surrogate}/u.test(input)) throw new Error("Invalid Unicode input");
}
export function assertCueCount(count: number): void {
  if (count > MAX_CUES) throw new Error("Document exceeds cue limit");
}
export function assertProfileValue(n: number, label: string, min: number, max: number, integer = true): void {
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw new Error(`Invalid ${label}: expected ${min}..${max}`);
  }
}
