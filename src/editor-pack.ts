import {createHash} from "node:crypto";
import {inflateSync} from "node:zlib";
import {loadCatalog} from "./catalog.js";
import {withVerifiedFontSet} from "./font-integrity.js";
import {parseSubtitles,writeSubtitles} from "./formats.js";
import {checkDocument} from "./qc.js";
import {REEL_PROFILE,type SubtitleDocument} from "./types.js";
import {assertTiming} from "./time.js";
import {checkShapedWidth} from "./shape.js";
import {renderTitle,TITLE_STYLES} from "./title.js";
import {renderTitleLockup,type TitleLockupInput,type LockupReceipt,type LockupBounds} from "./title-lockup.js";
import {fitCaption,frameProfile,zipFiles} from "./production.js";
import {CaptionFitError} from "./fit-error.js";
import {typographyProfile,typographyStyle,type FontWeight} from "./typography.js";

export interface EditorPackInput {
  title: {kind:"legacy";text:string;style:string}|{kind:"lockup";lockup:TitleLockupInput};
  captions:string;
  format:"srt"|"vtt";
  captionStyle:string;
  profile:"720x1280"|"1080x1920";
  titleStartMs?:number;
  titleEndMs?:number;
  includeAss?:boolean;
}
const digest=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const json=(x:unknown)=>Buffer.from(JSON.stringify(x,null,2)+"\n","utf8");
function plainObject(x:unknown,keys:string[]):x is Record<string,unknown>{
  return !!x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
}

/** Preserve submitted words, line breaks and exact millisecond timings. Accept
 * UTF-8 BOM and CRLF normalization; reject ambiguous metadata/whitespace rather
 * than letting a permissive parser silently discard anything. */
export function plainEditorCaptions(source:string,format:"srt"|"vtt"):SubtitleDocument{
  if(typeof source!=="string"||!source.trim()||Buffer.byteLength(source,"utf8")>48000||
     /[\x00-\x09\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200b\u200e\u200f\u2028\u2029\u202a-\u202e\u2060-\u206f\uFFFD]|\p{Surrogate}/u.test(source))
    throw Error("Use plain UTF-8 subtitle content, up to 48 KiB, without unsupported controls");
  if(format!=="srt"&&format!=="vtt")throw Error("Plain SRT or WebVTT required");
  const normalized=source.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n").replace(/\n+$/,"");
  if(normalized.includes("\r")||normalized.includes("\uFEFF"))throw Error("Unsupported newline or embedded BOM");
  const blocks=normalized.split(/\n{2,}/);
  if(format==="vtt"&&blocks.shift()!=="WEBVTT")throw Error("WebVTT metadata cannot be preserved in SRT");
  let parsed:SubtitleDocument;
  try{parsed=parseSubtitles(normalized,"source."+format);}catch{throw Error("Invalid plain subtitle timing or structure");}
  if(!parsed.cues.length||parsed.cues.length>100||blocks.length!==parsed.cues.length||parsed.vttBlocks?.length||
     parsed.cues.some(c=>c.settings||c.style||c.name||c.identifier||c.ass?.rawText))
    throw Error("Up to 100 plain cues without metadata, styling or cue identifiers");
  for(const [i,c] of parsed.cues.entries()){
    const lines=blocks[i].split("\n");
    if(format==="srt"&&lines.shift()!==String(i+1))throw Error("Use sequential SRT cue numbering");
    const rawTiming=lines.shift();
    if(!rawTiming||!/^\S+\s+-->\s+\S+$/u.test(rawTiming))throw Error("Ambiguous cue settings or timing");
    if(lines.join("\n")!==c.text||!lines.length||lines.some(l=>!l.trim()||l.trim()!==l)||
      /[<>{}\\]|&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#[xX][0-9a-fA-F]+);/u.test(c.text))throw Error("Source cue includes ambiguous whitespace, markup or escapes");
    if(lines.length>REEL_PROFILE.maxLines)throw Error("Source has too many caption lines; split manually before export");
  }
  if(checkDocument(parsed,REEL_PROFILE).summary.error)throw Error("Resolve subtitle QC errors before export");
  return parsed;
}

interface AlphaProof {width:number;height:number;visiblePixels:number;transparentPixels:number;bounds:LockupBounds}
function paeth(a:number,b:number,c:number){
  const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
  return pa<=pb&&pa<=pc?a:pb<=pc?b:c;
}
/** Decode only the bounded 8-bit non-interlaced RGBA output of our own Cairo
 * renderer. No external media, arbitrary image inputs or FFmpeg dependency. */
export function alphaProof(png:Buffer,width:number,height:number):AlphaProof{
  if(!((width===720&&height===1280)||(width===1080&&height===1920))||png.length>8*1024*1024||png.length<33||!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||
    png.readUInt32BE(8)!==13||png.toString("ascii",12,16)!=="IHDR"||
    png.readUInt32BE(16)!==width||png.readUInt32BE(20)!==height||
    png[24]!==8||png[25]!==6||png[26]!==0||png[27]!==0||png[28]!==0)
    throw Error("Unexpected title PNG format");
  const chunks:Buffer[]=[];let offset=8,ended=false;
  while(offset+12<=png.length){
    const size=png.readUInt32BE(offset),end=offset+12+size;
    if(end>png.length)throw Error("Truncated PNG");
    const kind=png.toString("ascii",offset+4,offset+8);
    if(kind==="IDAT")chunks.push(png.subarray(offset+8,offset+8+size));
    if(kind==="IEND"){if(size!==0||end!==png.length)throw Error("Invalid PNG end");ended=true;break;}
    offset=end;
  }
  if(!ended||!chunks.length)throw Error("Incomplete title PNG");
  const stride=width*4,expected=(stride+1)*height;
  const raw=inflateSync(Buffer.concat(chunks),{maxOutputLength:expected});
  if(raw.length!==expected)throw Error("Unexpected title PNG pixel count");
  let prev=Buffer.alloc(stride),row=Buffer.alloc(stride);
  let left=width,right=-1,top=height,bottom=-1,visiblePixels=0;
  for(let y=0;y<height;y++){
    const pos=y*(stride+1),filter=raw[pos];if(filter>4)throw Error("Invalid PNG scanline");
    for(let x=0;x<stride;x++){
      const a=x>=4?row[x-4]:0,b=prev[x],c=x>=4?prev[x-4]:0;
      row[x]=(raw[pos+1+x]+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c)))&255;
    }
    for(let x=0;x<width;x++)if(row[x*4+3]){
      visiblePixels++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    [prev,row]=[row,prev];
  }
  if(!visiblePixels||visiblePixels>width*height*.35)throw Error("Title lacks a usable transparent overlay");
  return {width,height,visiblePixels,transparentPixels:width*height-visiblePixels,bounds:{left,right,top,bottom}};
}
function within(b:LockupBounds,safe:LockupBounds){
  return b.left>=safe.left&&b.right<=safe.right&&b.top>=safe.top&&b.bottom<=safe.bottom;
}
const rgb=(ass:string)=>"#"+ass.slice(8,10)+ass.slice(6,8)+ass.slice(4,6);

