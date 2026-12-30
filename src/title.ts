import {withVerifiedFontSet} from "./font-integrity.js";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,statSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {bundledFontsDirectory} from "./typography.js";
import {graphemeCount,startsWithOrphanSign} from "./grapheme.js";
export const TITLE_STYLES={
  ember:{font:"Dyuthi",effect:"weathered bronze, extruded depth",genre:"mythic, action"},
  noir:{font:"Anek Malayalam",effect:"steel-blue gradient, textured shadow",genre:"thriller, suspense"},
  heritage:{font:"Rachana",effect:"warm ivory and brass gradient",genre:"history, period storytelling"},
  electric:{font:"Anek Malayalam",effect:"vivid sunset-to-magenta gradient, dimensional shadow",genre:"action, youth"},
  graphic:{font:"Baloo Chettan 2",effect:"bold coral-red graphic title",genre:"feel-good, comedy"},
  ink:{font:"Chilanka",effect:"soft paper-white gradient, fine outline",genre:"personal, romance, drama"},
  monsoon:{font:"Gayathri",effect:"sea-glass teal, restrained depth",genre:"nature, travel, documentary"},
  press:{font:"Meera",effect:"flat newsprint ivory with soft shadow",genre:"editorial, news, nonfiction"},
  archive:{font:"AnjaliOldLipi",effect:"weathered sepia, fine outline",genre:"archival, biography, period"},
  brush:{font:"Karumbi",effect:"handwritten vermilion with fine grain",genre:"letters, personal, playful"},
  kinetic:{font:"Nupuram",effect:"condensed slanted heavy type with dual registration edges",genre:"sports, motion, pursuit",variation:"wght=850,wdth=85,slnt=-10,SOFT=0"},
  etched:{font:"Nupuram Calligraphy",effect:"engraved crosshatch and carved contour",genre:"craft, myth, artefact",variation:"wght=700"},
  risograph:{font:"Malini",effect:"bounded paper strip, navy ink, coral register and dot screen",genre:"comedy, graphic print, music",variation:"wght=800,wdth=110,opsz=48"},
  lumen:{font:"Noto Serif Malayalam",effect:"restrained monochrome serif with short editorial registration rules",genre:"quiet, intimate, monochrome"},
  "rit-ala":{font:"RIT Ala",effect:"lyric plum ink with fine soft emboss",genre:"personal, lyrical, romance"},
  "rit-keram":{font:"RIT Keram",effect:"engraved forest-story contour treatment",genre:"folk, adventure, craft"},
  "rit-lasya":{font:"RIT Lasya",effect:"two-colour offset graphic registration",genre:"dance, expressive, youth"},
  "rit-indira":{font:"RIT Indira",effect:"printed paper strip with graphic halftone",genre:"editorial, satire, nostalgia"},
  "rit-thaara":{font:"RIT Thaara",effect:"quiet silver calligraphy with registration rules",genre:"period, literary, contemplative"},
  "rit-lekha":{font:"RIT Lekha",effect:"flat newspaper editorial ivory, subtle shadow",genre:"documentary, nonfiction, literary"},
  "rit-ezhuthu":{font:"RIT Ezhuthu",effect:"handwritten deep-indigo ink, soft edge",genre:"personal diary, memoir, romance"},
  "rit-kutty":{font:"RIT Kutty",effect:"weathered vermilion thick ink, tactile grain",genre:"letters, drama, memoir"},
  "rit-sundar":{font:"RIT Sundar",effect:"jade gradient, carved dimensional edge",genre:"nature, adventure, epic"},
  "rit-uroob":{font:"RIT Uroob",effect:"cool industrial extruded block lettering",genre:"industrial, suspense, crime"},
  "rit-keraleeyam":{font:"RIT Keraleeyam",effect:"warm vintage letterpress with ink grain",genre:"period, journalism, heritage"},
} as const;
export type TitleStyle=keyof typeof TITLE_STYLES;
export class TitleFitError extends Error{
  readonly details;
  constructor(reason:"GLYPH"|"EMPTY_INK"|"FIT"|"ART_BOUNDS",style:TitleStyle,width:number,height:number,metrics:number[]){
    const [measuredSizePx,inkWidthPx,inkHeightPx,usableWidthPx,usableHeightPx,unknownGlyphs,fallback]=metrics;
    const code=reason==="GLYPH"?"TITLE_GLYPH_COVERAGE":reason==="EMPTY_INK"?"TITLE_EMPTY_INK":reason==="ART_BOUNDS"?"TITLE_ART_BOUNDS":"TITLE_INK_OVERFLOW";
    super(reason==="GLYPH"?"Title contains missing or substituted glyphs; choose a qualified style and measure again":
      reason==="EMPTY_INK"?"Title has no measurable ink; check the supplied Unicode text":
      reason==="ART_BOUNDS"?"Title art exceeds safe bounds; choose a different style or review line breaks":
      `Title does not fit at ${measuredSizePx}px: ink ${inkWidthPx}×${inkHeightPx}px, allowed ${usableWidthPx}×${usableHeightPx}px. Choose another preset or approve revised line breaks.`);
    this.name="TitleFitError";
    this.details={schemaVersion:1 as const,code,scope:"native-title-ink-and-art" as const,style,font:TITLE_STYLES[style].font,
      frameWidthPx:width,frameHeightPx:height,measuredSizePx,inkWidthPx,inkHeightPx,usableWidthPx,usableHeightPx,unknownGlyphs,fallback:Boolean(fallback),
      widthOverflow:inkWidthPx>usableWidthPx,heightOverflow:inkHeightPx>usableHeightPx,
      safeNextSteps:["Try another declared title style and render the identical text.","If needed, request approval to add up to two line breaks or shorten wording; never silently modify text.","Do not bypass glyph checks or reduce below the preset's supported floor."],sourceChanged:false,artifactCreated:false};
  }
}
function nativeTitleFailure(stderr:string,style:TitleStyle,width:number,height:number):TitleFitError|undefined{
  const receipts=stderr.split(/\r?\n/u).filter(line=>line.startsWith("MCK_TITLE_DIAGNOSTIC"));
  if(receipts.length!==1)return;
  const match=/^MCK_TITLE_DIAGNOSTIC\t(GLYPH|EMPTY_INK|FIT|ART_BOUNDS)((?:\t\d+){7})\n?$/u.exec(receipts[0]);
  if(!match)return;
  const metrics=match[2].slice(1).split("\t").map(Number);
  if(metrics.some(n=>!Number.isSafeInteger(n)||n<0||n>10_000_000)||metrics[0]<=0||metrics[3]!==Math.floor(width*.78)||metrics[4]!==Math.floor(height*.40)||metrics[6]>1)return;
  return new TitleFitError(match[1] as "GLYPH"|"EMPTY_INK"|"FIT"|"ART_BOUNDS",style,width,height,metrics);
}
export function renderTitle(text:string,style:string,width=720,height=1280):{png:Buffer;fontSize:number;style:TitleStyle}{
  if(!Object.hasOwn(TITLE_STYLES,style))throw new Error("Unknown title style: "+style);
  if(!((width===720&&height===1280)||(width===1080&&height===1920)))throw new Error("Invalid title profile");
  text=text.replace(/\r\n/g,"\n").trim();
  const lines=text.split("\n");
  if(!text||Buffer.byteLength(text)>2048||graphemeCount(text)>80||lines.length>3||
    lines.some(l=>!l.trim()||startsWithOrphanSign(l))||
    /[\x00-\x09\x0b-\x1f\x7f\u2028\u2029\u202a-\u202e\u2066-\u2069\uFFFD]|\p{Surrogate}/u.test(text))
    throw new Error("Use one to three short, valid Unicode title lines (maximum 80 graphemes)");
  return withVerifiedFontSet(()=>{
  const temp=mkdtempSync(join(tmpdir(),"mck-title-"));
  const output=join(temp,"title.png");
  try{
    const helper=fileURLToPath(new URL("../native/bin/mck-pango-title",import.meta.url));
    const r=spawnSync(helper,[style,String(width),String(height),bundledFontsDirectory(),output],
      {input:text,encoding:"utf8",timeout:30_000,maxBuffer:65536,windowsHide:true});
    if(r.error||r.status!==0){
      const diagnostic=!r.error&&r.status===2?nativeTitleFailure(r.stderr,style as TitleStyle,width,height):undefined;
      throw diagnostic??new Error("Title renderer unavailable or failed without a verified diagnostic. Build the optional Pango tools and check the local environment.");
    }
    if(!/^\d+\n?$/u.test(r.stdout))throw new Error("Invalid title renderer receipt");
    if(statSync(output).size>8*1024*1024)throw new Error("Title PNG exceeds size limit");
    const png=readFileSync(output);
    if(png.length<33||!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||
       png.readUInt32BE(16)!==width||png.readUInt32BE(20)!==height||png[25]!==6)
      throw new Error("Title renderer did not produce the required RGBA PNG");
    return {png,fontSize:Number(r.stdout.trim()),style:style as TitleStyle};
  }finally{rmSync(temp,{recursive:true,force:true});}
  });
}
