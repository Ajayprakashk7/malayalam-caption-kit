import type { Cue, Profile, SubtitleDocument } from "./types.js";
import { REEL_PROFILE } from "./types.js";
import { assertProfileValue, assertCueCount, assertTextBounds, MAX_TIMESTAMP_MS } from "./limits.js";
import { assertReflowOptions } from "./reflow.js";
import {
  graphemeCount,
  hasLatin,
  hasMalayalam,
  hasReplacementChar,
  startsWithOrphanSign,
  visibleGraphemeCount,
} from "./grapheme.js";

export type Severity = "error" | "warning" | "info";

export interface QcIssue {
  /** 1-based cue number. */
  cue: number;
  rule: string;
  severity: Severity;
  message: string;
  fix: string;
}

export interface QcReport {
  cueCount: number;
  issues: QcIssue[];
  summary: Record<Severity, number>;
  profile: Profile;
}

const VTT_REFERENCES: Record<string, string> = {
  "&amp;": "&",
  "&nbsp;": "\u00a0",
  "&lt;": "<",
  "&gt;": ">",
};

export function readingSpeed(cue: Cue): number {
  const seconds = (cue.endMs - cue.startMs) / 1000;
  if (seconds <= 0) return Number.POSITIVE_INFINITY;
  return visibleGraphemeCount(cue.text) / seconds;
}

/**
 * Run every QC rule. Each rule is a small pure check so contributors
 * can add one as a module + fixture (see CONTRIBUTING.md).
 */
