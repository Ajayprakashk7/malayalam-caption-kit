import type { Profile, SubtitleDocument } from "./types.js";
import { REEL_PROFILE } from "./types.js";
import { breakLines } from "./reflow.js";
import { assertCueCount } from "./limits.js";
import { assertTiming } from "./time.js";
export interface FixOptions {
  profile?: Profile;
  /** Removed implicit retiming: true is rejected. */
  splitLongCues?: boolean;
  /** Removed implicit retiming: true is rejected. */
  mergeShortCues?: boolean;
}
export interface FixResult { document: SubtitleDocument; changes: string[]; }
/** Conservative fix: never change cue count, source wording, or any timestamp. */
export function fixDocument(doc:SubtitleDocument,options:FixOptions={}):FixResult{
  if(options.splitLongCues===true || options.mergeShortCues===true) throw new Error("Automatic retiming/merging is not supported; edit timing manually");
  assertCueCount(doc.cues.length);
  const profile=options.profile??REEL_PROFILE;
  const changes:string[]=[];
  const cues=doc.cues.map(c=>{
    assertTiming(c.startMs,c.endMs);
    if(!c.text.trim()) throw new Error(`Cue ${c.index}: empty cue requires manual correction`);
    let text:string;
    try {text=breakLines(c.text,profile).join("\n");}
    catch(e){throw new Error(`Cue ${c.index}: ${(e as Error).message}`);}
    if(text!==c.text){
      if(c.ass?.rawText || /[<>\\{}]/u.test(c.text)) throw new Error(`Cue ${c.index}: styled text needs manual reflow`);
      if(text.replace(/\n/g," ")!==c.text.replace(/\n/g," ")) throw new Error(`Cue ${c.index}: reflow would change wording`);
      changes.push(`cue ${c.index}: reflowed existing spaces without changing timing`);
    }
    return {...c,text,ass:c.ass?{...c.ass}:undefined};
  });
  return {document:{...doc,cues},changes};
}
