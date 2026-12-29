import type { AssStyle, Cue, SubtitleDocument, SubtitleFormat } from "./types.js";
import { formatAssTime, formatSrtTime, formatVttTime, parseTimestamp } from "./time.js";

const TIMING = /^(\S+)\s+-->\s+(\S+)(?:\s+(.*))?$/;

function normalizeNewlines(text: string): string {
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

/* ---------------------------------- SRT ---------------------------------- */

export function parseSrt(input: string): SubtitleDocument {
  const blocks = normalizeNewlines(input).trim().split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    if (!block.trim()) continue;
    const lines = block.split("\n");
    let i = 0;
    if (/^\d+$/.test(lines[0].trim())) i = 1;
    const timing = lines[i]?.match(TIMING);
    if (!timing) throw new Error(`Invalid SRT block: ${block.slice(0, 80)}`);
    cues.push({
      index: cues.length + 1,
      startMs: parseTimestamp(timing[1]),
      endMs: parseTimestamp(timing[2]),
      settings: timing[3]?.trim() || undefined,
      text: lines.slice(i + 1).join("\n").trim(),
    });
  }
  return { format: "srt", cues };
}

export function writeSrt(doc: SubtitleDocument): string {
  return (
    doc.cues
      .map(
        (cue, i) =>
          `${i + 1}\n${formatSrtTime(cue.startMs)} --> ${formatSrtTime(cue.endMs)}` +
          `${cue.settings ? ` ${cue.settings}` : ""}\n${cue.text}`,
      )
      .join("\n\n") + "\n"
  );
}

/* --------------------------------- WebVTT -------------------------------- */

export function parseVtt(input: string): SubtitleDocument {
  const text = normalizeNewlines(input);
  if (!text.startsWith("WEBVTT")) throw new Error("Invalid WebVTT: missing WEBVTT header");
  const blocks = text.split(/\n{2,}/).slice(1);
  const cues: Cue[] = [];
  const vttBlocks: string[] = [];
  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (/^(NOTE|STYLE|REGION)\b/.test(trimmed)) {
      vttBlocks.push(trimmed);
      continue;
    }
    const lines = trimmed.split("\n");
    let i = 0;
    let identifier: string | undefined;
    if (!TIMING.test(lines[0])) {
      identifier = lines[0].trim();
      i = 1;
    }
    const timing = lines[i]?.match(TIMING);
    if (!timing) throw new Error(`Invalid WebVTT cue: ${trimmed.slice(0, 80)}`);
    let body = lines.slice(i + 1).join("\n").trim();
    let style: string | undefined;
    const voice = body.match(/^<v\s+([^>]+)>([\s\S]*?)(?:<\/v>)?$/);
    if (voice) {
      style = voice[1].trim();
      body = voice[2].trim();
    }
    cues.push({
      index: cues.length + 1,
      startMs: parseTimestamp(timing[1]),
      endMs: parseTimestamp(timing[2]),
      settings: timing[3]?.trim() || undefined,
      identifier,
      style,
      text: body,
    });
  }
  return { format: "vtt", cues, vttBlocks };
}

export function writeVtt(doc: SubtitleDocument): string {
  const head = ["WEBVTT", ...(doc.vttBlocks ?? [])].join("\n\n");
  const body = doc.cues
    .map((cue) => {
      const lines: string[] = [];
      if (cue.identifier) lines.push(cue.identifier);
      lines.push(
        `${formatVttTime(cue.startMs)} --> ${formatVttTime(cue.endMs)}` +
          `${cue.settings ? ` ${cue.settings}` : ""}`,
      );
      lines.push(cue.style ? `<v ${cue.style}>${cue.text}</v>` : cue.text);
      return lines.join("\n");
    })
    .join("\n\n");
  return `${head}\n\n${body}\n`;
}

/* ----------------------------------- ASS --------------------------------- */

const DEFAULT_STYLE_FORMAT = [
  "Name", "Fontname", "Fontsize", "PrimaryColour", "SecondaryColour",
  "OutlineColour", "BackColour", "Bold", "Italic", "Underline", "StrikeOut",
  "ScaleX", "ScaleY", "Spacing", "Angle", "BorderStyle", "Outline", "Shadow",
  "Alignment", "MarginL", "MarginR", "MarginV", "Encoding",
];
const DEFAULT_EVENT_FORMAT = [
  "Layer", "Start", "End", "Style", "Name", "MarginL", "MarginR", "MarginV",
  "Effect", "Text",
];

function splitAssFields(line: string, count: number): string[] {
  const fields: string[] = [];
  let rest = line;
  for (let i = 0; i < count - 1; i++) {
    const comma = rest.indexOf(",");
    if (comma === -1) break;
    fields.push(rest.slice(0, comma));
    rest = rest.slice(comma + 1);
  }
  fields.push(rest);
  while (fields.length < count) fields.push("");
  return fields;
}

export function assTextToPlain(raw: string): string {
  return raw
    .replace(/\{[^}]*\}/g, "")
    .replace(/\\N/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\h/g, " ")
    .trim();
}

export function plainToAssText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/\n/g, "\\N");
}

