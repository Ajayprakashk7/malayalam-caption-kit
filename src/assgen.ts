import type { Cue, Profile, SubtitleDocument } from "./types.js";
import { REEL_PROFILE } from "./types.js";
import { defaultAssStyle, plainToAssText, writeAss } from "./formats.js";
import { visibleGraphemeCount } from "./grapheme.js";
import { breakLines } from "./reflow.js";
import { assTiming } from "./time.js";
import {typographyStyle,typographyProfile,type FontWeight,type TypographyName} from "./typography.js";
import { assertCueCount, assertTextBounds, assertProfileValue } from "./limits.js";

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
  fontSize: 48,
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
  fontSize: 32,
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
  typography?: TypographyName;
  weight?: FontWeight;
  /** If true the caller already resolved preset size and margins. */
  resolvedProfile?: boolean;
  /** Word-by-word karaoke (\k) timing estimated from cue timing. */
  karaoke?: boolean;
  reflowProfile?: Profile;
  title?: string;
  allowLossy?: boolean;
}

/**
 * Word-by-word karaoke text: each word gets a \k tag (centiseconds)
 * proportional to its grapheme count, minimum 12 cs per word, scaled
 * so the tags sum to the cue duration.
 */
export function karaokeText(cue: Cue): string {
  assertTextBounds(cue.text);
  const [start,end]=assTiming(cue.startMs,cue.endMs);
  const words=cue.text.split(/[ \n]/u).filter(Boolean);
  const cs=(end-start)/10;
  if(!words.length || cs<words.length) throw new Error("Cue too short for positive karaoke tags");
  if(/[\t\r]| {2,}|^ | $/u.test(cue.text)) throw new Error("Unsupported whitespace for karaoke");
  const weights=words.map(w=>Math.max(1,visibleGraphemeCount(w)));
  const total=weights.reduce((a,b)=>a+b,0);
  const remaining=cs-words.length;
  let allocated=0; let cumulative=0; let wi=0;
  const tag=(word:string):string=>{
    cumulative+=weights[wi++];
    const next=Math.floor(remaining*cumulative/total);
    const n=1+next-allocated;
    allocated=next;
    return `{\\k${n}}${plainToAssText(word)}`;
  };
  return cue.text.split("\n").map(line=>line.split(" ").filter(Boolean).map(tag).join(" ")).join("\\N");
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
  assertCueCount(doc.cues.length);
  if(!doc.cues.length) throw new Error("No subtitle cues found");
  if (options.font && (/[\r\n,{}\\<>\x00-\x1f]/u.test(options.font) || options.font.length>128)) throw new Error("Invalid ASS font family");
  if (options.title && /[\r\n\u0000]/u.test(options.title)) throw new Error("Invalid ASS title");
  const metadata=doc.format==="ass" || !!doc.vttBlocks?.length || (doc.vttHeader!==undefined && doc.vttHeader!=="WEBVTT") ||
    doc.cues.some(c=>c.settings||c.style||c.identifier||c.name||c.ass?.rawText);
  if(metadata && !options.allowLossy) throw new Error("Vertical styling would replace source metadata; use --allow-lossy after review");
  const typography=typographyStyle(options.typography??"classic");
  const weight=options.weight??typography.weight;
  if(weight!=="normal"&&weight!=="bold") throw new Error("Invalid font weight");
  const base=options.profile??VERTICAL_1080;
  const profile=options.resolvedProfile?base:typographyProfile(options.typography??"classic",base);
  for(const [key,v] of Object.entries(profile)) {
    if(key==="name") continue;
    assertProfileValue(v as number,key,["playResX","playResY","fontSize"].includes(key)?1:0,8192);
  }
  if(profile.marginL+profile.marginR>=profile.playResX || profile.marginV>=profile.playResY) throw new Error("Invalid vertical margins");
  // Reject trivially unusable choices, not a claim that shaped text fits.
  const padding=2*(profile.outline+profile.shadow);
  if(profile.fontSize+padding>=profile.playResX-profile.marginL-profile.marginR ||
     profile.fontSize+padding>=profile.playResY-profile.marginV) throw new Error("Font size and margins leave insufficient caption space");
  const reflow = options.reflowProfile ?? REEL_PROFILE;
  const style = defaultAssStyle({
    Fontname: options.font ?? typography.font,
    Bold: weight==="bold"?"-1":"0",
    Fontsize: String(profile.fontSize),
    Outline: String(profile.outline),
    Shadow: String(profile.shadow),
    MarginL: String(profile.marginL),
    MarginR: String(profile.marginR),
    MarginV: String(profile.marginV),
    Alignment: "2",
    // Karaoke sweep colour (secondary) vs sung colour (primary).
    PrimaryColour: typography.primary,
    SecondaryColour: typography.secondary,
  });

  const cues: Cue[] = doc.cues.map((cue) => {
    const [startMs,endMs]=assTiming(cue.startMs,cue.endMs,options.allowLossy);
    const reflowed = { ...cue, startMs,endMs,text: breakLines(cue.text, reflow).join("\n") };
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
      // Allow the renderer to wrap long shaped lines at its measured width.
      // Explicit hard line breaks remain; grapheme limits do not predict pixels.
      WrapStyle: "0",
      ScaledBorderAndShadow: "yes",
    },
    styles: [style],
  });
}
