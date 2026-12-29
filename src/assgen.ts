import type { Cue, Profile, SubtitleDocument } from "./types.js";
import { REEL_PROFILE } from "./types.js";
import { defaultAssStyle, plainToAssText, writeAss } from "./formats.js";
import { visibleGraphemeCount } from "./grapheme.js";
import { breakLines } from "./reflow.js";

export interface VerticalProfile {
  name: string;
  playResX: number;
  playResY: number;
  fontSize: number;
  outline: number;
  shadow: number;
  marginL: number;
  marginR: number;
  /** Bottom safe-area margin: keeps captions clear of Reels/Shorts UI. */
  marginV: number;
}

export const VERTICAL_1080: VerticalProfile = {
  name: "1080x1920",
  playResX: 1080,
  playResY: 1920,
  fontSize: 64,
  outline: 5,
  shadow: 2,
  marginL: 72,
  marginR: 72,
  marginV: 340, // above caption/description + action rail zone
};

export const VERTICAL_720: VerticalProfile = {
  name: "720x1280",
  playResX: 720,
  playResY: 1280,
  fontSize: 44,
  outline: 4,
  shadow: 2,
  marginL: 48,
  marginR: 48,
  marginV: 228,
};

export interface AssOptions {
  profile?: VerticalProfile;
  /** Font stack head. Malayalam needs a font with conjunct shaping. */
  font?: string;
  /** Word-by-word karaoke (\k) timing estimated from cue timing. */
  karaoke?: boolean;
  reflowProfile?: Profile;
  title?: string;
}

/**
 * Word-by-word karaoke text: each word gets a \k tag (centiseconds)
 * proportional to its grapheme count, minimum 12 cs per word, scaled
 * so the tags sum to the cue duration.
 */
export function karaokeText(cue: Cue): string {
  const words = cue.text.replace(/\n/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const totalCs = Math.max(words.length * 12, Math.round((cue.endMs - cue.startMs) / 10));
  const weights = words.map((w) => Math.max(1, visibleGraphemeCount(w)));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let assigned = 0;
  return words
    .map((word, i) => {
      const isLast = i === words.length - 1;
      const cs = isLast
        ? totalCs - assigned
        : Math.max(12, Math.round((totalCs * weights[i]) / totalWeight));
      assigned += cs;
      return `{\\k${cs}}${plainToAssText(word)}`;
    })
    .join(" ");
}

/**
 * Generate a burned-in vertical-caption ASS file.
 *
 * Font guidance: use a Malayalam font with full conjunct shaping —
 * "Noto Sans Malayalam" (default) or "Anek Malayalam" — installed on
 * the rendering machine. Fonts without Malayalam shaping will show
 * broken conjuncts no matter how correct the subtitle text is.
 * Fallback stack for players that resolve families:
 * "Noto Sans Malayalam, Anek Malayalam, Manjari, sans-serif".
 */
export function generateAss(doc: SubtitleDocument, options: AssOptions = {}): string {
  const profile = options.profile ?? VERTICAL_1080;
  const reflow = options.reflowProfile ?? REEL_PROFILE;
  const style = defaultAssStyle({
    Fontname: options.font ?? "Noto Sans Malayalam",
    Fontsize: String(profile.fontSize),
    Outline: String(profile.outline),
    Shadow: String(profile.shadow),
    MarginL: String(profile.marginL),
    MarginR: String(profile.marginR),
    MarginV: String(profile.marginV),
    Alignment: "2",
    // Karaoke sweep colour (secondary) vs sung colour (primary).
    PrimaryColour: "&H00FFFFFF",
    SecondaryColour: "&H00606060",
  });

  const cues: Cue[] = doc.cues.map((cue) => {
    const reflowed = { ...cue, text: breakLines(cue.text, reflow).join("\n") };
    return {
      ...reflowed,
      style: "Default",
      ass: {
        layer: "0",
        marginL: "0",
        marginR: "0",
        marginV: "0",
        effect: "",
        rawText: options.karaoke
          ? karaokeText(reflowed)
          : plainToAssText(reflowed.text),
      },
    };
  });

  return writeAss({
    format: "ass",
    cues,
    scriptInfo: {
      Title: options.title ?? "Malayalam vertical captions",
      ScriptType: "v4.00+",
      PlayResX: String(profile.playResX),
      PlayResY: String(profile.playResY),
      WrapStyle: "2",
      ScaledBorderAndShadow: "yes",
    },
    styles: [style],
  });
}
