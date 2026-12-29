import type { Cue, Profile, SubtitleDocument } from "./types.js";
import { REEL_PROFILE } from "./types.js";
import { visibleGraphemeCount } from "./grapheme.js";
import { breakLines, splitTextBalanced } from "./reflow.js";

export interface FixOptions {
  profile?: Profile;
  /** Split cues whose text cannot fit the line profile. Default true. */
  splitLongCues?: boolean;
  /** Merge too-short adjacent cues when they fit together. Default true. */
  mergeShortCues?: boolean;
}

export interface FixResult {
  document: SubtitleDocument;
  /** Deterministic, human-readable change log. Wording is never altered. */
  changes: string[];
}

const clone = (cue: Cue): Cue => ({ ...cue, ass: cue.ass ? { ...cue.ass } : undefined });

/**
 * Repair a document deterministically:
 *  1. drop empty cues
 *  2. merge too-short adjacent cues that fit the profile together
 *  3. split over-long cues, timing shared proportionally to grapheme count
 *  4. repair overlaps and too-small gaps
 *  5. reflow every cue grapheme-safely
 * Text wording is never changed — only line breaks, cue boundaries
 * and timings.
 */
export function fixDocument(doc: SubtitleDocument, options: FixOptions = {}): FixResult {
  const profile = options.profile ?? REEL_PROFILE;
  const changes: string[] = [];
  let cues = doc.cues.map(clone);

  cues = cues.filter((cue) => {
    if (!cue.text.trim()) {
      changes.push(`cue ${cue.index}: removed empty cue`);
      return false;
    }
    return true;
  });

  if (options.mergeShortCues !== false) {
    const merged: Cue[] = [];
    for (const cue of cues) {
      const prev = merged[merged.length - 1];
      const combinedText = prev ? `${prev.text.replace(/\n/g, " ")} ${cue.text.replace(/\n/g, " ")}` : "";
      const fits =
        prev &&
        cue.startMs - prev.endMs <= 500 &&
        cue.endMs - prev.startMs <= profile.maxCueMs &&
        visibleGraphemeCount(combinedText) <=
          profile.maxGraphemesPerLine * profile.maxLines;
      const tooShort =
        prev &&
        (prev.endMs - prev.startMs < profile.minCueMs ||
          cue.endMs - cue.startMs < profile.minCueMs);
      if (prev && fits && tooShort) {
        changes.push(`cues ${prev.index}+${cue.index}: merged too-short adjacent cues`);
        prev.text = combinedText;
        prev.endMs = cue.endMs;
        if (prev.ass) delete prev.ass.rawText;
      } else {
        merged.push(cue);
      }
    }
    cues = merged;
  }

  if (options.splitLongCues !== false) {
    const capacity = profile.maxGraphemesPerLine * profile.maxLines;
    const split: Cue[] = [];
    for (const cue of cues) {
      const graphemes = visibleGraphemeCount(cue.text);
      const parts = Math.ceil(graphemes / capacity);
      if (parts <= 1) {
        split.push(cue);
        continue;
      }
      const chunks = splitTextBalanced(cue.text.replace(/\n/g, " "), parts);
      const weights = chunks.map((c) => Math.max(1, visibleGraphemeCount(c)));
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      const span = cue.endMs - cue.startMs;
      const usable = span - profile.minGapMs * (chunks.length - 1);
      let cursor = cue.startMs;
      chunks.forEach((chunk, i) => {
        const isLast = i === chunks.length - 1;
        const duration = isLast
          ? cue.endMs - cursor
          : Math.round((usable * weights[i]) / totalWeight);
        split.push({
          ...clone(cue),
          startMs: cursor,
          endMs: cursor + duration,
          text: chunk,
          ass: cue.ass ? { ...cue.ass, rawText: undefined } : undefined,
        });
        cursor += duration + profile.minGapMs;
      });
      changes.push(
        `cue ${cue.index}: split into ${chunks.length} cues, timing shared by grapheme count`,
      );
    }
    cues = split;
  }

  // Repair overlaps / gaps by trimming the earlier cue's end; if that
  // would make it too short, push the later cue's start instead.
  for (let i = 0; i < cues.length - 1; i++) {
    const cue = cues[i];
    const next = cues[i + 1];
    const gap = next.startMs - cue.endMs;
    if (gap >= profile.minGapMs) continue;
    const trimmedEnd = next.startMs - profile.minGapMs;
    if (trimmedEnd - cue.startMs >= profile.minCueMs) {
      changes.push(
        `cue ${cue.index}: end trimmed ${cue.endMs}→${trimmedEnd} ms to repair ${gap < 0 ? "overlap" : "small gap"}`,
      );
      cue.endMs = trimmedEnd;
    } else {
      const newStart = cue.endMs + profile.minGapMs;
      changes.push(
        `cue ${next.index}: start moved ${next.startMs}→${newStart} ms to repair ${gap < 0 ? "overlap" : "small gap"}`,
      );
      next.startMs = newStart;
      if (next.endMs - next.startMs < profile.minCueMs) {
        next.endMs = next.startMs + profile.minCueMs;
      }
    }
  }

  for (const cue of cues) {
    const reflowed = breakLines(cue.text, profile).join("\n");
    if (reflowed !== cue.text) {
      changes.push(`cue ${cue.index}: reflowed lines grapheme-safely`);
      cue.text = reflowed;
      if (cue.ass) delete cue.ass.rawText;
    }
  }

  cues.forEach((cue, i) => (cue.index = i + 1));
  return { document: { ...doc, cues }, changes };
}
