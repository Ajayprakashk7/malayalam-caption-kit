import {createServer,type IncomingMessage,type ServerResponse} from "node:http";
import {closeSync,constants,fstatSync,lstatSync,openSync,readSync,realpathSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve,sep} from "node:path";
import {createHash,randomBytes} from "node:crypto";
import {cueOverlayPack,type CueOverlayInput} from "./cue-overlay.js";
import {editorPack,type EditorPackInput} from "./editor-pack.js";
import {fitCaption,recommendTypography,productionPack} from "./production.js";
import {loadCatalog,searchCatalog,type CatalogKind} from "./catalog.js";
import {compareSpecimen} from "./catalog-query.js";
import {renderTitle,TitleFitError} from "./title.js";
import {renderTitleLockup,LOCKUP_THEMES,type TitleLockupInput} from "./title-lockup.js";
import {parseSubtitles} from "./formats.js";
import {checkDocument} from "./qc.js";
import {breakLines} from "./reflow.js";
import {generateAss,VERTICAL_1080,VERTICAL_720} from "./assgen.js";
import {BUNDLED_FONTS,typographyNames,typographyStyle,typographyProfile,type FontWeight,type TypographyName} from "./typography.js";
import {checkShapedWidth} from "./shape.js";
import {REEL_PROFILE} from "./types.js";
const root=fileURLToPath(new URL("..",import.meta.url));
const limit=128*1024;
const json=(res:ServerResponse,status:number,value:unknown)=>send(res,status,"application/json; charset=utf-8",JSON.stringify(value));
function send(res:ServerResponse,status:number,type:string,data:string|Buffer){
  res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin"});
  res.end(data);
}
async function body(req:IncomingMessage):Promise<Record<string,unknown>>{
  const chunks:Buffer[]=[];let size=0;
  if(Number(req.headers["content-length"]??0)>limit)throw Error("Input exceeds 128 KiB");
  for await(const chunk of req){
    size+=chunk.length;if(size>limit)throw Error("Input exceeds 128 KiB");
    chunks.push(Buffer.from(chunk));
  }
  let v:unknown;
  try{v=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks)));}
  catch{throw Error("Invalid JSON encoding or syntax");}
  if(!v||typeof v!=="object"||Array.isArray(v))throw Error("JSON object required");
  return v as Record<string,unknown>;
}
function editorRequest(data:Record<string,unknown>,catalog:ReturnType<typeof loadCatalog>):EditorPackInput {
  const allowed=(v:unknown,fields:string[]):v is Record<string,unknown>=>
    !!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).every(k=>fields.includes(k));
  const text=(v:unknown,maxLength:number,maxBytes:number):v is string=>
    typeof v==="string"&&v.trim().length>0&&v.length<=maxLength&&Buffer.byteLength(v,"utf8")<=maxBytes;
  if(!allowed(data,["title","captions","format","captionStyle","profile","titleStartMs","titleEndMs","includeAss"])||
    !text(data.captions,16000,48000)||(data.format!=="srt"&&data.format!=="vtt")||
    typeof data.captionStyle!=="string"||!typographyNames().includes(data.captionStyle as TypographyName)||
    (data.profile!=="720x1280"&&data.profile!=="1080x1920")||
    (data.includeAss!==undefined&&typeof data.includeAss!=="boolean"))
    throw Error("Invalid bounded editor-pack input");
  const start=data.titleStartMs,end=data.titleEndMs;
  if((start===undefined)!==(end===undefined)||
    (start!==undefined&&(typeof start!=="number"||!Number.isSafeInteger(start)||start<0||start>86400000))||
    (end!==undefined&&(typeof end!=="number"||!Number.isSafeInteger(end)||end<=0||end>86400000||
      typeof start!=="number"||end<=start)))throw Error("Invalid title placement milliseconds");
  const title=data.title;
  if(!allowed(title,["kind","text","style","lockup"]))throw Error("Invalid title object");
  if(title.kind==="legacy"){
    if(!allowed(title,["kind","text","style"])||!text(title.text,300,2048)||
       typeof title.style!=="string"||!catalog.title_styles.some(s=>s.id===title.style))throw Error("Invalid legacy title");
  }else if(title.kind==="lockup"){
    const lockup=title.lockup;
    if(!allowed(title,["kind","lockup"])||!allowed(lockup,["title","translation","metadata","theme","layout"])||
      !text(lockup.title,240,1024)||!text(lockup.translation,240,1024)||
      (lockup.metadata!==undefined&&(typeof lockup.metadata!=="string"||lockup.metadata.length>120||Buffer.byteLength(lockup.metadata,"utf8")>1024))||
      (lockup.theme!==undefined&&(typeof lockup.theme!=="string"||!Object.hasOwn(LOCKUP_THEMES,lockup.theme)))||
      (lockup.layout!==undefined&&lockup.layout!=="center"&&lockup.layout!=="lower-left"))
      throw Error("Invalid bilingual title lockup");
  }else throw Error("Invalid title kind");
  return data as unknown as EditorPackInput;
}
export async function startStudio(port=0){
  if(!Number.isInteger(port)||port<0||port>65535)throw Error("Invalid studio port");
  // Freeze only the fixed, reviewable local asset set. Never serve a live
  // pathname after startup validation (including manifests and font licenses).
  // Bounded memory: <=16 MiB per asset, <=64 MiB total, deduplicated by path.
  const canonicalRoot=realpathSync(root),snapshots=new Map<string,Buffer>();
  let snapshotBytes=0;
  const snapshot=(file:string):Buffer=>{
    const existing=snapshots.get(file);
    if(existing)return existing;
    let fd:number|undefined;
    try{
      const target=resolve(canonicalRoot,file);
      if(!target.startsWith(canonicalRoot+sep)||realpathSync(target)!==target||!lstatSync(target).isFile())
        throw Error("Unsafe asset");
      fd=openSync(target,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
      const before=fstatSync(fd);
      if(!before.isFile()||before.size>16*1024*1024||snapshotBytes+before.size>64*1024*1024)
        throw Error("Asset size limit");
      const bytes=Buffer.alloc(before.size);
      let offset=0;
      while(offset<bytes.length){
        const count=readSync(fd,bytes,offset,bytes.length-offset,null);
        if(!count)throw Error("Asset changed");
        offset+=count;
      }
      const after=fstatSync(fd);
      if(readSync(fd,Buffer.alloc(1),0,1,null)!==0||before.size!==after.size||
        before.mtimeMs!==after.mtimeMs||before.ctimeMs!==after.ctimeMs||
        realpathSync(target)!==target||after.ino!==lstatSync(target).ino||after.dev!==lstatSync(target).dev)
        throw Error("Asset changed");
      snapshotBytes+=bytes.length;snapshots.set(file,bytes);return bytes;
    }catch{throw Error("Studio asset integrity failed; restore the reviewed installation.");}
    finally{if(fd!==undefined)closeSync(fd);}
  };
  const readManifest=(file:string)=>{
    try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(snapshot(file)));}
    catch{throw Error("Studio asset manifest integrity failed; restore the reviewed installation.");}
  };
  const catalog=readManifest("catalog.json") as ReturnType<typeof loadCatalog>;
  if(catalog?.schema_version!==1||!Array.isArray(catalog.fonts)||!Array.isArray(catalog.caption_styles)||!Array.isArray(catalog.title_styles))
    throw Error("Unsupported typography catalog");
  const token=randomBytes(24).toString("hex");
  const assets=new Map<string,{file:string;type:string}>();
  for(const [url,file,type] of [["/","studio/index.html","text/html; charset=utf-8"],
    ["/app.js","studio/app.js","text/javascript; charset=utf-8"],
    ["/overlays.html","studio/overlays.html","text/html; charset=utf-8"],
    ["/overlays.js","studio/overlays.js","text/javascript; charset=utf-8"],
    ["/overlays.css","studio/overlays.css","text/css; charset=utf-8"],
    ["/feedback.js","studio/feedback.js","text/javascript; charset=utf-8"],
    ["/style.css","studio/style.css","text/css; charset=utf-8"],
    ["/preview.png","docs/images/cinematic-title-reference.png","image/png"]]){
    assets.set(url,{file,type});
  }
  for(const f of catalog.fonts){
    for(const asset of f.files){
      if(!/^fonts\/[A-Za-z0-9_-]+\.ttf$/u.test(asset.path))throw Error("Unsafe catalog font path");
      if(createHash("sha256").update(snapshot(asset.path)).digest("hex")!==asset.sha256)throw Error("Native font asset integrity failed");
      assets.set("/"+asset.path,{file:asset.path,type:"font/ttf"});
    }
    if(!/^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u.test(f.license_file))throw Error("Unsafe catalog license path");
    if(createHash("sha256").update(snapshot(f.license_file)).digest("hex")!==f.license_sha256)throw Error("Font license asset integrity failed");
    assets.set("/"+f.license_file,{file:f.license_file,type:"text/plain; charset=utf-8"});
  }
  // Browser-only COLRv1 assets must never enter fonts/ or native font discovery.
  const allowedColorPaths=new Set(["browser-fonts/Nupuram-Color.colrv1.woff2","browser-fonts/Nupuram-Arrows-Color.colrv1.woff2"]);
  for(const f of catalog.browser_only_fonts??[]){
    if(f.capabilities.native_title_supported!==false||f.capabilities.native_color_preservation!==false)
      throw Error("Browser-only font marked native");
    if(!/^fonts\/licenses\/[A-Za-z0-9_-]+\.txt$/u.test(f.license_file))throw Error("Unsafe browser font license path");
    if(createHash("sha256").update(snapshot(f.license_file)).digest("hex")!==f.license_sha256)throw Error("Browser font license integrity failed");
    assets.set("/"+f.license_file,{file:f.license_file,type:"text/plain; charset=utf-8"});
    for(const asset of f.files){
      if(!allowedColorPaths.delete(asset.path))throw Error("Unsafe or duplicate browser font path");
      if(createHash("sha256").update(snapshot(asset.path)).digest("hex")!==asset.sha256)throw Error("Browser font integrity failed");
      assets.set("/"+asset.path,{file:asset.path,type:"font/woff2"});
    }
  }
  // Exact native-generated references for local/public comparison; never a generic file proxy.
  const references=readManifest("studio/lockup-references/manifest.json");
  const referenceFiles=new Set(["monsoon.png","heritage.png","noir.png"]);
  if(references.schema_version!==1||!Array.isArray(references.records)||references.records.length!==referenceFiles.size)throw Error("Invalid lockup reference manifest");
  for(const record of references.records){
    if(!referenceFiles.delete(record.file))throw Error("Unexpected lockup reference file");
    const file="studio/lockup-references/"+record.file;
    if(createHash("sha256").update(snapshot(file)).digest("hex")!==record.sha256)throw Error("Lockup reference integrity failed");
    assets.set("/lockup-references/"+record.file,{file,type:"image/png"});
  }
  assets.set("/lockup-references/manifest.json",{file:"studio/lockup-references/manifest.json",type:"application/json; charset=utf-8"});
  const titleRefs=readManifest("studio/film-title-references.json");
  const allowedTitleRefs=new Set(["film-title-kinetic.png","film-title-etched.png","film-title-risograph.png","film-title-lumen.png","film-title-rit-ala.png","film-title-rit-keram.png","film-title-rit-lasya.png","film-title-rit-indira.png","film-title-rit-thaara.png","film-title-rit-lekha.png","film-title-rit-ezhuthu.png","film-title-rit-kutty.png","film-title-rit-sundar.png","film-title-rit-uroob.png","film-title-rit-keraleeyam.png"]);
  if(titleRefs.schema_version!==1||!Array.isArray(titleRefs.records)||titleRefs.records.length!==allowedTitleRefs.size)throw Error("Invalid film title reference manifest");
  for(const record of titleRefs.records){
    if(!allowedTitleRefs.delete(record.file)||record.file!=="film-title-"+record.id+".png"||!catalog.title_styles.some(t=>t.id===record.id&&(!record.font||record.font===t.font)))throw Error("Unexpected film title reference");
    const file="docs/images/"+record.file;
    if(createHash("sha256").update(snapshot(file)).digest("hex")!==record.sha256)throw Error("Film title reference integrity failed");
    assets.set("/title-references/"+record.file,{file,type:"image/png"});
  }
  assets.set("/film-title-references.json",{file:"studio/film-title-references.json",type:"application/json; charset=utf-8"});
  assets.set("/heritage-lettering-reference.md",{file:"docs/heritage-lettering-reference.md",type:"text/plain; charset=utf-8"});
  // Explicit public synthetic sample only, never a path supplied by a caller.
  const sampleManifestFile="studio/editor-sample/manifest.json",sampleFile="studio/editor-sample/editor-handoff.zip";
  const sample=readManifest(sampleManifestFile);
  const sampleBytes=snapshot(sampleFile);
  if(sample.schema_version!==1||sample.kind!=="portable-editor-handoff-sample"||
    sample.filename!=="editor-handoff.zip"||sample.bytes!==sampleBytes.length||
    sample.sha256!==createHash("sha256").update(sampleBytes).digest("hex"))
    throw Error("Editor sample integrity failed");
  assets.set("/editor-sample/manifest.json",{file:sampleManifestFile,type:"application/json; charset=utf-8"});
  assets.set("/editor-sample/editor-handoff.zip",{file:sampleFile,type:"application/zip"});
  const overlaySamplePath="studio/overlay-sample/overlays.zip";
  const overlayReceiptPath="studio/overlay-sample/manifest.json";
  const overlaySample=readManifest(overlayReceiptPath);
  const overlayData=snapshot(overlaySamplePath);
  if(overlaySample.kind!=="portable-cue-overlay-sample"||overlaySample.bytes!==overlayData.length||
     overlaySample.sha256!==createHash("sha256").update(overlayData).digest("hex"))throw Error("Overlay sample integrity failed");
  assets.set("/overlay-sample/overlays.zip",{file:overlaySamplePath,type:"application/zip"});
  assets.set("/overlay-sample/manifest.json",{file:overlayReceiptPath,type:"application/json; charset=utf-8"});
  for(const {file} of assets.values())snapshot(file);
  let origin="";
  const server=createServer(async(req,res)=>{
    try{
      if(req.headers.host!==origin.slice("http://".length)){json(res,403,{error:"Local host required"});return;}
      const url=new URL(req.url??"/",origin);
      if(url.origin!==origin){json(res,403,{error:"Local origin required"});return;}
      if(req.method==="GET"){
        if(url.pathname==="/api/catalog"){json(res,200,catalog);return;}
        if(url.pathname==="/api/session"){json(res,200,{token});return;}
        if(url.pathname==="/api/find"){
          const kind=url.searchParams.get("kind")??undefined;
          json(res,200,searchCatalog(url.searchParams.get("q")??"",kind as CatalogKind|undefined,catalog));return;
        }
        const asset=assets.get(url.pathname);
        if(asset){send(res,200,asset.type,snapshots.get(asset.file)!);return;}
        json(res,404,{error:"Not found"});return;
      }
      if(req.method!=="POST"){json(res,405,{error:"Method not allowed"});return;}
      if(req.headers.origin!==origin||req.headers["x-mck-token"]!==token||
          req.headers["content-type"]!=="application/json"){
        json(res,403,{error:"Local studio session required"});return;
      }
      if(!["/api/title","/api/captions","/api/recommend","/api/pack","/api/compare","/api/lockup","/api/editor-pack","/api/cue-overlays"].includes(url.pathname)){json(res,404,{error:"Not found"});return;}
      const data=await body(req).catch(error=>{if(url.pathname==="/api/editor-pack")throw Error("Invalid or oversized editor-pack JSON request");throw error;});

      const simpleFields:Record<string,string[]>={"/api/title":["text","style","profile"],"/api/captions":["text","style","profile","format","mode"],"/api/recommend":["kind","text","mood","profile","format"],"/api/pack":["titleText","captions","format","titleStyle","captionStyle","profile"]};
      if(Object.hasOwn(simpleFields,url.pathname)&&Object.keys(data).some(k=>!simpleFields[url.pathname].includes(k)))throw Error("Unexpected request field");
      const profile=data.profile==="1080x1920"?VERTICAL_1080:data.profile==="720x1280"?VERTICAL_720:null;
      if(!profile)throw Error("Unsupported frame profile");
      if(url.pathname==="/api/cue-overlays"){
        const r=cueOverlayPack(data as unknown as CueOverlayInput);
        const sha256=createHash("sha256").update(r.zip).digest("hex");
        const receipt={schema_version:1,kind:r.manifest.kind,bytes:r.zip.length,sha256,
          cueCount:r.manifest.cueCount,uniqueArtworkCount:r.manifest.uniqueArtworkCount,
          profile:r.manifest.profile,frameRate:r.manifest.frameRate,scope:r.manifest.scope};
        res.setHeader("Content-Disposition",'attachment; filename="cue-overlays.zip"');
        res.setHeader("X-MCK-SHA256",sha256);
        res.setHeader("X-MCK-Overlay-Receipt",JSON.stringify(receipt));
        send(res,200,"application/zip",r.zip);return;
      }
      if(url.pathname==="/api/editor-pack"){
        const input=editorRequest(data,catalog),r=editorPack(input);
        const sha256=createHash("sha256").update(r.zip).digest("hex");
        // Header is a small public receipt, no source wording or filesystem path.
        const receipt={schema_version:1,kind:r.manifest.kind,bytes:r.zip.length,sha256,
          cueCount:r.manifest.cueCount,profile:r.manifest.profile,scope:"Offline native assets; manual editor handoff; destination import not tested."};
        res.setHeader("Content-Disposition",'attachment; filename="editor-handoff.zip"');
        res.setHeader("X-MCK-SHA256",sha256);
        res.setHeader("X-MCK-Editor-Pack-Receipt",JSON.stringify(receipt));
        send(res,200,"application/zip",r.zip);return;
      }
      if(url.pathname==="/api/lockup"){
        if(Object.keys(data).some(k=>!["title","translation","metadata","theme","layout","profile"].includes(k))||
          typeof data.title!=="string"||typeof data.translation!=="string"||
          (data.metadata!==undefined&&typeof data.metadata!=="string")||
          (data.theme!==undefined&&typeof data.theme!=="string")||
          (data.layout!==undefined&&typeof data.layout!=="string"))throw Error("Invalid bilingual lockup request");
        const {profile:_,...input}=data;
        const r=renderTitleLockup(input as unknown as TitleLockupInput,profile.playResX,profile.playResY);
        // Status, alpha bounds and role metadata only. Never echo user text, filenames or local paths.
        res.setHeader("X-MCK-Lockup-Receipt",JSON.stringify(r.receipt));
        send(res,200,"image/png",r.png);return;
      }
      if(url.pathname==="/api/compare"){
        // Exact bundled names and supported weights only, with two distinct faces.
        // Never accept a file, directory, URL, shell option or arbitrary Fontconfig family.
        if(Object.keys(data).some(key=>!["text","profile","fontSizePx","selections"].includes(key))||
          typeof data.text!=="string"||data.text.length>600||
          typeof data.fontSizePx!=="number"||!Number.isSafeInteger(data.fontSizePx)||data.fontSizePx<8||data.fontSizePx>256||
          !Array.isArray(data.selections)||data.selections.length!==2)throw Error("Choose two bundled fonts and a size from 8 to 256 px; enter up to 600 characters");
        const selections=data.selections.map((selection:unknown)=>{
          if(!selection||typeof selection!=="object"||Array.isArray(selection))throw Error("Invalid font selection");
          const x=selection as Record<string,unknown>;
          if(Object.keys(x).some(key=>!["family","weight"].includes(key))||typeof x.family!=="string"||
            (x.weight!=="normal"&&x.weight!=="bold"))throw Error("Invalid font selection");
          const family=catalog.fonts.find(font=>font.family===x.family&&BUNDLED_FONTS.some(f=>f===font.family));
          if(!family||!family.weights.includes(x.weight))throw Error("Choose an exact bundled font and supported weight");
          return {family:family.family,weight:x.weight as FontWeight};
        });
        if(selections[0].family===selections[1].family)throw Error("Choose two different bundled font families");
        const comparisons=selections.map(selection=>compareSpecimen(data.text as string,{
          ...selection,profile:profile.name as "720x1280"|"1080x1920",fontSizePx:data.fontSizePx as number
        }));
        if(comparisons.some(c=>c.results.length!==1))throw Error("Selected bundled font unavailable");
        json(res,200,{...comparisons[0],results:comparisons.flatMap(c=>c.results)});return;
      }
      if(url.pathname==="/api/recommend"){
        if(typeof data.text!=="string"||typeof data.mood!=="string"||
          (data.kind!=="title"&&data.kind!=="caption"))throw Error("Text, mood and kind required");
        json(res,200,recommendTypography(data.text,data.kind,data.mood,profile,String(data.format??"srt")));return;
      }
      if(url.pathname==="/api/pack"){
        if(typeof data.titleText!=="string"||typeof data.captions!=="string"||typeof data.titleStyle!=="string"||typeof data.captionStyle!=="string")throw Error("Title, captions and styles required");
        const r=productionPack(data.titleText,data.captions,String(data.format),data.titleStyle,data.captionStyle,profile);
        send(res,200,"application/zip",r.zip);return;
      }
      if(typeof data.text!=="string"||typeof data.style!=="string")throw Error("Text and style required");

      if(url.pathname==="/api/title"){
        const r=renderTitle(data.text,data.style,profile.playResX,profile.playResY);
        send(res,200,"image/png",r.png);return;
      }
      if(!typographyNames().includes(data.style as TypographyName))throw Error("Unknown caption typography");
      if(data.format!=="srt"&&data.format!=="vtt")throw Error("Plain SRT or VTT required");
      const doc=parseSubtitles(data.text,"input."+data.format);
      const qc=checkDocument(doc,REEL_PROFILE);
      if(data.mode==="check"){json(res,200,qc);return;}
      if(data.mode!=="export")throw Error("Unsupported caption operation");
      const fitted=fitCaption(data.text,data.format,data.style,profile);
      send(res,200,"text/plain; charset=utf-8",fitted.ass);
    }catch(e){if(!res.headersSent)json(res,400,{error:e instanceof Error?e.message:"Request failed",...(e instanceof TitleFitError?{fitFailure:e.details}:{})});else res.end();}
  });
  server.requestTimeout=15_000;server.headersTimeout=10_000;server.maxRequestsPerSocket=20;
  await new Promise<void>((resolve,reject)=>{server.once("error",reject);server.listen(port,"127.0.0.1",()=>{server.off("error",reject);resolve();});});
  const address=server.address();if(!address||typeof address==="string")throw Error("Invalid studio address");
  origin=`http://127.0.0.1:${address.port}`;
  return {server,origin};
}
