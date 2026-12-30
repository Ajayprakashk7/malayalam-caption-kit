#!/usr/bin/env node
import {loadCatalog,searchCatalog,type CatalogKind} from "./catalog.js";
import {frameProfile,recommendTypography,productionPack} from "./production.js";
import {cueOverlayPack,type OverlayRate} from "./cue-overlay.js";
import {CaptionFitError} from "./fit-error.js";
import {editorPack,type EditorPackInput} from "./editor-pack.js";
import {startStudio} from "./studio.js";
import {readFileSync,constants,openSync,closeSync,fstatSync,readSync,writeFileSync,mkdtempSync,linkSync,rmSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {extname,dirname,join,resolve} from "node:path";
import {parseSubtitles,writeSubtitles} from "./formats.js";
import {checkDocument,formatReport} from "./qc.js";
import {fixDocument} from "./fix.js";
import {generateAss,VERTICAL_1080,VERTICAL_720} from "./assgen.js";
import {BROADCAST_PROFILE,REEL_PROFILE,type Profile,type SubtitleFormat} from "./types.js";
import {typographyNames,typographyStyle,typographyProfile,bundledFontsDirectory,type TypographyName} from "./typography.js";
import {renderTitle,TITLE_STYLES,TitleFitError} from "./title.js";
import {renderTitleLockup,type TitleLockupInput} from "./title-lockup.js";
import {breakLines} from "./reflow.js";
import {checkShapedWidth,inspectGlyphs} from "./shape.js";
import {MAX_DOCUMENT_BYTES,assertProfileValue} from "./limits.js";
const VERSION:string=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const HELP=`malayalam-caption-kit — offline Malayalam Type Studio, title artwork and subtitle production
Usage:
  mck check <input.srt|.vtt|.ass> [--format text|json|markdown] [profile flags]
  mck fix <in> <new-out> [profile flags] [--allow-lossy]
  mck convert <in> <new-out.srt|.vtt|.ass> [--allow-lossy]
  mck styles                                 # list typography presets
  mck title-styles                           # list display-title effects
  mck catalog                                # machine-readable font/style catalog
  mck find <query> [font|caption|title]         # machine-readable search results
  mck studio [port]                          # offline visual studio, loopback only
  mck recommend <input> <title|caption> <mood> [profile]
  mck pack <title.txt> <captions.srt|.vtt> <new.zip> <title-style> <caption-style> [profile]
  mck editor-pack <title.txt|lockup.json> <captions.srt|.vtt> <new.zip> <title-style|lockup> <caption-style> [profile]
                  [--include-ass] [--title-start-ms N --title-end-ms N]
  mck cue-overlays <captions.srt|.vtt> <new.zip> <caption-style> <720x1280|1080x1920> <fps> <duration-ms>
  mck title <text.txt> <new-title.png> [--title-style ${Object.keys(TITLE_STYLES).join("|")}]
                                       [--profile 720x1280|1080x1920]
  mck lockup <lockup.json> <new-title.png> [720x1280|1080x1920]
  mck compare <input.srt|.vtt> [--profile 720x1280|1080x1920] [--format text|json]
  mck fonts-dir                              # bundled OFL fonts for renderers
  mck ass <in> <new-out.ass> [--profile 1080x1920|720x1280] [--karaoke] [--font NAME]
                             [--typography STYLE] [--weight normal|bold] [--verify-fit|--fit]
                             [--font-size N] [--margin-x N] [--margin-bottom N] [--allow-lossy]
  mck shape <input.srt|.vtt> [--typography STYLE] [--font NAME] [--reflow] [--profile 1080x1920|720x1280]
                             [--font-size N] [--margin-x N] [--weight normal|bold] [--format text|json]
  mck glyph-clinic <input.srt|.vtt> [--profile 720x1280|1080x1920] [--font NAME]
                                    [--font-size N] [--weight normal|bold] [--include-text]
  mck stats <file> [profile flags]
  mck --version
Profile flags: --profile reel|broadcast, --max-line N, --max-lines N, --max-cps N,
               --min-gap MS, --min-duration MS
No existing output is overwritten. Use - for stdin or stdout (fix keeps input format;
convert requires an output extension). Exit 0 success, 1 QC errors, 2 invalid input/failure.
`;
const profileFlags=["profile","max-line","max-lines","max-cps","min-gap","min-duration"];
const verticalFlags=["font-size","margin-x","margin-bottom"];
const values=new Set([...profileFlags,...verticalFlags,"format","font","weight","typography","title-style"]);
const flagSets:Record<string,Set<string>>={
  check:new Set([...profileFlags,"format"]),stats:new Set(profileFlags),
  shape:new Set([...profileFlags,"font","font-size","margin-x","weight","format","typography","reflow"]),
  "glyph-clinic":new Set(["profile","font","font-size","margin-x","weight","include-text"]),
  compare:new Set([...profileFlags,"font-size","margin-x","format"]),
  title:new Set(["profile","title-style"]),
  fix:new Set([...profileFlags,"allow-lossy","no-split","no-merge"]),
  convert:new Set(["allow-lossy"]),ass:new Set([...profileFlags,...verticalFlags,"karaoke","font","weight","typography","verify-fit","fit","allow-lossy"])
};
function parseArgs(command:string,args:string[]){
  const options=new Map<string,string|boolean>();const files:string[]=[];
  let positional=false;
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(a==="--"&&!positional){positional=true;continue;}
    if(!positional&&a.startsWith("--")){
      const f=a.slice(2);if(!flagSets[command]?.has(f)||options.has(f))throw new Error("Unknown or duplicate option: "+a);
      if(values.has(f)){
        const next=args[++i];if(!next||next.startsWith("--"))throw new Error("Missing value for "+a);
        options.set(f,next);
      }else options.set(f,true);
    }else files.push(a);
  }
  const required=command==="check"||command==="stats"||command==="shape"||command==="compare"||command==="glyph-clinic"?1:2;
  if(files.length!==required)throw new Error("Wrong number of input/output arguments");
  return {files,options};
}
function profileFrom(opts:Map<string,string|boolean>,vertical=false):Profile{
  const key=opts.get("profile")??(vertical?"1080x1920":"reel");
  if(vertical?key!=="1080x1920"&&key!=="720x1280":key!=="reel"&&key!=="broadcast")throw new Error("Invalid profile");
  const base=key==="broadcast"?BROADCAST_PROFILE:REEL_PROFILE;
  function num(name:string,fallback:number,min:number,max:number,integer=true){
    const raw=opts.get(name);if(raw===undefined)return fallback;
    if(typeof raw!=="string"||!/^\d+(?:\.\d+)?$/u.test(raw))throw new Error("Invalid --"+name);
    const n=Number(raw);assertProfileValue(n,name,min,max,integer);return n;
  }
  const cps=num("max-cps",base.errorGraphemesPerSecond,0.1,200,false);
  return {...base,maxGraphemesPerLine:num("max-line",base.maxGraphemesPerLine,1,200),
    maxLines:num("max-lines",base.maxLines,1,20),warnGraphemesPerSecond:Math.min(base.warnGraphemesPerSecond,cps),
    errorGraphemesPerSecond:cps,minGapMs:num("min-gap",base.minGapMs,0,60_000),
    minCueMs:num("min-duration",base.minCueMs,1,base.maxCueMs)};
}
function verticalProfileFrom(options:Map<string,string|boolean>){
  const base=typographyProfile(String(options.get("typography")??"classic"),options.get("profile")==="720x1280"?VERTICAL_720:VERTICAL_1080);
  function pixel(name:string,fallback:number,min:number,max:number){
    const raw=options.get(name);if(raw===undefined)return fallback;
    if(typeof raw!=="string"||!/^\d+$/u.test(raw))throw new Error("Invalid --"+name);
    const value=Number(raw);assertProfileValue(value,name,min,max);return value;
  }
  const margin=pixel("margin-x",base.marginL,0,Math.floor((base.playResX-1)/2));
  return {...base,fontSize:pixel("font-size",base.fontSize,1,base.playResX),
    marginL:margin,marginR:margin,marginV:pixel("margin-bottom",base.marginV,0,base.playResY-1)};
}
function readInput(path:string,preserveBom=false):string{
  const fd=path==="-"?0:openSync(path,constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));const chunks:Buffer[]=[];let total=0;
  try{
    if(path!=="-"){const st=fstatSync(fd);if(!st.isFile())throw new Error("Input must be a regular file");if(st.size>MAX_DOCUMENT_BYTES)throw new Error("Input exceeds 8 MiB");}
    while(total<=MAX_DOCUMENT_BYTES){
      const buffer=Buffer.alloc(Math.min(65536,MAX_DOCUMENT_BYTES+1-total));const n=readSync(fd,buffer,0,buffer.length,null);
      if(!n)break;total+=n;if(total>MAX_DOCUMENT_BYTES)throw new Error("Input exceeds 8 MiB");
      chunks.push(buffer.subarray(0,n));
    }
    return new TextDecoder("utf-8",{fatal:true,ignoreBOM:preserveBom}).decode(Buffer.concat(chunks));
  }finally{if(path!=="-")closeSync(fd);}
}
function writeOutput(path:string,content:string|Buffer):void{
  if((typeof content==="string"?Buffer.byteLength(content,"utf8"):content.byteLength)>MAX_DOCUMENT_BYTES)throw new Error("Output exceeds 8 MiB");
  if(path==="-"){process.stdout.write(content);return;}
  // Publish only complete files, exclusively. link() is atomic and fails if
  // the output already exists (including a symlink or original input).
  const target=resolve(path);const temp=mkdtempSync(join(dirname(target),".mck-"));
  try{const file=join(temp,"result");writeFileSync(file,content,{flag:"wx",mode:0o600});linkSync(file,target);}
  finally{rmSync(temp,{recursive:true,force:true});}
}
function formatOf(path:string):SubtitleFormat{
  const ext=extname(path).toLowerCase();
  if(ext===".vtt")return "vtt";
  if(ext===".ass")return "ass";
  if(ext===".srt")return "srt";
  throw new Error("Unsupported output extension");
}
async function main(argv:string[]):Promise<number>{
  const [command,...args]=argv;
  if(command===undefined||command==="--help"||command==="-h"||command==="help"){console.log(HELP);return 0;}
  if(command==="--version"){if(args.length)throw new Error("Unexpected arguments");console.log(VERSION);return 0;}
  if(command==="studio"){
    if(args.length>1||args.length===1&&!/^\d+$/u.test(args[0]))throw Error("Use mck studio [port]");
    const {origin}=await startStudio(args.length?Number(args[0]):0);
    console.log(`Malayalam Typography Studio: ${origin} (local only; Ctrl+C to stop)`);
    return 0;
  }
  if(command==="lockup"){
    if(args.length<2||args.length>3||extname(args[1]).toLowerCase()!==".png")throw Error("Use mck lockup <lockup.json> <new-title.png> [720x1280|1080x1920]");
    const profile=args[2]??"720x1280";
    if(!["720x1280","1080x1920"].includes(profile))throw Error("Invalid lockup profile");
    const [w,h]=profile.split("x").map(Number);
    const result=renderTitleLockup(JSON.parse(readInput(args[0])) as TitleLockupInput,w,h);
    writeOutput(args[1],result.png);console.log(JSON.stringify(result.receipt,null,2));return 0;
  }
  if(command==="recommend"){
    if(args.length<3||args.length>4||!["title","caption"].includes(args[1]))throw Error("Use mck recommend <input> <title|caption> <mood> [profile]");
    const r=recommendTypography(readInput(args[0]),args[1] as "title"|"caption",args[2],frameProfile(args[3]??"720x1280"),extname(args[0]).toLowerCase()===".vtt"?"vtt":"srt");
    console.log(JSON.stringify(r,null,2));return r.results.some(x=>x.viable)?0:1;
  }
  if(command==="cue-overlays"){
    if(args.length!==6||![".srt",".vtt"].includes(extname(args[0]).toLowerCase())||extname(args[1]).toLowerCase()!==".zip"||
      !["720x1280","1080x1920"].includes(args[3])||!/^\d+$/u.test(args[5]))
      throw Error("Use mck cue-overlays <captions.srt|.vtt> <new.zip> <caption-style> <profile> <fps> <duration-ms>");
    const result=cueOverlayPack({captions:readInput(args[0],true),format:extname(args[0]).toLowerCase()===".vtt"?"vtt":"srt",captionStyle:args[2],
      profile:args[3] as "720x1280"|"1080x1920",fps:args[4] as OverlayRate,durationMs:Number(args[5])});
    writeOutput(args[1],result.zip);console.error("Portable cue overlays written; destination editor import not tested.");return 0;
  }
  if(command==="editor-pack"){
    if(args.length<5||extname(args[2]).toLowerCase()!==".zip"||![".srt",".vtt"].includes(extname(args[1]).toLowerCase()))
      throw Error("Use mck editor-pack <title.txt|lockup.json> <captions.srt|.vtt> <new.zip> <title-style|lockup> <caption-style> [profile] [--include-ass] [--title-start-ms N --title-end-ms N]");
    const [titlePath,captionPath,output,titleStyle,captionStyle,...rest]=args;
    if(titlePath==="-"||captionPath==="-")throw Error("Explicit title and subtitle files are required");
    const profile=rest[0]&&!rest[0].startsWith("--")?rest.shift():"720x1280";
    if(profile!=="720x1280"&&profile!=="1080x1920")throw Error("Invalid editor-pack profile");
    const options:Pick<EditorPackInput,"includeAss"|"titleStartMs"|"titleEndMs">={};
    const seen=new Set<string>();
    for(let i=0;i<rest.length;i++){
      const flag=rest[i];if(seen.has(flag))throw Error("Duplicate editor-pack flag");seen.add(flag);
      if(flag==="--include-ass")options.includeAss=true;
      else if(flag==="--title-start-ms"||flag==="--title-end-ms"){
        const value=rest[++i];if(!value||!/^\d+$/u.test(value))throw Error("Expected integer title placement milliseconds");
        options[flag==="--title-start-ms"?"titleStartMs":"titleEndMs"]=Number(value);
      }else throw Error("Unknown editor-pack flag");
    }
    const text=readInput(titlePath);
    const title:EditorPackInput["title"]=titleStyle==="lockup"?{kind:"lockup",lockup:JSON.parse(text) as TitleLockupInput}:{kind:"legacy",style:titleStyle,text};
    const result=editorPack({title,captions:readInput(captionPath),format:extname(captionPath).toLowerCase()===".vtt"?"vtt":"srt",captionStyle,profile,...options});
    writeOutput(output,result.zip);console.error("Portable editor handoff written; destination editor import not tested.");return 0;
  }
  if(command==="pack"){
    if(args.length<5||args.length>6||extname(args[2]).toLowerCase()!==".zip")throw Error("Use mck pack <title.txt> <captions.srt|.vtt> <new.zip> <title-style> <caption-style> [profile]");
    const format=extname(args[1]).slice(1).toLowerCase();
    const result=productionPack(readInput(args[0]),readInput(args[1]),format,args[3],args[4],frameProfile(args[5]??"720x1280"));
    writeOutput(args[2],result.zip);console.error("Production pack verified and written.");return 0;
  }
  if(command==="find"){
    if(args.length<1||args.length>2)throw Error("Use mck find <query> [font|caption|title]");
    console.log(JSON.stringify(searchCatalog(args[0],args[1] as CatalogKind|undefined),null,2));
    return 0;
  }
  if(command==="styles"||command==="fonts-dir"||command==="catalog"||command==="title-styles"){
    if(args.length)throw new Error("Unexpected arguments");
    if(command==="fonts-dir") console.log(bundledFontsDirectory());
    else if(command==="catalog") console.log(JSON.stringify(loadCatalog(),null,2));
    else if(command==="title-styles") for(const [name,s] of Object.entries(TITLE_STYLES))console.log(`${name}: ${s.font} — ${s.effect}`);
    else for(const name of typographyNames()){const s=typographyStyle(name);console.log(`${name}: ${s.font} — ${s.weight}`);}
    return 0;
  }
  if(!flagSets[command])throw new Error("Unknown command: "+command);
  const {files,options}=parseArgs(command,args);
  if(command==="title"){
    if(extname(files[1]).toLowerCase()!==".png")throw new Error("Title output must be a new .png file");
    const res=options.get("profile")??"720x1280";
    if(res!=="720x1280"&&res!=="1080x1920")throw new Error("Invalid title profile");
    const [w,h]=String(res).split("x").map(Number);
    const result=renderTitle(readInput(files[0]),String(options.get("title-style")??"ember"),w,h);
    writeOutput(files[1],result.png);
    console.error(`Title ${result.style}: ${w}x${h}, ${result.fontSize}px, transparent PNG; review before use.`);
    return 0;
  }
  const lossy=options.has("allow-lossy");
  const doc=(()=>{
    if(command!=="glyph-clinic")return parseSubtitles(readInput(files[0]),files[0],lossy);
    // Parser failures may quote source lines; this local diagnostic never writes them to stderr.
    try{return parseSubtitles(readInput(files[0]),files[0],false);}
    catch{throw new Error("Invalid subtitle input; Glyph Clinic requires plain SRT or unstyled VTT");}
  })();
  if(command==="compare"){
    const p=profileFrom(options,true);
    const measured={...doc,cues:doc.cues.map(c=>({...c,text:breakLines(c.text,p).join("\n")}))};
    const results=typographyNames().map(name=>{
      const style=typographyStyle(name);
      const opts=new Map(options);opts.set("typography",name);
      const report=checkShapedWidth(measured,verticalProfileFrom(opts),style.font,style.weight);
      return {typography:name,...report};
    });
    const fmt=options.get("format")??"text";
    if(fmt==="json")console.log(JSON.stringify(results,null,2));
    else if(fmt==="text")for(const r of results)console.log(`${r.typography}: ${r.font} ${r.weight} ${r.fontSizePx}px — ${r.overflow} overflow, ${r.missingGlyphs} missing-glyph, ${r.fallbackLines} fallback lines`);
    else throw new Error("Compare report format must be text or json");
    return results.some(r=>!r.overflow&&!r.missingGlyphs&&!r.fallbackLines)?0:1;
  }
  if(command==="glyph-clinic"){
    profileFrom(options,true);
    const weight=options.get("weight")??"bold";
    if(weight!=="normal"&&weight!=="bold")throw new Error("Invalid --weight");
    const report=inspectGlyphs(doc,verticalProfileFrom(options),String(options.get("font")??"Noto Sans Malayalam"),weight,{includeText:options.has("include-text")});
    console.log(JSON.stringify(report,null,2));
    return report.overflow||report.missingGlyphs||report.fallbackLines?1:0;
  }
  if(command==="shape"){
    const p=profileFrom(options,true);
    const style=typographyStyle(String(options.get("typography")??"classic"));
    const weight=options.get("weight")??style.weight;
    if(weight!=="normal"&&weight!=="bold")throw new Error("Invalid --weight");
    const measured=options.has("reflow")?{...doc,cues:doc.cues.map(c=>({...c,text:breakLines(c.text,p).join("\n")}))}:doc;
    const report=checkShapedWidth(measured,verticalProfileFrom(options),String(options.get("font")??style.font),weight);
    const fmt=options.get("format")??"text";
    if(fmt==="json") console.log(JSON.stringify(report,null,2));
    else if(fmt==="text"){
      console.log(`Pango font preflight: ${report.font} ${report.weight} (${report.fontSource}; ${report.fontIntegrity}), ${report.fontSizePx}px; usable width ${report.usableWidthPx}px`);
      for(const l of report.lines) if(!l.fits) console.log(`Cue ${l.cue}, line ${l.line}: ${l.widthPx}px / ${report.usableWidthPx}px${l.fallback?" (font fallback)":""}${l.unknownGlyphs?" (missing glyphs: "+l.unknownGlyphs+")":""}`);
      console.log(`${report.lines.length} lines · ${report.overflow} overflow · ${report.missingGlyphs} missing-glyph lines · ${report.fallbackLines} fallback lines`);
      console.log("Horizontal shaping preflight only; check the final ASS/video in its actual renderer.");
    } else throw new Error("Shape report format must be text or json");
    return report.overflow||report.missingGlyphs||report.fallbackLines?1:0;
  }
  if(command==="check"||command==="stats"){
    const report=checkDocument(doc,profileFrom(options));
    const fmt=options.get("format")??"text";
    if(fmt!=="text"&&fmt!=="json"&&fmt!=="markdown")throw new Error("Invalid report format");
    if(command==="stats")console.log(`${report.cueCount} cues · ${report.summary.error} errors · ${report.summary.warning} warnings · ${report.summary.info} info`);
    else console.log(formatReport(report,fmt));
    return report.summary.error?1:0;
  }
  if(command==="fix"){
    const p=profileFrom(options);
    const result=fixDocument(doc,{profile:p});
    const report=checkDocument(result.document,p);
    if(report.summary.error){console.error(formatReport(report,"text"));return 1;}
    const outFormat=files[1]==="-"?doc.format:formatOf(files[1]);
    if(outFormat!==doc.format)throw new Error("Use convert rather than fix for format changes");
    writeOutput(files[1],writeSubtitles(result.document,outFormat,lossy));
    for(const change of result.changes)console.error(change);
    console.error(`${result.changes.length} change(s); cue timings unchanged.`);
    return 0;
  }
  if(command==="convert"){
    writeOutput(files[1],writeSubtitles(doc,formatOf(files[1]),lossy));return 0;
  }
  if(files[1]!=="-"&&formatOf(files[1])!=="ass")throw new Error("ASS output requires .ass extension");
  const p=profileFrom(options,true);
  if(checkDocument(doc,p).summary.error)throw new Error("Caption QC errors need correction before vertical export");
  const typography=String(options.get("typography")??"classic") as TypographyName;
  const weight=options.get("weight");
  if(weight!==undefined&&weight!=="normal"&&weight!=="bold")throw new Error("Invalid --weight");
  let vertical=verticalProfileFrom(options);
  if(options.has("verify-fit")&&options.has("fit"))throw new Error("Choose --verify-fit or --fit, not both");
  if(options.has("verify-fit")||options.has("fit")){
    const style=typographyStyle(typography);
    const measured={...doc,cues:doc.cues.map(c=>({...c,text:breakLines(c.text,p).join("\n")}))};
    if(measured.cues.some(c=>c.text.split("\n").length>p.maxLines))throw new Error("Caption exceeds line limit after reflow; edit the cue against the source audio");
    const initial=vertical.fontSize;
    // At most six samples; never shrink below 75% of requested font size.
    const candidates=options.has("fit")?[...new Set([1,.95,.9,.85,.8,.75].map(s=>Math.ceil(initial*s)))]:[initial];
    let found=false;
    for(const size of candidates){
      const candidate={...vertical,fontSize:size};
      const report=checkShapedWidth(measured,candidate,String(options.get("font")??style.font),weight??style.weight);
      if(report.missingGlyphs||report.fallbackLines)throw new Error("Font preflight found missing/substituted glyphs; choose a different font");
      if(!report.overflow){vertical=candidate;found=true;break;}
    }
    if(!found)throw new Error("Font preflight: captions exceed horizontal width; choose another preset or edit line breaks");
    console.error(`Pango fit: ${initial}px → ${vertical.fontSize}px; no measured overflow. Verify final video in its renderer.`);
  }
  writeOutput(files[1],generateAss(doc,{profile:vertical,resolvedProfile:true,typography,weight,
    karaoke:options.has("karaoke"),font:options.get("font") as string|undefined,reflowProfile:p,allowLossy:lossy}));
  return 0;
}
main(process.argv.slice(2)).then(code=>{process.exitCode=code;}).catch(e=>{console.error(e instanceof CaptionFitError||e instanceof TitleFitError?JSON.stringify({error:{code:e.details.code,fitFailure:e.details}}):e instanceof Error?e.message:String(e));process.exitCode=2;});