export function parseAss(input: string): SubtitleDocument {
  const lines = normalizeNewlines(input).split("\n");
  const scriptInfo: Record<string, string> = {};
  const styles: AssStyle[] = [];
  const cues: Cue[] = [];
  let styleFormat = DEFAULT_STYLE_FORMAT;
  let eventFormat = DEFAULT_EVENT_FORMAT;
  let section = "";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith(";")) continue;
    const sectionMatch = trimmed.match(/^\[(.+)\]$/);
    if (sectionMatch) {
      section = sectionMatch[1].toLowerCase();
      continue;
    }
    if (section === "script info") {
      const colon = trimmed.indexOf(":");
      if (colon > 0) scriptInfo[trimmed.slice(0, colon).trim()] = trimmed.slice(colon + 1).trim();
    } else if (section.includes("styles")) {
      if (trimmed.startsWith("Format:")) {
        styleFormat = trimmed.slice(7).split(",").map((f) => f.trim());
      } else if (trimmed.startsWith("Style:")) {
        const values = splitAssFields(trimmed.slice(6).trim(), styleFormat.length);
        const fields: Record<string, string> = {};
        styleFormat.forEach((f, i) => (fields[f] = values[i]?.trim() ?? ""));
        styles.push({ name: fields["Name"] ?? `Style${styles.length + 1}`, fields });
      }
    } else if (section === "events") {
      if (trimmed.startsWith("Format:")) {
        eventFormat = trimmed.slice(7).split(",").map((f) => f.trim());
      } else if (/^(Dialogue|Comment):/.test(trimmed)) {
        if (trimmed.startsWith("Comment:")) continue;
        const values = splitAssFields(trimmed.slice(trimmed.indexOf(":") + 1).trim(), eventFormat.length);
        const get = (name: string) => values[eventFormat.indexOf(name)]?.trim() ?? "";
        const rawText = get("Text");
        cues.push({
          index: cues.length + 1,
          startMs: parseTimestamp(get("Start")),
          endMs: parseTimestamp(get("End")),
          style: get("Style") || undefined,
          name: get("Name") || undefined,
          text: assTextToPlain(rawText),
          ass: {
            layer: get("Layer") || "0",
            marginL: get("MarginL") || "0",
            marginR: get("MarginR") || "0",
            marginV: get("MarginV") || "0",
            effect: get("Effect"),
            rawText: rawText !== plainToAssText(assTextToPlain(rawText)) ? rawText : undefined,
          },
        });
      }
    }
  }
  return { format: "ass", cues, scriptInfo, styles, styleFormat, eventFormat };
}

export function defaultAssStyle(overrides: Partial<Record<string, string>> = {}): AssStyle {
  const fields: Record<string, string> = {
    Name: "Default",
    Fontname: "Noto Sans Malayalam",
    Fontsize: "48",
    PrimaryColour: "&H00FFFFFF",
    SecondaryColour: "&H0000FFFF",
    OutlineColour: "&H00000000",
    BackColour: "&H64000000",
    Bold: "-1", Italic: "0", Underline: "0", StrikeOut: "0",
    ScaleX: "100", ScaleY: "100", Spacing: "0", Angle: "0",
    BorderStyle: "1", Outline: "3", Shadow: "1",
    Alignment: "2", MarginL: "40", MarginR: "40", MarginV: "60",
    Encoding: "1",
    ...overrides,
  };
  return { name: fields["Name"], fields };
}

export function writeAss(doc: SubtitleDocument): string {
  const scriptInfo = {
    Title: "Malayalam captions",
    ScriptType: "v4.00+",
    PlayResX: "1080",
    PlayResY: "1920",
    WrapStyle: "2",
    ScaledBorderAndShadow: "yes",
    ...(doc.scriptInfo ?? {}),
  };
  const styleFormat = doc.styleFormat ?? DEFAULT_STYLE_FORMAT;
  const eventFormat = doc.eventFormat ?? DEFAULT_EVENT_FORMAT;
  const styles = doc.styles?.length ? doc.styles : [defaultAssStyle()];

  const out: string[] = ["[Script Info]"];
  for (const [k, v] of Object.entries(scriptInfo)) out.push(`${k}: ${v}`);
  out.push("", "[V4+ Styles]", `Format: ${styleFormat.join(", ")}`);
  for (const style of styles) {
    out.push(`Style: ${styleFormat.map((f) => style.fields[f] ?? "").join(",")}`);
  }
  out.push("", "[Events]", `Format: ${eventFormat.join(", ")}`);
  for (const cue of doc.cues) {
    const values: Record<string, string> = {
      Layer: cue.ass?.layer ?? "0",
      Start: formatAssTime(cue.startMs),
      End: formatAssTime(cue.endMs),
      Style: cue.style ?? styles[0].name,
      Name: cue.name ?? "",
      MarginL: cue.ass?.marginL ?? "0",
      MarginR: cue.ass?.marginR ?? "0",
      MarginV: cue.ass?.marginV ?? "0",
      Effect: cue.ass?.effect ?? "",
      Text: cue.ass?.rawText ?? plainToAssText(cue.text),
    };
    out.push(`Dialogue: ${eventFormat.map((f) => values[f] ?? "").join(",")}`);
  }
  return out.join("\n") + "\n";
}

/* ------------------------------- dispatch -------------------------------- */

export function detectFormat(input: string, filename?: string): SubtitleFormat {
  const ext = filename?.toLowerCase().match(/\.(srt|vtt|ass|ssa)$/)?.[1];
  if (ext) return ext === "ssa" ? "ass" : (ext as SubtitleFormat);
  const head = normalizeNewlines(input).trimStart();
  if (head.startsWith("WEBVTT")) return "vtt";
  if (/^\[(Script Info|V4\+ Styles|Events)\]/im.test(head)) return "ass";
  return "srt";
}

export function parseSubtitles(input: string, filename?: string): SubtitleDocument {
  const format = detectFormat(input, filename);
  if (format === "vtt") return parseVtt(input);
  if (format === "ass") return parseAss(input);
  return parseSrt(input);
}

export function writeSubtitles(doc: SubtitleDocument, format: SubtitleFormat): string {
  if (format === "vtt") return writeVtt(doc);
  if (format === "ass") return writeAss(doc);
  return writeSrt(doc);
}

export function convert(input: string, to: SubtitleFormat, filename?: string): string {
  return writeSubtitles(parseSubtitles(input, filename), to);
}