export function checkDocument(
  doc: SubtitleDocument,
  profile: Profile = REEL_PROFILE,
): QcReport {
  assertCueCount(doc.cues.length); assertReflowOptions(profile);
  assertProfileValue(profile.errorGraphemesPerSecond,"max-cps",0.1,200,false);
  assertProfileValue(profile.warnGraphemesPerSecond,"warn-cps",0.1,200,false);
  assertProfileValue(profile.minCueMs,"min-duration",1,60_000);
  assertProfileValue(profile.maxCueMs,"max-duration",profile.minCueMs,60_000);
  assertProfileValue(profile.minGapMs,"min-gap",0,60_000);
  const issues: QcIssue[] = [];
  const add = (cue: number, rule: string, severity: Severity, message: string, fix: string) =>
    issues.push({ cue, rule, severity, message, fix });

  doc.cues.forEach((cue, idx) => {
    const n = idx + 1;
    assertTextBounds(cue.text);
    // Strip markup before decoding so escaped tags remain visible text.
    const stripped = cue.text.replace(/<[^<>]*>/gu, "");
    const plain = doc.format === "vtt"
      ? stripped.replace(/&(?:amp|nbsp|lt|gt);/gu, ref => VTT_REFERENCES[ref])
      : stripped;
    const duration = cue.endMs - cue.startMs;
    const lines = plain.split("\n");

    if (!cue.text.trim()) {
      add(n, "empty-cue", "error", "Cue has no text.", "Remove the cue or add the missing line.");
    }
    if (hasReplacementChar(cue.text)) {
      add(n, "broken-unicode", "error",
        "Text contains U+FFFD replacement characters — the source encoding was damaged.",
        "Re-export the source as UTF-8; the original characters cannot be recovered from this file.");
    }
    for (const line of lines) {
      if (line.split(/[ \t]+/u).some(startsWithOrphanSign)) {
        add(n, "orphaned-sign", "error",
          `Line starts with an orphaned vowel sign/virama: "${line.slice(0, 24)}…" — a grapheme cluster was split.`,
          "Correct the broken source cluster manually; the tool cannot infer missing letters.");
        break;
      }
    }
    if (!Number.isSafeInteger(cue.startMs) || !Number.isSafeInteger(cue.endMs) || cue.startMs<0 || cue.endMs>MAX_TIMESTAMP_MS || duration <= 0) {
      add(n, "invalid-timing", "error",
        `Cue ends at or before it starts (${duration} ms).`,
        "Give the cue a positive duration.");
    } else {
      const speed = readingSpeed({...cue,text:plain});
      if (speed > profile.errorGraphemesPerSecond) {
        add(n, "reading-speed", "error",
          `Reading speed ${speed.toFixed(1)} graphemes/sec exceeds ${profile.errorGraphemesPerSecond} — too fast to read Malayalam comfortably.`,
          "Extend the cue, split it, or shorten the text.");
      } else if (speed > profile.warnGraphemesPerSecond) {
        add(n, "reading-speed", "warning",
          `Reading speed ${speed.toFixed(1)} graphemes/sec exceeds the comfortable ${profile.warnGraphemesPerSecond} for Malayalam.`,
          "Extend the cue slightly or split it.");
      }
      if (duration < profile.minCueMs) {
        add(n, "cue-too-short", "warning",
          `Cue is only ${duration} ms (minimum ${profile.minCueMs} ms).`,
          "Merge with a neighbour or extend it.");
      }
      if (duration > profile.maxCueMs) {
        add(n, "cue-too-long", "warning",
          `Cue stays on screen ${(duration / 1000).toFixed(1)} s (maximum ${(profile.maxCueMs / 1000).toFixed(1)} s).`,
          "Split it at a clause boundary.");
      }
    }
    if (lines.length > profile.maxLines) {
      add(n, "too-many-lines", "warning",
        `Cue has ${lines.length} lines (maximum ${profile.maxLines}).`,
        "Reflow or split the cue.");
    }
    for (const line of lines) {
      const width = graphemeCount(line);
      if (width > profile.maxGraphemesPerLine) {
        add(n, "line-too-long", "warning",
          `Line is ${width} graphemes (maximum ${profile.maxGraphemesPerLine}): "${line.slice(0, 40)}…"`,
          "Reflow grapheme-safely; never split a conjunct or chillu.");
        break;
      }
    }
    if (hasMalayalam(plain) && hasLatin(plain)) {
      add(n, "mixed-script", "info",
        "Cue mixes Malayalam and Latin (Manglish). Check the English words are intentional and spelled consistently.",
        "Keep product/brand names in Latin; transliterate the rest for consistency.");
    }

    const next = doc.cues[idx + 1];
    if (next) {
      const gap = next.startMs - cue.endMs;
      if (gap < 0) {
        add(n, "overlap", "error",
          `Cue overlaps the next cue by ${-gap} ms.`,
          "Trim this cue's end or move the next cue's start.");
      } else if (gap < profile.minGapMs) {
        add(n, "gap-too-small", "warning",
          `Gap to next cue is ${gap} ms (minimum ${profile.minGapMs} ms) — viewers may miss the change.`,
          "Trim this cue's end to leave a visible gap.");
      }
    }
  });

  if(doc.cues.length===0) add(0,"no-cues","error","No subtitle cues found.","Supply a nonempty subtitle file.");
  const summary: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  for (const issue of issues) summary[issue.severity]++;
  return { cueCount: doc.cues.length, issues, summary, profile };
}

export function formatReport(report: QcReport, format: "text" | "json" | "markdown"): string {
  if (format === "json") return JSON.stringify(report, null, 2);
  const { summary, issues, cueCount } = report;
  if (format === "markdown") {
    const rows = issues.map(
      (i) => `| ${i.cue} | ${i.severity} | ${i.rule} | ${i.message.replace(/\|/g, "\\|")} | ${i.fix.replace(/\|/g, "\\|")} |`,
    );
    return [
      `# Caption QC report`,
      ``,
      `${cueCount} cues · ${summary.error} errors · ${summary.warning} warnings · ${summary.info} info`,
      ``,
      ...(issues.length
        ? ["| Cue | Severity | Rule | Problem | Fix |", "|---|---|---|---|---|", ...rows]
        : ["No issues found. ✅"]),
      ``,
    ].join("\n");
  }
  const lines = issues.map(
    (i) => `[${i.severity.toUpperCase()}] cue ${i.cue} (${i.rule}): ${i.message}\n    fix: ${i.fix}`,
  );
  return [
    `${cueCount} cues · ${summary.error} errors · ${summary.warning} warnings · ${summary.info} info`,
    ...lines,
  ].join("\n");
}
