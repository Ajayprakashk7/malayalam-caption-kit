import { MAX_TIMESTAMP_MS } from "./limits.js";
import type { SubtitleFormat } from "./types.js";

/** Strict timestamp parsing. Generic callers can use any supported syntax. */
export function parseTimestamp(value: string, format?: SubtitleFormat): number {
  const v = value.trim();
  let m: RegExpMatchArray | null = null;
  if ((!format || format === "srt") && (m = v.match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/))) {
    // SRT
  } else if ((!format || format === "ass") && (m = v.match(/^(\d{1,2}):(\d{2}):(\d{2})\.(\d{2})$/))) {
    // ASS centiseconds
  } else if ((!format || format === "vtt") && (m = v.match(/^(?:(\d{2}):)?(\d{2}):(\d{2})\.(\d{3})$/))) {
    // WebVTT
  } else throw new Error(`Invalid ${format ?? ""} timestamp: ${v.slice(0, 32)}`);
  const [, h, min, sec, frac] = m;
  if (Number(min) >= 60 || Number(sec) >= 60) throw new Error("Timestamp minutes/seconds out of range");
  const ms = ((Number(h ?? 0) * 60 + Number(min)) * 60 + Number(sec)) * 1000 + Number(frac.padEnd(3, "0"));
  assertTimestamp(ms);
  return ms;
}

export function assertTimestamp(ms: number): void {
  if (!Number.isSafeInteger(ms) || ms < 0 || ms > MAX_TIMESTAMP_MS) throw new Error("Timestamp out of range");
}
export function assertTiming(start: number, end: number): void {
  assertTimestamp(start); assertTimestamp(end);
  if (end <= start) throw new Error("Cue must have positive duration");
}
function parts(ms: number): [number, number, number, number] {
  assertTimestamp(ms);
  return [Math.floor(ms / 3_600_000), Math.floor((ms % 3_600_000) / 60_000), Math.floor((ms % 60_000) / 1000), ms % 1000];
}
const pad = (n: number, w = 2) => String(n).padStart(w, "0");
export function formatSrtTime(ms: number): string {
  const [h, m, s, milli] = parts(ms);
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(milli, 3)}`;
}
export function formatVttTime(ms: number): string {
  const [h, m, s, milli] = parts(ms);
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(milli, 3)}`;
}
export function formatAssTime(ms: number): string {
  const [h, m, s, milli] = parts(ms);
  return `${h}:${pad(m)}:${pad(s)}.${pad(Math.floor(milli / 10))}`;
}
/** Export exact centiseconds unless lossy conversion explicitly accepted. */
export function assTiming(start: number, end: number, allowLossy = false): [number, number] {
  assertTiming(start, end);
  if (!allowLossy && (start % 10 || end % 10)) throw new Error("ASS cannot represent exact millisecond timings; use --allow-lossy");
  const s = Math.floor(start / 10) * 10;
  const e = Math.ceil(end / 10) * 10;
  assertTiming(s, e);
  return [s, e];
}
