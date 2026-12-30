import {loadCatalog,searchCatalog} from "./catalog.js";
import {renderTitle,TitleFitError} from "./title.js";
import {parseSubtitles} from "./formats.js";
import {checkDocument} from "./qc.js";
import {breakLines} from "./reflow.js";
import {generateAss,VERTICAL_720,VERTICAL_1080,type VerticalProfile} from "./assgen.js";
import {typographyStyle,typographyProfile,type TypographyName} from "./typography.js";
import {checkShapedWidth,type ShapeReport} from "./shape.js";
import {CaptionFitError} from "./fit-error.js";
import {REEL_PROFILE} from "./types.js";
import {withVerifiedFontSet} from "./font-integrity.js";
import {createHash} from "node:crypto";
export function frameProfile(value:string):VerticalProfile{
  if(value==="720x1280")return VERTICAL_720;
  if(value==="1080x1920")return VERTICAL_1080;
  throw Error("Unsupported profile");
}
export function fitCaption(text:string,format:string,styleName:string,profile:VerticalProfile){
  if(format!=="srt"&&format!=="vtt")throw Error("Plain SRT or VTT required");
  const doc=parseSubtitles(text,"input."+format),qc=checkDocument(doc,REEL_PROFILE);
  if(qc.summary.error)throw Error("Resolve subtitle QC errors before export");
  const style=typographyStyle(styleName),vertical=typographyProfile(styleName,profile);
  const measured={...doc,cues:doc.cues.map(c=>({...c,text:breakLines(c.text,REEL_PROFILE).join("\n")}))};
  if(measured.cues.some(c=>c.text.split("\n").length>REEL_PROFILE.maxLines))throw Error("A cue exceeds the line limit");
  return withVerifiedFontSet(()=>{
  let last:ShapeReport|undefined;
  for(const size of [...new Set([1,.95,.9,.85,.8,.75].map(r=>Math.ceil(vertical.fontSize*r)))]){
    const p={...vertical,fontSize:size};
    const report=checkShapedWidth(measured,p,style.font,style.weight);
    last=report;
    if(report.missingGlyphs||report.fallbackLines)throw new CaptionFitError(report,"ass-reflowed-lines",vertical.fontSize);
    if(!report.overflow)return {ass:generateAss(doc,{profile:p,resolvedProfile:true,typography:styleName as TypographyName}),report,fontSize:size,requestedSize:vertical.fontSize};
  }
  if(last)throw new CaptionFitError(last,"ass-reflowed-lines",vertical.fontSize);
  throw Error("Caption measurement unavailable");
  });
}
export function recommendTypography(text:string,kind:"title"|"caption",mood:string,profile:VerticalProfile,format="srt"){
  if(kind!=="title"&&kind!=="caption")throw Error("Select title or caption");
  if(mood.length>200)throw Error("Mood query too long");
  const catalog=loadCatalog();
  const rows=kind==="title"?catalog.title_styles:catalog.caption_styles;
  const matches=new Set(searchCatalog(mood,kind,catalog).map(x=>"id" in x.record?x.record.id:""));
  return withVerifiedFontSet(()=>{
  const results=rows.map(r=>{
    const moodMatch=mood.trim().length>0&&matches.has(r.id);
    try{
      const fontSize=kind==="title"?renderTitle(text,r.id,profile.playResX,profile.playResY).fontSize:fitCaption(text,format,r.id,profile).fontSize;
      return {style:r.id,font:r.font,weight:r.weight,viable:true,moodMatch,fontSize,reason:moodMatch?"Verified fit; catalog matches requested mood":"Verified fit; no exact catalog mood match"};
    }catch(e){return {style:r.id,font:r.font,weight:r.weight,viable:false,moodMatch,fontSize:0,reason:e instanceof Error?e.message:"Could not verify",...(e instanceof CaptionFitError||e instanceof TitleFitError?{fitFailure:e.details}:{})};}
  });
  return {kind,profile:profile.name,method:"Actual local render/shape fit, then catalog keyword match; artistic judgment still required",results:results.sort((a,b)=>Number(b.viable)-Number(a.viable)||Number(b.moodMatch)-Number(a.moodMatch)||b.fontSize-a.fontSize)};
  });
}
const sha=(data:Buffer)=>createHash("sha256").update(data).digest("hex");
// Minimal deterministic uncompressed ZIP writer. Only allow fixed, safe
// relative ASCII entry names, limited total size, no metadata or paths from input.
const crcTable=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
function crc32(data:Buffer){let c=0xffffffff;for(const byte of data)c=(c>>>8)^crcTable[(c^byte)&255];return (c^0xffffffff)>>>0;}
export function zipFiles(files:Map<string,Buffer>):Buffer{
  if(files.size>64)throw Error("Too many pack entries");
  const local:Buffer[]=[],central:Buffer[]=[];let offset=0,total=0;
  for(const [name,data] of files){
    if(!/^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/u.test(name)||name.split("/").some(x=>x==="."||x===".."))throw Error("Unsafe pack path");
    total+=data.length;if(total>7*1024*1024)throw Error("Pack size limit exceeded");
    const n=Buffer.from(name),crc=crc32(data);
    const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(33,12);l.writeUInt32LE(crc,14);l.writeUInt32LE(data.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(n.length,26);
    const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
    local.push(l,n,data);central.push(c,n);offset+=l.length+n.length+data.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.size,8);end.writeUInt16LE(files.size,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,directory,end]);
}
export function productionPack(titleText:string,captions:string,format:string,titleStyle:string,captionStyle:string,profile:VerticalProfile){
  const catalog=loadCatalog(),title=catalog.title_styles.find(s=>s.id===titleStyle),caption=catalog.caption_styles.find(s=>s.id===captionStyle);
  if(!title||!caption)throw Error("Unknown title or caption style");
  return withVerifiedFontSet(assets=>{
  const image=renderTitle(titleText,titleStyle,profile.playResX,profile.playResY);
  const fitted=fitCaption(captions,format,captionStyle,profile);
  const files=new Map<string,Buffer>([["title.png",image.png],["captions.ass",Buffer.from(fitted.ass)]]);
  for(const family of new Set([title.font,caption.font])){
    const f=catalog.fonts.find(x=>x.family===family);if(!f)throw Error("Font provenance missing");
    for(const asset of f.files){
      if(!/^fonts\/[A-Za-z0-9_-]+\.ttf$/u.test(asset.path))throw Error("Unsafe font asset path");
      const verified=assets.get(asset.path);if(!verified||verified.sha256!==asset.sha256)throw Error("Font asset hash mismatch");
      files.set(asset.path,verified.bytes);
    }
    if(!/^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u.test(f.license_file))throw Error("Unsafe license path");
    const license=assets.get(f.license_file);if(!license||license.sha256!==f.license_sha256)throw Error("License asset hash mismatch");
    files.set(f.license_file,license.bytes);
  }
  files.set("README.txt",Buffer.from("Malayalam Caption Kit production pack\nTitle: full-frame transparent PNG; overlay on video.\nCaptions: ASS; pass -vf subtitles=captions.ass:fontsdir=fonts in a libass-enabled FFmpeg build. Fonts and upstream licenses included.\nCheck in the final renderer; no publication or aesthetic certification.\n"));
  const manifest={schema_version:1,profile:profile.name,title:{style:title.id,font:title.font,fontSize:image.fontSize},caption:{style:caption.id,font:caption.font,fontSize:fitted.fontSize,requestedSize:fitted.requestedSize,horizontalPreflight:fitted.report},files:[...files].map(([path,data])=>({path,sha256:sha(data),bytes:data.length}))};
  files.set("manifest.json",Buffer.from(JSON.stringify(manifest,null,2)+"\n"));
  return {zip:zipFiles(files),manifest};
  });
}