/** Produce a file handoff for documented editor imports, not a CapCut native
 * project or automation API. Never writes user paths. */
export function editorPack(input:EditorPackInput){
  if(!plainObject(input,["title","captions","format","captionStyle","profile","titleStartMs","titleEndMs","includeAss"])||
    typeof input.captionStyle!=="string"||typeof input.profile!=="string"||
    input.includeAss!==undefined&&typeof input.includeAss!=="boolean")throw Error("Invalid editor pack input");
  const p=frameProfile(input.profile);
  const doc=plainEditorCaptions(input.captions,input.format);
  const qc=checkDocument(doc,REEL_PROFILE);
  const title=input.title;
  if(!title||typeof title!=="object"||Array.isArray(title)||
    (title.kind==="legacy"?!plainObject(title,["kind","text","style"])||typeof title.text!=="string"||typeof title.style!=="string":
      title.kind==="lockup"?!plainObject(title,["kind","lockup"]):true))throw Error("Invalid title specification");
  if(input.titleStartMs!==undefined&&!Number.isSafeInteger(input.titleStartMs)||input.titleEndMs!==undefined&&!Number.isSafeInteger(input.titleEndMs))throw Error("Invalid title placement");
  const start=input.titleStartMs??0,end=input.titleEndMs??2000;
  if((input.titleStartMs===undefined)!==(input.titleEndMs===undefined))throw Error("Supply both title placement boundaries or neither");
  assertTiming(start,end);
  if(input.includeAss&&doc.cues.some(c=>c.startMs%10||c.endMs%10))
    throw Error("Optional ASS cannot preserve exact millisecond timings; omit ASS rather than retiming SRT");
  const style=typographyStyle(input.captionStyle),vertical=typographyProfile(input.captionStyle,p);
  const catalog=loadCatalog(),styleRow=catalog.caption_styles.find(x=>x.id===input.captionStyle);
  if(!styleRow||styleRow.font!==style.font||styleRow.weight!==style.weight)throw Error("Caption preset and catalog disagree");
  return withVerifiedFontSet(assets=>{
    // Measure the exact source lines; no silent reflow of the editable SRT.
    let measured:ReturnType<typeof checkShapedWidth>|undefined,last:ReturnType<typeof checkShapedWidth>|undefined;
    for(const size of [...new Set([1,.95,.9,.85,.8,.75].map(r=>Math.ceil(vertical.fontSize*r)))]){
      const candidate=checkShapedWidth(doc,{...vertical,fontSize:size},style.font,style.weight);
      last=candidate;
      if(candidate.fontIntegrity!=="verified-bundled")throw Error("Caption font integrity check failed");
      if(candidate.missingGlyphs||candidate.fallbackLines)throw new CaptionFitError(candidate,"exact-source-lines",vertical.fontSize);
      if(!candidate.overflow){measured=candidate;break;}
    }
    if(!measured){if(last)throw new CaptionFitError(last,"exact-source-lines",vertical.fontSize);throw Error("Caption measurement unavailable");}
    const srt=writeSubtitles({...doc,format:"srt"}, "srt");
    const roundtrip=parseSubtitles(srt,"captions.srt");
    if(JSON.stringify(roundtrip.cues)!==JSON.stringify(doc.cues))throw Error("SRT preservation check failed");
    let png:Buffer,alpha:AlphaProof,safe:LockupBounds,lockupReceipt:LockupReceipt|undefined;
    let titleRecipe:unknown;
    const roles:{role:string;font:string;weight:FontWeight;fontSizePx:number}[]=[];
    const files=new Map<string,Buffer>([["captions.srt",Buffer.from(srt,"utf8")],["source/captions."+input.format,Buffer.from(input.captions,"utf8")]]);
    if(title.kind==="legacy"){
      const declared=catalog.title_styles.find(x=>x.id===title.style);
      if(!declared||!Object.hasOwn(TITLE_STYLES,title.style)||TITLE_STYLES[title.style as keyof typeof TITLE_STYLES].font!==declared.font)
        throw Error("Unknown title style or catalog mismatch");
      const image=renderTitle(title.text,title.style,p.playResX,p.playResY);png=image.png;
      alpha=alphaProof(png,p.playResX,p.playResY);
      safe={left:Math.ceil(p.playResX*.07),right:Math.floor(p.playResX*.93)-1,top:Math.ceil(p.playResY*.25),bottom:Math.floor(p.playResY*.75)-1};
      roles.push({role:"title",font:declared.font,weight:declared.weight,fontSizePx:image.fontSize});
      titleRecipe={kind:"legacy",id:declared.id,effect:declared.effect,roles,alpha,safe};
      files.set("source/title.txt",Buffer.from(title.text,"utf8"));
    }else{
      const image=renderTitleLockup(title.lockup,p.playResX,p.playResY);png=image.png;
      alpha=alphaProof(png,p.playResX,p.playResY);safe=image.receipt.safe;lockupReceipt=image.receipt;
      if(alpha.visiblePixels!==image.receipt.visiblePixels)throw Error("Lockup PNG alpha and renderer receipt disagree");
      for(const role of image.receipt.roles)roles.push({role:role.role,font:role.font,weight:role.role==="translation"?"normal":"bold",fontSizePx:role.fontSize});
      titleRecipe={kind:"lockup",theme:image.theme,layout:image.layout,roles,alpha,safe,lockupReceipt};
      files.set("source/lockup.json",json(title.lockup));
    }
    if(!within(alpha.bounds,safe))throw Error("Title alpha exceeds the intended safe region");
    files.set("title.png",png);
    const captionRole={role:"captions",font:style.font,weight:style.weight,fontSizePx:measured.fontSizePx};
    const fontRecords=[];
    for(const family of new Set([...roles.map(r=>r.font),captionRole.font])){
      const f=catalog.fonts.find(x=>x.family===family);if(!f)throw Error("Font provenance missing");
      const used=[...roles,captionRole].filter(r=>r.font===family);
      if(used.some(r=>!f.weights.includes(r.weight)))throw Error("Unsupported font weight");
      for(const asset of f.files){
        const checked=assets.get(asset.path);if(!checked||checked.sha256!==asset.sha256)throw Error("Font asset hash mismatch");
        files.set(asset.path,checked.bytes);
      }
      const license=assets.get(f.license_file);if(!license||license.sha256!==f.license_sha256)throw Error("License hash mismatch");
      files.set(f.license_file,license.bytes);
      fontRecords.push({family,license:f.license,licensePath:f.license_file,licenseSha256:f.license_sha256,upstream:f.source,assets:f.files,weightRoles:used.map(({role,weight})=>({role,weight}))});
    }
    const exactCueLedger=doc.cues.map(c=>({cue:c.index,startMs:c.startMs,endMs:c.endMs}));
    const placement={schema_version:1,timebase:"milliseconds; project timeline zero; destination may round to frames; inspect in editor",title:{file:"title.png",startMs:start,endMs:end,source:input.titleStartMs===undefined?"suggested-default":"caller-supplied",track:"overlay above footage",transform:"full frame; center, 100% scale"},captions:{file:"captions.srt",track:"editable subtitle track",cues:exactCueLedger},titleOverlapCueNumbers:exactCueLedger.filter(c=>start<c.endMs&&end>c.startMs).map(c=>c.cue),note:"Inspect simultaneous title/caption layout and footage in destination editor; no footage or actual project supplied."};
    const recipe={schema_version:1,scope:"Manual editor reference; not a native editor project or imported style preset",profile:{width:p.playResX,height:p.playResY},title:titleRecipe,caption:{preset:input.captionStyle,...captionRole,requestedFontSizePx:vertical.fontSize,primaryRgb:rgb(style.primary),alignment:"bottom-center",marginLeftPx:vertical.marginL,marginRightPx:vertical.marginR,marginBottomPx:vertical.marginV,outlinePx:vertical.outline,shadowPx:vertical.shadow,nativeExactLinePreflight:measured},fonts:fontRecords};
    let assReport:unknown=null;
    if(input.includeAss){
      const fitted=fitCaption(srt,"srt",input.captionStyle,p);
      const assDoc=parseSubtitles(fitted.ass,"captions.ass");
      if(JSON.stringify(assDoc.cues.map(c=>[c.startMs,c.endMs]))!==JSON.stringify(doc.cues.map(c=>[c.startMs,c.endMs])))throw Error("ASS timings changed unexpectedly");
      files.set("optional/captions.ass",Buffer.from(fitted.ass,"utf8"));
      assReport={path:"optional/captions.ass",scope:"Separate libass file; may reflow lines; not a CapCut style preset",fontSizePx:fitted.fontSize,horizontalPreflight:fitted.report};
    }
    files.set("style-recipe.json",json(recipe));files.set("placement.json",json(placement));
    files.set("README.txt",Buffer.from([
      "Malayalam Caption Kit — portable editor handoff (not a CapCut project or plugin)",
      "Extract the ZIP. Use only a lawfully available editor. Start a matching vertical timeline.",
      "CapCut Desktop: Captions > Add captions > Import file, select captions.srt.",
      "CapCut Web: Captions > Upload caption file (if supported in your account). Do not upload private material without permission.",
      "CapCut Mobile: no direct subtitle-file import. Do not bypass regional restrictions.",
      "Import title.png as an image on a track above footage, full-frame 100%; use placement.json for manually placing it.",
      "Use style-recipe.json as a manual style reference. Font import may require supported account/Space upload; no custom font upload is performed here.",
      "Original licensed TTFs and license texts are included. Keep these with the project. Do not assume editor text shaping or built-in material commercial rights.",
      "Review Malayalam glyphs, first/last and representative subtitle timings, title transparency over footage, simultaneous captions and final export.",
      "Optional ASS is for libass-capable workflows, not a CapCut-native style.",
      "CapCut official: https://www.capcut.com/help/how-to-import-subtitles",
      "https://www.capcut.com/resource/how-to-get-icons-and-stickers-in-capcut",
      "https://www.capcut.com/resource/how-to-add-free-and-custom-fonts-in-capcut",
      "https://www.capcut.com/help/how-to-export-pro-project",
      "India account restrictions: https://www.capcut.com/help/capcut-pro-benefits-not-working-after-purchase",
      "Scope: generated, measured offline assets only; no editor-native test, paid services, publishing or final-video approval."
    ].join("\n")+"\n","utf8"));
    const manifest={schema_version:1,kind:"portable-editor-handoff",profile:input.profile,cueCount:doc.cues.length,
      evidence:{nativeTitleAlpha:alpha,lockupReceipt:lockupReceipt??null,nativeSrtHorizontalPreflight:measured,optionalAss:assReport},
      scope:"Exact submitted cue text and millisecond timings; manual editor handoff; destination import and visual quality not certified",
      textQc:{summary:qc.summary,issues:qc.issues.map(({cue,rule,severity})=>({cue,rule,severity}))},
      files:[...files].map(([path,b])=>({path,bytes:b.length,sha256:digest(b)}))};
    files.set("manifest.json",json(manifest));
    return {zip:zipFiles(files),manifest};
  });
}
