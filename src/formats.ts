import type { AssStyle, Cue, SubtitleDocument, SubtitleFormat } from "./types.js";
import { formatAssTime, formatSrtTime, formatVttTime, parseTimestamp, assertTiming, assTiming } from "./time.js";
import { assertDocumentBounds, assertCueCount, assertTextBounds } from "./limits.js";

const TIMING = /^(\S+)\s+-->\s+(\S+)(?:\s+(.*))?$/;

function normalizeNewlines(text: string): string {
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

/* ---------------------------------- SRT ---------------------------------- */

export function parseSrt(input: string): SubtitleDocument {
  assertDocumentBounds(input);
  const blocks = normalizeNewlines(input).trim().split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    if (!block.trim()) continue;
    assertCueCount(cues.length+1);
    const lines = block.split("\n");
    let i = 0;
    if (/^\d+$/.test(lines[0].trim())) i = 1;
    const timing = lines[i]?.match(TIMING);
    if (timing && lines.slice(i+1).some(line=>TIMING.test(line))) throw new Error("Missing cue separator");
    if (!timing) throw new Error(`Invalid SRT block: ${block.slice(0, 80)}`);
    cues.push({
      index: cues.length + 1,
      startMs: parseTimestamp(timing[1], "srt"),
      endMs: parseTimestamp(timing[2], "srt"),
      settings: timing[3]?.trim() || undefined,
      text: lines.slice(i + 1).join("\n").trim(),
    });
  }
  validateParsedCues(cues);
  return { format: "srt", cues };
}

export function writeSrt(doc: SubtitleDocument): string {
  if(doc.format!=="srt") throw new Error("Use writeSubtitles for format conversion");
  validateOutputCues(doc.cues);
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
  assertDocumentBounds(input);
  const text = normalizeNewlines(input);
  if (!/^WEBVTT(?:[ \t][^\n]*)?(?:\n|$)/u.test(text)) throw new Error("Invalid WebVTT header");
  const [head,...blocks] = text.split(/\n{2,}/);
  if (head.includes("-->")) throw new Error("Missing WebVTT blank line after header");
  const cues: Cue[] = [];
  const vttBlocks: string[] = [];
  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;
    if (/^(NOTE|STYLE|REGION)(?:[ \t\n]|$)/.test(trimmed)) {
      if(cues.length && /^(STYLE|REGION)(?:[ \t\n]|$)/.test(trimmed)) throw new Error("VTT STYLE/REGION after cue unsupported");
      vttBlocks.push(trimmed);
      continue;
    }
    assertCueCount(cues.length+1);
    const lines = trimmed.split("\n");
    let i = 0;
    let identifier: string | undefined;
    if (!TIMING.test(lines[0])) {
      identifier = lines[0].trim();
      i = 1;
    }
    const timing = lines[i]?.match(TIMING);
    if (timing && lines.slice(i+1).some(line=>TIMING.test(line))) throw new Error("Missing cue separator");
    if (!timing) throw new Error(`Invalid WebVTT cue: ${trimmed.slice(0, 80)}`);
    let body = lines.slice(i + 1).join("\n").trim();
    let style: string | undefined;
    const voice = body.match(/^<v\s+([^>]+)>([\s\S]*?)(?:<\/v>)?$/);
    if (voice && !/<v\s|<\/v>/u.test(voice[2])) {
      style = voice[1].trim();
      body = voice[2].trim();
    }
    cues.push({
      index: cues.length + 1,
      startMs: parseTimestamp(timing[1], "vtt"),
      endMs: parseTimestamp(timing[2], "vtt"),
      settings: timing[3]?.trim() || undefined,
      identifier,
      style,
      text: body,
    });
  }
  validateParsedCues(cues);
  return { format: "vtt", cues, vttBlocks, vttHeader: head.trimEnd() };
}

export function writeVtt(doc: SubtitleDocument): string {
  if(doc.format!=="vtt") throw new Error("Use writeSubtitles for format conversion");
  validateOutputCues(doc.cues);
  const head = [doc.vttHeader ?? "WEBVTT", ...(doc.vttBlocks ?? [])].join("\n\n");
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
    if (comma === -1) throw new Error("Missing ASS fields");
    fields.push(rest.slice(0, comma));
    rest = rest.slice(comma + 1);
  }
  fields.push(rest);
  while (fields.length < count) fields.push("");
  return fields;
}

export function assTextToPlain(raw: string): string {
  if(/\\[{}\\]|\\p[1-9]/u.test(raw)) throw new Error("Unsupported ASS drawing or escaped literal text");
  const outer=raw.replace(/\{[^{}]*\}/gu,"");
  if(/[{}]/u.test(outer)) throw new Error("Malformed ASS override braces");
  return raw
    .replace(/\{[^}]*\}/g, "")
    .replace(/\\N/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\h/g, " ")
    .trim();
}

