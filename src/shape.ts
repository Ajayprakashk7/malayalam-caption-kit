import {withVerifiedFontSet} from "./font-integrity.js";
import {spawnSync} from "node:child_process";
import {BUNDLED_FONTS,bundledFontsDirectory} from "./typography.js";
import {fileURLToPath} from "node:url";
import type {SubtitleDocument} from "./types.js";
import type {VerticalProfile} from "./assgen.js";
import {graphemeCount} from "./grapheme.js";
import {assertProfileValue,assertCueCount,assertTextBounds} from "./limits.js";

export interface ShapedLine {
  cue: number; line: number; graphemes: number; widthPx: number;
  heightPx: number; unknownGlyphs: number; fallback: boolean; fits: boolean;
}
export interface ShapeReport {
  engine: "pango"; font: string; fontSource:"bundled"|"system"; fontIntegrity:"verified-bundled"|"unverified-system"; weight:"normal"|"bold"; fontSizePx: number; usableWidthPx: number;
  lines: ShapedLine[]; overflow: number; missingGlyphs: number; fallbackLines: number;
}
export function checkShapedWidth(doc:SubtitleDocument, profile:VerticalProfile, font:string,weight:"normal"|"bold"="bold"):ShapeReport {
  if(weight!=="normal"&&weight!=="bold") throw new Error("Invalid font weight");
  if(doc.format==="ass" || doc.vttBlocks?.length || doc.cues.some(c=>c.style||c.settings||c.ass?.rawText))
    throw new Error("Shape check supports plain SRT or unstyled VTT only");
  if(!font.trim() || font!==font.trim() || font.length>128 || /[\x00-\x1f,]/u.test(font))
    throw new Error("Specify one installed font family, not a font stack");
  assertCueCount(doc.cues.length);
  const {playResX,fontSize,marginL,marginR,outline,shadow}=profile;
  for(const [k,v] of Object.entries({playResX,fontSize,marginL,marginR,outline,shadow}))
    assertProfileValue(v,k,k==="playResX"||k==="fontSize"?1:0,8192);
  const usableWidthPx=playResX-marginL-marginR-2*(outline+shadow);
  if(usableWidthPx<=0) throw new Error("No usable caption width");
  const lines:{cue:number;line:number;text:string}[]=[];
  const unique=new Map<string,number>();
  let bytes=0;
  for(const cue of doc.cues){
    assertTextBounds(cue.text);
    if(/[<>]|&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#[xX][0-9a-fA-F]+);/u.test(cue.text))
      throw new Error("Shape check requires plain caption text without markup/entities");
    for(const [i,text] of cue.text.split("\n").entries()){
      if(!text.trim()) continue;
      if(/[\x00-\x1f\x7f\u2028\u2029]/u.test(text) || Buffer.byteLength(text)>8192)
        throw new Error("Unsupported control character or oversized line in shape check");
      if(lines.length>=4096) throw new Error("Shape check exceeds 4096 lines; split the document");
      lines.push({cue:cue.index,line:i+1,text});
      if(!unique.has(text)){
        bytes+=Buffer.byteLength(text)+1;
        if(bytes>262144) throw new Error("Shape check exceeds 256 KiB of unique text; split the document");
        unique.set(text,unique.size);
      }
    }
  }
  if(!lines.length) throw new Error("No measurable caption lines");
  // Only the locally compiled trusted helper is executed. No shell,
  // caption text stays on stdin, and there is no automatic installation.
  const helper=fileURLToPath(new URL("../native/bin/mck-pango-measure",import.meta.url));
  const bundled=BUNDLED_FONTS.some(f=>f.toLowerCase()===font.toLowerCase());
  const measure=()=>spawnSync(helper,[font,String(fontSize),weight,bundled?bundledFontsDirectory():""],{input:[...unique.keys()].join("\n")+"\n",
    encoding:"utf8",timeout:30_000,maxBuffer:1024*1024,windowsHide:true});
  const result=bundled?withVerifiedFontSet(measure):measure();
  if(result.error || result.status!==0) throw new Error("Pango measurement failed; run npm run build:shape and check the local font");
  const rows=result.stdout.trimEnd().split("\n");
  if(rows.length!==unique.size) throw new Error("Incomplete Pango measurement; no fit verdict");
  const metrics=rows.map(row=>{
    if(!/^\d+\t\d+\t\d+\t[01]$/u.test(row)) throw new Error("Invalid Pango output");
    const nums=row.split("\t").map(Number);
    if(nums.some(n=>!Number.isSafeInteger(n)||n>10_000_000)) throw new Error("Invalid Pango metric");
    return nums;
  });
  const measured=lines.map(({cue,line,text})=>{
    const [widthPx,heightPx,unknownGlyphs,fallback]=metrics[unique.get(text)!];
    return {cue,line,graphemes:graphemeCount(text),widthPx,heightPx,unknownGlyphs,fallback:!!fallback,
      fits:widthPx<=usableWidthPx && !unknownGlyphs && !fallback};
  });
  return {engine:"pango",font,fontSource:bundled?"bundled":"system",fontIntegrity:bundled?"verified-bundled":"unverified-system",weight,fontSizePx:fontSize,usableWidthPx,lines:measured,
    overflow:measured.filter(l=>l.widthPx>usableWidthPx).length,
    missingGlyphs:measured.filter(l=>l.unknownGlyphs>0).length,
    fallbackLines:measured.filter(l=>l.fallback).length};
}
