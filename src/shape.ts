import {withVerifiedFontSet} from "./font-integrity.js";
import {spawnSync} from "node:child_process";
import {BUNDLED_FONTS,bundledFontsDirectory,typographyNames,typographyStyle} from "./typography.js";
import {fileURLToPath} from "node:url";
import type {SubtitleDocument} from "./types.js";
import type {VerticalProfile} from "./assgen.js";
import {graphemeCount,graphemes} from "./grapheme.js";
import {loadCatalog} from "./catalog.js";
import {assertProfileValue,assertCueCount,assertTextBounds} from "./limits.js";

export interface ShapedLine {
  cue: number; line: number; graphemes: number; widthPx: number;
  heightPx: number; unknownGlyphs: number; fallback: boolean; fits: boolean;
}
export interface ShapeReport {
  engine: "pango"; font: string; fontSource:"bundled"|"system"; fontIntegrity:"verified-bundled"|"unverified-system"; weight:"normal"|"bold"; fontSizePx: number; usableWidthPx: number;
  lines: ShapedLine[]; overflow: number; missingGlyphs: number; fallbackLines: number;
}
export interface GlyphClusterIssue {
  startByte:number; endByte:number; graphemeStart:number; graphemeEnd:number;
  unknownGlyphs:number; substituted:boolean; actualFamily:string|null;
  /** Explicit local disclosure only. */
  sourceText?:string; codepoints?:string[];
}
export interface GlyphClinicLine extends ShapedLine { issues:GlyphClusterIssue[] }
export interface GlyphClinicAlternative {
  font:string; weight:"normal"|"bold"; maxWidthPx:number;
  engine:"pango"; scope:"full-input-same-profile-and-size";
  measuredLines:number; passingLines:number; missingGlyphs:0; fallbackLines:0; overflow:0;
  fontSizePx:number; usableWidthPx:number; frame:{width:number;height:number};
  fontIntegrity:"verified-bundled";
  provenance:{status:"catalog-declared-verified-local-assets";license:string;licenseOptions:string|null;
    upstream:string;licenseSource:string|null;licenseSha256:string;assets:{path:string;sha256:string}[]};
}
export interface GlyphClinicReport extends ShapeReport {
  offsetScope:"parsed-line-utf8"; lines:GlyphClinicLine[];
  alternatives:GlyphClinicAlternative[];
}
interface ClusterInfo {startByte:number;endByte:number;unknownGlyphs:number;substituted:boolean;actualFamily:string|null}
function checkShapedWidthInternal(doc:SubtitleDocument,profile:VerticalProfile,font:string,weight:"normal"|"bold",clinic:true,includeText:boolean):ShapeReport & {lines:GlyphClinicLine[]};
function checkShapedWidthInternal(doc:SubtitleDocument,profile:VerticalProfile,font:string,weight:"normal"|"bold",clinic:false,includeText:boolean):ShapeReport;
function checkShapedWidthInternal(doc:SubtitleDocument, profile:VerticalProfile, font:string,weight:"normal"|"bold",clinic:boolean,includeText:boolean):ShapeReport {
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
  let bytes=0,occurrenceBytes=0;
  for(const [cuePosition,cue] of doc.cues.entries()){
    if(clinic&&(!cue||cue.index!==cuePosition+1||typeof cue.text!=="string"))throw new Error("Invalid parsed cue position or text");
    assertTextBounds(cue.text);
    if(/[<>]|&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#[xX][0-9a-fA-F]+);/u.test(cue.text))
      throw new Error("Shape check requires plain caption text without markup/entities");
    for(const [i,text] of cue.text.split("\n").entries()){
      if(!text.trim()) continue;
      if(/[\x00-\x1f\x7f\u2028\u2029]/u.test(text) || Buffer.byteLength(text)>8192)
        throw new Error("Unsupported control character or oversized line in shape check");
      if(lines.length>=(clinic?256:4096)) throw new Error("Shape check line limit exceeded; split the document");
      // A duplicated line still produces a separate report occurrence. Bound
      // total source occurrences as well as the native unique-line input.
      if(clinic){
        if(/[\x80-\x9f\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\uFEFF]/u.test(text))throw new Error("Glyph Clinic requires plain caption text without unsupported controls");
        occurrenceBytes+=Buffer.byteLength(text)+1;
        if(occurrenceBytes>65536)throw new Error("Glyph Clinic occurrence text limit exceeded; split the document");
      }
      lines.push({cue:cue.index,line:i+1,text});
      if(!unique.has(text)){
        bytes+=Buffer.byteLength(text)+1;
        if(bytes>(clinic?16384:262144)) throw new Error("Shape check unique text limit exceeded; split the document");
        unique.set(text,unique.size);
      }
    }
  }
  if(!lines.length) throw new Error("No measurable caption lines");
  // Only the locally compiled trusted helper is executed. No shell,
  // caption text stays on stdin, and there is no automatic installation.
  const helper=fileURLToPath(new URL("../native/bin/mck-pango-measure",import.meta.url));
  const bundled=BUNDLED_FONTS.some(f=>f.toLowerCase()===font.toLowerCase());
  const measure=()=>spawnSync(helper,[font,String(fontSize),weight,bundled?bundledFontsDirectory():"",...(clinic?["--clusters"]:[])],{input:[...unique.keys()].join("\n")+"\n",
    encoding:"utf8",timeout:30_000,maxBuffer:1024*1024,windowsHide:true});
  const result=bundled?withVerifiedFontSet(measure):measure();
  if(result.error || result.status!==0) throw new Error("Pango measurement failed; run npm run build:shape and check the local font");
  const rows=result.stdout.trimEnd().split("\n");
  if(rows.length!==unique.size) throw new Error("Incomplete Pango measurement; no fit verdict");
  const metrics=rows.map(row=>{
    const fields=row.split("\t");
    const rawClusters=clinic?fields.slice(3,-1):[];
    const nums=[...fields.slice(0,3),fields.at(-1)!];
    if((!clinic&&fields.length!==4)||fields.length<4||!nums.slice(0,3).every(n=>/^\d+$/u.test(n))||!/^[01]$/u.test(nums[3])) throw new Error("Invalid Pango output");
    const [widthPx,heightPx,unknownGlyphs,fallback]=nums.map(Number);
    if([widthPx,heightPx,unknownGlyphs].some(n=>!Number.isSafeInteger(n)||n>10_000_000)) throw new Error("Invalid Pango metric");
    const clusters:ClusterInfo[]=rawClusters.map(raw=>{
      const m=/^(\d+):(\d+):(\d+):([01]):((?:[0-9a-f]{2}){0,512})$/u.exec(raw);
      if(!m)throw new Error("Invalid Pango cluster output");
      const [startByte,endByte,unknown]=m.slice(1,4).map(Number);
      if(![startByte,endByte,unknown].every(Number.isSafeInteger)||startByte>=endByte||(!unknown&&m[4]==="0"))throw new Error("Invalid Pango cluster span");
      const actualFamily=m[5]?new TextDecoder("utf-8",{fatal:true}).decode(Buffer.from(m[5],"hex")):null;
      if(actualFamily&&/[\x00-\x1f\x7f]/u.test(actualFamily))throw new Error("Invalid Pango cluster family");
      return {startByte,endByte,unknownGlyphs:unknown,substituted:m[4]==="1",actualFamily};
    }).sort((a,b)=>a.startByte-b.startByte||a.endByte-b.endByte);
    if(clinic&&(clusters.reduce((sum,c)=>sum+c.unknownGlyphs,0)!==unknownGlyphs||clusters.some(c=>c.substituted)!==!!fallback))throw new Error("Incomplete Pango cluster evidence");
    return {widthPx,heightPx,unknownGlyphs,fallback:!!fallback,clusters};
  });
  if(clinic){
    let occurrenceIssues=0;
    for(const {text} of lines){
      const m=metrics[unique.get(text)!];
      if(m.widthPx===0)throw new Error("Glyph Clinic cannot qualify a zero-width caption line");
      occurrenceIssues+=m.clusters.length;
      if(occurrenceIssues>4096)throw new Error("Glyph Clinic diagnostic issue limit exceeded; split the document");
    }
  }
  const measured=lines.map(({cue,line,text})=>{
    const {widthPx,heightPx,unknownGlyphs,fallback,clusters}=metrics[unique.get(text)!];
    const issues:GlyphClusterIssue[]=[];
    if(clinic){
      const boundaries=new Set<number>([0]);let n=0;
      for(const cp of text){n+=Buffer.byteLength(cp);boundaries.add(n);}
      let next=0;
      const graphemeSpans=graphemes(text).map(s=>{const start=next;next+=Buffer.byteLength(s);return {start,end:next};});
      let last=0;
      for(const c of clusters){
        if(!boundaries.has(c.startByte)||!boundaries.has(c.endByte)||c.startByte<last)throw new Error("Invalid Pango source boundaries");
        last=c.endByte;
        const graphemeStart=graphemeSpans.findIndex(s=>s.end>c.startByte);
        const lastGrapheme=graphemeSpans.findIndex(s=>s.end>=c.endByte);
        if(graphemeStart<0||lastGrapheme<graphemeStart)throw new Error("Unmapped Pango cluster");
        const issue:GlyphClusterIssue={...c,graphemeStart,graphemeEnd:lastGrapheme+1};
        if(includeText){
          const sourceText=Buffer.from(text).subarray(c.startByte,c.endByte).toString("utf8");
          issue.sourceText=sourceText;
          issue.codepoints=[...sourceText].map(cp=>"U+"+cp.codePointAt(0)!.toString(16).toUpperCase().padStart(4,"0"));
        }
        issues.push(issue);
      }
    }
    return {cue,line,graphemes:graphemeCount(text),widthPx,heightPx,unknownGlyphs,fallback,
      fits:widthPx<=usableWidthPx && !unknownGlyphs && !fallback,...(clinic?{issues}:{})} as GlyphClinicLine;
  });
  return {engine:"pango",font,fontSource:bundled?"bundled":"system",fontIntegrity:bundled?"verified-bundled":"unverified-system",weight,fontSizePx:fontSize,usableWidthPx,lines:measured,
    overflow:measured.filter(l=>l.widthPx>usableWidthPx).length,
    missingGlyphs:measured.filter(l=>l.unknownGlyphs>0).length,
    fallbackLines:measured.filter(l=>l.fallback).length};
}


/** Original horizontal shape report; no source text or cluster evidence. */
export function checkShapedWidth(doc:SubtitleDocument,profile:VerticalProfile,font:string,weight:"normal"|"bold"="bold"):ShapeReport {
  return checkShapedWidthInternal(doc,profile,font,weight,false,false);
}

/** Local, bounded diagnostic based on actual Pango glyph clusters, not cmap guesses.
 * Offsets refer to normalized parsed cue lines, not bytes in the subtitle file.
 * Recommendations prove this exact text fits horizontally using caption-preset families.
 * Neither native coverage nor fit establishes linguistic or final-video approval. */
export function inspectGlyphs(doc:SubtitleDocument,profile:VerticalProfile,font:string,weight:"normal"|"bold"="bold",options:{includeText?:boolean}={}):GlyphClinicReport {
  if(!BUNDLED_FONTS.some(f=>f===font))throw new Error("Glyph Clinic requires an exact bundled font family");
  if(!doc||(doc.format!=="srt"&&doc.format!=="vtt")||!Array.isArray(doc.cues))throw new Error("Glyph Clinic requires plain SRT or unstyled VTT");
  return withVerifiedFontSet(assets=>{
    const report=checkShapedWidthInternal(doc,profile,font,weight,true,options.includeText===true);
    assertProfileValue(profile.playResY,"playResY",1,8192);
    const alternatives:GlyphClinicReport["alternatives"]=[];
    if(report.missingGlyphs||report.fallbackLines||report.overflow){
      const seen=new Set<string>([font]);
      const catalog=loadCatalog();
      for(const name of typographyNames()){
        const candidate=typographyStyle(name).font;
        if(seen.has(candidate))continue;seen.add(candidate);
        const record=catalog.fonts.find(f=>f.family===candidate);
        if(!record?.weights.includes(weight))continue;
        const measured=checkShapedWidth(doc,profile,candidate,weight);
        if(!measured.missingGlyphs&&!measured.fallbackLines&&!measured.overflow&&
          measured.lines.length===report.lines.length&&measured.lines.every(l=>l.fits&&l.widthPx>0)){
          if(measured.fontIntegrity!=="verified-bundled"||!record.license_sha256||
             assets.get(record.license_file)?.sha256!==record.license_sha256||
             record.files.some(f=>assets.get(f.path)?.sha256!==f.sha256))
            throw Error("Alternative font or license integrity failed");
          alternatives.push({font:candidate,weight,maxWidthPx:Math.max(...measured.lines.map(l=>l.widthPx)),
            engine:"pango",scope:"full-input-same-profile-and-size",measuredLines:measured.lines.length,
            passingLines:measured.lines.filter(l=>l.fits).length,missingGlyphs:0,fallbackLines:0,overflow:0,
            fontSizePx:measured.fontSizePx,usableWidthPx:measured.usableWidthPx,
            frame:{width:profile.playResX,height:profile.playResY},fontIntegrity:measured.fontIntegrity,
            provenance:{status:"catalog-declared-verified-local-assets",license:record.license,
              licenseOptions:record.license_options??null,upstream:record.source,licenseSource:record.license_source??null,
              licenseSha256:record.license_sha256,assets:record.files.map(f=>({path:f.path,sha256:f.sha256}))}});
          if(alternatives.length===3)break;
        }
      }
    }
    return {...report,offsetScope:"parsed-line-utf8",alternatives};
  });
}