export function plainToAssText(text: string): string {
  assertTextBounds(text);
  if (/[\\{}<>]|&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#[xX][0-9a-fA-F]+);/u.test(text)) throw new Error("ASS plain text contains markup or literal escape characters; review manually");
  return text.replace(/\n/g, "\\N");
}

export function parseAss(input: string, allowLossy = false): SubtitleDocument {
  assertDocumentBounds(input);
  const lines = normalizeNewlines(input).split("\n");
  const scriptInfo: Record<string, string> = Object.create(null);
  const styles: AssStyle[] = [];
  const cues: Cue[] = [];
  let styleFormat = DEFAULT_STYLE_FORMAT;
  let eventFormat = DEFAULT_EVENT_FORMAT;
  let section = "";
  let sawEvents = false;
  const allowedSections = new Set(["script info","v4+ styles","events"]);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if(trimmed.startsWith(";")) { if(!allowLossy) throw new Error("ASS comment would be lost; use --allow-lossy"); continue; }
    const sectionMatch = trimmed.match(/^\[(.+)\]$/);
    if (sectionMatch) {
      section = sectionMatch[1].toLowerCase();
      if (section==="events") sawEvents=true;
      if (!allowedSections.has(section) && !allowLossy) throw new Error("Unsupported ASS section: "+section);
      continue;
    }
    if (section === "script info") {
      const colon = trimmed.indexOf(":");
      if (colon > 0) {const key=trimmed.slice(0,colon).trim(); if(Object.hasOwn(scriptInfo,key)) throw new Error("Duplicate ASS script property"); scriptInfo[key]=trimmed.slice(colon+1).trim(); }
      else if(!allowLossy) throw new Error("Unsupported ASS script information");
    } else if (section.includes("styles")) {
      if (trimmed.startsWith("Format:")) {
        styleFormat = trimmed.slice(7).split(",").map((f) => f.trim());
        if (new Set(styleFormat).size!==styleFormat.length || !styleFormat.includes("Name") || styleFormat.some(f=>!DEFAULT_STYLE_FORMAT.includes(f))) throw new Error("Invalid ASS style format");
      } else if (trimmed.startsWith("Style:")) {
        const values = splitAssFields(trimmed.slice(6).trim(), styleFormat.length);
        const fields: Record<string, string> = Object.create(null);
        styleFormat.forEach((f, i) => (fields[f] = values[i]?.trim() ?? ""));
        styles.push({ name: fields["Name"] ?? `Style${styles.length + 1}`, fields });
      } else if(!allowLossy) throw new Error("Unsupported ASS style record");
    } else if (section === "events") {
      if (trimmed.startsWith("Format:")) {
        eventFormat = trimmed.slice(7).split(",").map((f) => f.trim());
        if (eventFormat.at(-1)!=="Text" || !eventFormat.includes("Start") || !eventFormat.includes("End") || new Set(eventFormat).size!==eventFormat.length || eventFormat.some(f=>!DEFAULT_EVENT_FORMAT.includes(f))) throw new Error("Unsupported ASS event format");
      } else if (/^(Dialogue|Comment):/.test(trimmed)) {
        if (trimmed.startsWith("Comment:")) { if(!allowLossy) throw new Error("ASS Comment event would be lost; use --allow-lossy"); continue; }
        assertCueCount(cues.length+1);
        const values = splitAssFields(trimmed.slice(trimmed.indexOf(":") + 1).trim(), eventFormat.length);
        const get = (name: string) => values[eventFormat.indexOf(name)]?.trim() ?? "";
        const rawText = get("Text");
        assertTextBounds(rawText);
        cues.push({
          index: cues.length + 1,
          startMs: parseTimestamp(get("Start"),"ass"),
          endMs: parseTimestamp(get("End"),"ass"),
          style: get("Style") || undefined,
          name: get("Name") || undefined,
          text: assTextToPlain(rawText),
          ass: {
            layer: get("Layer") || "0",
            marginL: get("MarginL") || "0",
            marginR: get("MarginR") || "0",
            marginV: get("MarginV") || "0",
            effect: get("Effect"),
            rawText: /[{}\\]/u.test(rawText) ? rawText : undefined,
          },
        });
      } else if(!allowLossy) throw new Error("Unsupported ASS event record");
    } else if(!allowLossy) throw new Error("ASS content outside known sections");
  }
  if(!sawEvents) throw new Error("Invalid ASS: missing Events section");
  const styleNames=styles.length?styles.map(s=>s.name):["Default"];
  if(new Set(styleNames).size!==styleNames.length || cues.some(c=>c.style&&!styleNames.includes(c.style))) throw new Error("Duplicate/unknown ASS style");
  validateParsedCues(cues);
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

export function writeAss(doc: SubtitleDocument,allowLossy=false): string {
  if(doc.format!=="ass") throw new Error("Use writeSubtitles for format conversion");
  validateOutputCues(doc.cues);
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
  if(styleFormat.some(f=>!DEFAULT_STYLE_FORMAT.includes(f)) || eventFormat.some(f=>!DEFAULT_EVENT_FORMAT.includes(f)) || eventFormat.at(-1)!=="Text") throw new Error("Unsupported ASS field format");
  const styles = doc.styles?.length ? doc.styles : [defaultAssStyle()];
  if(new Set(styles.map(x=>x.name)).size!==styles.length) throw new Error("Duplicate ASS style names");

  const out: string[] = ["[Script Info]"];
  for (const [k, v] of Object.entries(scriptInfo)) out.push(`${singleLine(k)}: ${singleLine(v)}`);
  out.push("", "[V4+ Styles]", `Format: ${styleFormat.join(", ")}`);
  for (const style of styles) {
    out.push(`Style: ${styleFormat.map((f) => csvField(style.fields[f] ?? "")).join(",")}`);
  }
  out.push("", "[Events]", `Format: ${eventFormat.join(", ")}`);
  for (const cue of doc.cues) {
    if(cue.style && !styles.some(x=>x.name===cue.style)) throw new Error("Unknown ASS style");
    const [start,end]=assTiming(cue.startMs,cue.endMs,allowLossy);
    const values: Record<string, string> = {
      Layer: cue.ass?.layer ?? "0",
      Start: formatAssTime(start),
      End: formatAssTime(end),
      Style: cue.style ?? styles[0].name,
      Name: cue.name ?? "",
      MarginL: cue.ass?.marginL ?? "0",
      MarginR: cue.ass?.marginR ?? "0",
      MarginV: cue.ass?.marginV ?? "0",
      Effect: cue.ass?.effect ?? "",
      Text: cue.ass?.rawText ?? plainToAssText(cue.text),
    };
    out.push(`Dialogue: ${eventFormat.map((f) => f === "Text" ? singleLine(values[f] ?? "") : csvField(values[f] ?? "")).join(",")}`);
  }
  return out.join("\n") + "\n";
}

/* ------------------------------- dispatch -------------------------------- */

export function detectFormat(input: string, filename?: string): SubtitleFormat {
  const ext = filename?.toLowerCase().match(/\.(srt|vtt|ass|ssa)$/)?.[1];
  if(ext==="ssa") throw new Error("Legacy SSA format unsupported");
  if (ext) return ext as SubtitleFormat;
  const head = normalizeNewlines(input).trimStart();
  if (head.startsWith("WEBVTT")) return "vtt";
  if (/^\[(Script Info|V4\+ Styles|Events)\]/im.test(head)) return "ass";
  return "srt";
}

export function parseSubtitles(input: string, filename?: string,allowLossy=false): SubtitleDocument {
  assertDocumentBounds(input);
  const format = detectFormat(input, filename);
  if (format === "vtt") return parseVtt(input);
  if (format === "ass") return parseAss(input,allowLossy);
  return parseSrt(input);
}

function validateParsedCues(cues:Cue[]):void{
  assertCueCount(cues.length);
  if(cues.length===0) throw new Error("No subtitle cues found");
  for(const c of cues) assertTextBounds(c.text);
}
function validateOutputCues(cues:Cue[]):void{
  validateParsedCues(cues);
  for(const c of cues) {assertTiming(c.startMs,c.endMs); if(!c.text.trim()) throw new Error("Cannot write empty cue"); if(/\n[ \t]*\n|\r|\u0000/u.test(c.text)) throw new Error("Cue contains unsupported blank lines or controls"); if(c.settings) singleLine(c.settings); if(c.identifier) singleLine(c.identifier); if(c.style) singleLine(c.style);}
}
function singleLine(value:string):string{
  if(/[\r\n\u0000]/u.test(value)) throw new Error("Subtitle field contains invalid line break/control");
  return value;
}
function csvField(value:string):string{
  if(value.includes(",")) throw new Error("ASS field contains comma");
  return singleLine(value);
}
export function writeSubtitles(doc: SubtitleDocument, format: SubtitleFormat,allowLossy=false): string {
  if(format!==doc.format){
    const source=doc.cues;
    const hasMetadata=doc.format==="ass" || !!doc.vttBlocks?.length || (doc.vttHeader!==undefined && doc.vttHeader!=="WEBVTT") ||
      source.some(c=>c.settings || c.identifier || c.style || c.name || c.ass?.rawText || /[<>]/u.test(c.text));
    if(hasMetadata && !allowLossy) throw new Error("Conversion would lose formatting/metadata; use --allow-lossy after review");
    // Don't reinterpret a VTT voice as an ASS style. Preserve only wording and timing.
    doc={format,cues:source.map(c=>({index:c.index,startMs:c.startMs,endMs:c.endMs,text:c.text}))};
    if(doc.cues.some(c=>/[<>]|&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#[xX][0-9a-fA-F]+);/u.test(c.text))) throw new Error("Markup/entity conversion unsupported; remove markup manually");
  }
  if (format === "vtt") return writeVtt(doc);
  if (format === "ass") return writeAss(doc,allowLossy);
  return writeSrt(doc);
}

export function convert(input: string, to: SubtitleFormat, filename?: string,allowLossy=false): string {
  return writeSubtitles(parseSubtitles(input, filename,allowLossy), to,allowLossy);
}
