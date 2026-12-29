/** Timestamp parsing/formatting for SRT, WebVTT and ASS. */

export function parseTimestamp(value: string): number {
  const v = value.trim();
  // ASS: H:MM:SS.cc  SRT: HH:MM:SS,mmm  VTT: [HH:]MM:SS.mmm
  const m = v.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/);
  if (!m) throw new Error(`Invalid timestamp: ${value}`);
  const [, h, min, sec, frac = "0"] = m;
  const ms = Number(frac.padEnd(3, "0").slice(0, 3));
  return ((Number(h ?? 0) * 60 + Number(min)) * 60 + Number(sec)) * 1000 + ms;
}

function parts(ms: number): [number, number, number, number] {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3_600_000);
  const min = Math.floor((clamped % 3_600_000) / 60_000);
  const sec = Math.floor((clamped % 60_000) / 1000);
  return [h, min, sec, clamped % 1000];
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
