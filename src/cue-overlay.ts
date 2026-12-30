import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,statSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {plainEditorCaptions,alphaProof} from "./editor-pack.js";
import {loadCatalog} from "./catalog.js";
import {withVerifiedFontSet} from "./font-integrity.js";
import {checkShapedWidth} from "./shape.js";
import {CaptionFitError} from "./fit-error.js";
import {typographyProfile,typographyStyle,bundledFontsDirectory} from "./typography.js";
import {frameProfile,zipFiles} from "./production.js";
import {parseSubtitles,writeSubtitles} from "./formats.js";
import {startsWithOrphanSign} from "./grapheme.js";

const rates={"24":[24,1],"25":[25,1],"30":[30,1],"50":[50,1],"60":[60,1],"24000/1001":[24000,1001],"30000/1001":[30000,1001],"60000/1001":[60000,1001]} as const;
export type OverlayRate=keyof typeof rates;
export const OVERLAY_RATES=Object.freeze(Object.keys(rates) as OverlayRate[]);
export interface CueOverlayInput{
  captions:string;format:"srt"|"vtt";captionStyle:string;profile:"720x1280"|"1080x1920";
  fps:OverlayRate;durationMs:number;
}
const sha=(x:Buffer)=>createHash("sha256").update(x).digest("hex");
const json=(x:unknown)=>Buffer.from(JSON.stringify(x,null,2)+"\n","utf8");
export function cueOverlayPack(input:CueOverlayInput){
  if(!input||typeof input!=="object"||Array.isArray(input)||
    Object.keys(input).some(k=>!["captions","format","captionStyle","profile","fps","durationMs"].includes(k))||
    typeof input.captionStyle!=="string"||typeof input.fps!=="string"||!Object.hasOwn(rates,input.fps)||
    (input.profile!=="720x1280"&&input.profile!=="1080x1920")||
    !Number.isSafeInteger(input.durationMs)||input.durationMs<1||input.durationMs>600000)
    throw Error("Use explicit supported profile, FPS and footage duration (1–600000 ms)");
  const doc=plainEditorCaptions(input.captions,input.format);
  const [numerator,denominator]=rates[input.fps];
  const frame=(ms:number)=>Math.ceil(ms*numerator/(1000*denominator));
  let previousEnd=0;
  const cueFrames=doc.cues.map(c=>{
    if(c.startMs<previousEnd||c.endMs>input.durationMs)throw Error("Cue overlap, unordered cue or outside declared footage duration");
    previousEnd=c.endMs;
    const startFrame=frame(c.startMs),endFrameExclusive=frame(c.endMs);
    if(startFrame===endFrameExclusive)throw Error("Cue has no frame-start sample at this FPS; revise timing explicitly");
    if(c.text.split("\n").some(startsWithOrphanSign))throw Error("Orphan Malayalam sign at line start");
    return {cue:c.index,startMs:c.startMs,endMs:c.endMs,startFrame,endFrameExclusive};
  });
  const unique=[...new Set(doc.cues.map(c=>c.text))];
  if(unique.length>24)throw Error("Maximum 24 unique cue artworks per pack; split input into independently timed exports");
  const p=frameProfile(input.profile),vertical=typographyProfile(input.captionStyle,p),style=typographyStyle(input.captionStyle);
  const catalog=loadCatalog(),styleRow=catalog.caption_styles.find(x=>x.id===input.captionStyle),
    font=catalog.fonts.find(f=>f.family===style.font);
  if(!styleRow||styleRow.font!==style.font||styleRow.weight!==style.weight||!font||!font.weights.includes(style.weight))
    throw Error("Caption preset and verified catalog disagree");
  return withVerifiedFontSet(assets=>{
    let fit:ReturnType<typeof checkShapedWidth>|undefined,last:ReturnType<typeof checkShapedWidth>|undefined;
    for(const size of [...new Set([1,.95,.9,.85,.8,.75].map(r=>Math.ceil(vertical.fontSize*r)))]){
      const m=checkShapedWidth(doc,{...vertical,fontSize:size},style.font,style.weight);
      last=m;
      if(m.fontIntegrity!=="verified-bundled")throw Error("Caption font integrity check failed");
      if(m.missingGlyphs||m.fallbackLines)throw new CaptionFitError(m,"exact-source-lines",vertical.fontSize);
      if(!m.overflow){fit=m;break;}
    }
    if(!fit){if(last)throw new CaptionFitError(last,"exact-source-lines",vertical.fontSize);throw Error("Caption measurement unavailable");}
    const srt=writeSubtitles({...doc,format:"srt"},"srt");
    if(JSON.stringify(parseSubtitles(srt,"captions.srt").cues)!==JSON.stringify(doc.cues))throw Error("SRT preservation check failed");
    const files=new Map<string,Buffer>([["captions.srt",Buffer.from(srt)],["source/captions."+input.format,Buffer.from(input.captions)]]);
    const width=p.playResX,height=p.playResY;
    const safe={left:vertical.marginL,right:width-vertical.marginR-1,top:Math.ceil(height*.5),bottom:height-vertical.marginV-1};
    const helper=fileURLToPath(new URL("../native/bin/mck-pango-cue-overlay",import.meta.url));
    const temp=mkdtempSync(join(tmpdir(),"mck-overlay-")),deadline=Date.now()+120_000;
    const artworks:{file:string;sha256:string;alpha:ReturnType<typeof alphaProof>}[]=[];
    let pngBytes=0;
    try{
      for(const [i,text] of unique.entries()){
        const out=join(temp,"cue.png"),left=deadline-Date.now();
        if(left<=0)throw Error("Overlay pack render time limit exceeded");
        const rgb=style.primary.slice(8,10)+style.primary.slice(6,8)+style.primary.slice(4,6);
        const r=spawnSync(helper,[style.font,String(fit.fontSizePx),style.weight,String(width),String(height),String(vertical.marginL),String(vertical.marginR),
          String(vertical.marginV),String(vertical.outline),String(vertical.shadow),rgb,out],{
          input:text,encoding:"utf8",timeout:Math.min(left,15_000),maxBuffer:65_536,windowsHide:true,
          env:{...process.env,MCK_OVERLAY_FONTDIR:bundledFontsDirectory()}});
        if(r.error||r.status!==0)throw Error("Cue render failed; build optional Pango tools or revise the caption");
        const size=statSync(out).size;
        if(size>1024*1024||(pngBytes+=size)>4*1024*1024)throw Error("Cue PNG size limit exceeded");
        const png=readFileSync(out);rmSync(out);
        const alpha=alphaProof(png,width,height),b=alpha.bounds;
        if(b.left<safe.left||b.right>safe.right||b.top<safe.top||b.bottom>safe.bottom)throw Error("Rendered caption exceeds safe area");
        const file="overlays/cue-"+String(i+1).padStart(3,"0")+".png";
        artworks.push({file,sha256:sha(png),alpha});files.set(file,png);
      }
    }finally{rmSync(temp,{recursive:true,force:true});}
    for(const asset of font.files){const a=assets.get(asset.path);if(!a||a.sha256!==asset.sha256)throw Error("Font hash mismatch");files.set(asset.path,a.bytes);}
    const license=assets.get(font.license_file);if(!license||license.sha256!==font.license_sha256)throw Error("License hash mismatch");files.set(font.license_file,license.bytes);
    const placement={schema_version:1,scope:"Manual editor handoff; destination import untested",width,height,frameRate:{numerator,denominator},
      sourceDurationMs:input.durationMs,frameCount:frame(input.durationMs),sampling:"Frame start: begin=ceil(startMs*numerator/(1000*denominator)); end exclusive=ceil(endMs*numerator/(1000*denominator)). Source milliseconds unchanged.",
      transform:"Full-frame 100%, center, above footage, no scaling; hide in gaps; do not double-display editable SRT.",captionFile:"captions.srt",
      cues:cueFrames.map((c,i)=>({...c,file:artworks[unique.indexOf(doc.cues[i].text)].file})),artworks};
    files.set("placement.json",json(placement));
    files.set("style-recipe.json",json({schema_version:1,scope:"Original Pango/Cairo caption artwork; not exact ASS/editor styling",preset:input.captionStyle,
      font:style.font,weight:style.weight,fontSizePx:fit.fontSizePx,requestedFontSizePx:vertical.fontSize,alignment:"bottom-center",
      primaryRgb:"#"+style.primary.slice(8,10)+style.primary.slice(6,8)+style.primary.slice(4,6),outlinePx:vertical.outline,shadowPx:vertical.shadow,safe,preflight:fit,license:font.license,licenseFile:font.license_file,source:font.source}));
    files.set("README.txt",Buffer.from("Portable cue overlay pack — manual editor workflow, not an editor plugin or native project.\nImport each PNG full-frame on a track above footage and use placement.json for timing. Keep editable captions.srt separately; do not display both tracks at once. No reflow or retiming of source captions. Frame-start sampling can quantize displayed intervals. Confirm actual editor import/export and review footage. CapCut direct subtitle-file import: desktop/web where officially available, not mobile.\nhttps://www.capcut.com/help/how-to-import-subtitles\nhttps://www.capcut.com/resource/how-to-get-icons-and-stickers-in-capcut\n"));
    const manifest={schema_version:1,kind:"portable-cue-overlay",profile:input.profile,cueCount:doc.cues.length,uniqueArtworkCount:unique.length,frameRate:input.fps,
      scope:"Native Pango/Cairo PNG artwork, no destination-editor assertion",files:[...files].map(([path,data])=>({path,bytes:data.length,sha256:sha(data)}))};
    files.set("manifest.json",json(manifest));return {zip:zipFiles(files),manifest};
  });
}
