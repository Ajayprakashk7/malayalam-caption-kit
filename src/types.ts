export type SubtitleFormat = "srt" | "vtt" | "ass";

export interface Cue {
  /** 1-based position in the source file (reassigned on write). */
  index: number;
  startMs: number;
  endMs: number;
  /** Plain text; lines separated by \n. Wording is never altered by fix mode. */
  text: string;
  /** ASS style name / VTT voice, when present. */
  style?: string;
  /** ASS actor name field. */
  name?: string;
  /** SRT/VTT cue settings suffix (e.g. position), preserved verbatim. */
  settings?: string;
  /** VTT cue identifier, preserved verbatim. */
  identifier?: string;
  /** ASS event fields preserved for round-trip. */
  ass?: {
    layer?: string;
    marginL?: string;
    marginR?: string;
    marginV?: string;
    effect?: string;
    /** Original text with override tags, when it differs from plain text. */
    rawText?: string;
  };
}

export interface AssStyle {
  name: string;
  /** Raw comma-separated field values keyed by the Format line. */
  fields: Record<string, string>;
}

export interface SubtitleDocument {
  format: SubtitleFormat;
  cues: Cue[];
  /** ASS script info (Title, PlayResX, …), preserved. */
  scriptInfo?: Record<string, string>;
  /** ASS styles, preserved. */
  styles?: AssStyle[];
  /** ASS style Format field order, preserved. */
  styleFormat?: string[];
  /** ASS event Format field order, preserved. */
  eventFormat?: string[];
  /** VTT header blocks (NOTE/STYLE/REGION), preserved verbatim. */
  vttBlocks?: string[];
  /** Exact WebVTT header lines (including optional timestamp mapping). */
  vttHeader?: string;
}

export interface Profile {
  maxGraphemesPerLine: number;
  maxLines: number;
  /** Reading-speed warning threshold, graphemes per second. */
  warnGraphemesPerSecond: number;
  /** Reading-speed error threshold, graphemes per second. */
  errorGraphemesPerSecond: number;
  minCueMs: number;
  maxCueMs: number;
  minGapMs: number;
}

/**
 * Default profile tuned for vertical Reels/Shorts with Malayalam text.
 * Malayalam graphemes carry more visual information than Latin letters
 * (conjuncts and vowel signs pack a syllable into one cluster), so the
 * comfortable reading speed is lower than the ~20 cps Latin guideline:
 * warn above 14 graphemes/sec, error above 20.
 */
export const REEL_PROFILE: Profile = {
  maxGraphemesPerLine: 30,
  maxLines: 2,
  warnGraphemesPerSecond: 14,
  errorGraphemesPerSecond: 20,
  minCueMs: 800,
  maxCueMs: 7000,
  minGapMs: 84, // two frames at 24 fps
};

export const BROADCAST_PROFILE: Profile = {
  maxGraphemesPerLine: 42,
  maxLines: 2,
  warnGraphemesPerSecond: 17,
  errorGraphemesPerSecond: 25,
  minCueMs: 1000,
  maxCueMs: 7000,
  minGapMs: 80,
};
