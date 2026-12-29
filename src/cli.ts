#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { parseSubtitles, writeSubtitles } from "./formats.js";
import { checkDocument, formatReport } from "./qc.js";
import { fixDocument } from "./fix.js";
import { generateAss, VERTICAL_1080, VERTICAL_720 } from "./assgen.js";
import { BROADCAST_PROFILE, REEL_PROFILE, type Profile, type SubtitleFormat } from "./types.js";

const HELP = `malayalam-caption-kit — offline Malayalam subtitle QC, reflow and vertical ASS

Usage:
  mck check <file.srt|.vtt|.ass> [--format text|json|markdown] [profile flags]
  mck fix <in> <out> [--no-split] [--no-merge] [profile flags]
  mck convert <in> <out.srt|.vtt|.ass>
  mck ass <in> <out.ass> [--profile 1080x1920|720x1280] [--karaoke] [--font "Noto Sans Malayalam"]
  mck stats <file>

Profile flags:
  --profile reel|broadcast     (default reel: 2 lines, 30 graphemes/line)
  --max-line <n>  --max-lines <n>  --max-cps <n>  --min-gap <ms>  --min-duration <ms>

check exits 1 when errors are found. Use - for stdin/stdout where sensible.
`;

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

function profileFrom(args: string[]): Profile {
  const base = flag(args, "profile") === "broadcast" ? BROADCAST_PROFILE : REEL_PROFILE;
  const num = (name: string, fallback: number) => {
    const v = flag(args, name);
    return v === undefined ? fallback : Number(v);
  };
  return {
    ...base,
    maxGraphemesPerLine: num("max-line", base.maxGraphemesPerLine),
    maxLines: num("max-lines", base.maxLines),
    errorGraphemesPerSecond: num("max-cps", base.errorGraphemesPerSecond),
    minGapMs: num("min-gap", base.minGapMs),
    minCueMs: num("min-duration", base.minCueMs),
  };
}

function readInput(path: string): string {
  return path === "-" ? readFileSync(0, "utf8") : readFileSync(path, "utf8");
}

function writeOutput(path: string, content: string): void {
  if (path === "-") process.stdout.write(content);
  else writeFileSync(path, content);
}

function formatOf(path: string): SubtitleFormat {
  const ext = extname(path).toLowerCase();
  if (ext === ".vtt") return "vtt";
  if (ext === ".ass" || ext === ".ssa") return "ass";
  return "srt";
}

function main(argv: string[]): number {
  const [command, ...args] = argv;
  const positional = args.filter((a) => !a.startsWith("--") && a !== flag(args, "format") && a !== flag(args, "profile") && a !== flag(args, "font"));
  // Simpler positional extraction: drop known flag values.
  const flagNames = new Set(["format", "profile", "font", "max-line", "max-lines", "max-cps", "min-gap", "min-duration"]);
  const files: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) {
      if (flagNames.has(args[i].slice(2))) i++;
    } else files.push(args[i]);
  }
  void positional;

  switch (command) {
    case "check": {
      if (!files[0]) throw new Error("check needs an input file");
      const doc = parseSubtitles(readInput(files[0]), files[0]);
      const report = checkDocument(doc, profileFrom(args));
      const format = (flag(args, "format") ?? "text") as "text" | "json" | "markdown";
      console.log(formatReport(report, format));
      return report.summary.error > 0 ? 1 : 0;
    }
    case "fix": {
      if (!files[0] || !files[1]) throw new Error("fix needs <in> <out>");
      const doc = parseSubtitles(readInput(files[0]), files[0]);
      const { document, changes } = fixDocument(doc, {
        profile: profileFrom(args),
        splitLongCues: !args.includes("--no-split"),
        mergeShortCues: !args.includes("--no-merge"),
      });
      writeOutput(files[1], writeSubtitles(document, formatOf(files[1])));
      for (const change of changes) console.error(change);
      console.error(`${changes.length} change(s); wording unchanged.`);
      return 0;
    }
    case "convert": {
      if (!files[0] || !files[1]) throw new Error("convert needs <in> <out>");
      const doc = parseSubtitles(readInput(files[0]), files[0]);
      writeOutput(files[1], writeSubtitles(doc, formatOf(files[1])));
      return 0;
    }
    case "ass": {
      if (!files[0] || !files[1]) throw new Error("ass needs <in> <out.ass>");
      const doc = parseSubtitles(readInput(files[0]), files[0]);
      const vertical = flag(args, "profile") === "720x1280" ? VERTICAL_720 : VERTICAL_1080;
      writeOutput(
        files[1],
        generateAss(doc, {
          profile: vertical,
          karaoke: args.includes("--karaoke"),
          font: flag(args, "font"),
          reflowProfile: profileFrom(args),
        }),
      );
      return 0;
    }
    case "stats": {
      if (!files[0]) throw new Error("stats needs an input file");
      const doc = parseSubtitles(readInput(files[0]), files[0]);
      const report = checkDocument(doc, profileFrom(args));
      const span = doc.cues.length
        ? (doc.cues[doc.cues.length - 1].endMs - doc.cues[0].startMs) / 1000
        : 0;
      console.log(
        `${doc.cues.length} cues · ${span.toFixed(1)}s span · ` +
          `${report.summary.error} errors · ${report.summary.warning} warnings · ${report.summary.info} info`,
      );
      return 0;
    }
    case "--help":
    case "-h":
    case "help":
    case undefined:
      console.log(HELP);
      return 0;
    default:
      console.error(`Unknown command: ${command}\n\n${HELP}`);
      return 2;
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
